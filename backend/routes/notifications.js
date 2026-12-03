// routes/notifications.js - Notification system routes
const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const User = require('../models/User');
const auth = require('../middleware/auth');

// Get all notifications for current user
router.get("/", auth, async (req, res) => {
  try {
    const { 
      unreadOnly = false,
      type,
      category,
      limit = 50,
      page = 1
    } = req.query;
    
    let filter = { recipient: req.user.id };
    
    if (unreadOnly === 'true') filter.isRead = false;
    if (type && type !== 'all') filter.type = type;
    if (category && category !== 'all') filter.category = category;
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate('sender', 'name email')
        .populate('data.assessmentId', 'title')
        .populate('data.companyId', 'name')
        .populate('data.roundId', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Notification.countDocuments(filter),
      Notification.countDocuments({ recipient: req.user.id, isRead: false })
    ]);
    
    res.json({
      notifications,
      total,
      unreadCount,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get notification by ID
router.get("/", auth, async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id)
      .populate('sender', 'name email')
      .populate('data.assessmentId', 'title')
      .populate('data.companyId', 'name')
      .populate('data.roundId', 'name')
      .populate('data.resultId', 'overallScore finalStatus');
    
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    
    // Check access permissions
    if (notification.recipient.toString() !== req.user.id && req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Mark as read if not already read
    if (!notification.isRead && notification.recipient.toString() === req.user.id) {
      notification.isRead = true;
      notification.readAt = new Date();
      await notification.save();
    }
    
    res.json(notification);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new notification (CDC only)
router.post("/", auth, async (req, res) => {
  try {
    // Only CDC admins can create notifications
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const { 
      recipient, 
      title, 
      message, 
      type, 
      category = 'info',
      data,
      priority = 3,
      deliveryMethod = ['in_app'],
      expiresAt 
    } = req.body;
    
    // Validate recipient
    let recipients = [];
    if (recipient === 'all_students') {
      // Get all active students
      const students = await User.find({ role: 'student', status: 'Active' });
      recipients = students.map(s => s._id);
    } else if (recipient === 'all_cdc') {
      // Get all CDC admins
      const cdcAdmins = await User.find({ role: 'cdc', status: 'Active' });
      recipients = cdcAdmins.map(c => c._id);
    } else if (Array.isArray(recipient)) {
      // Multiple specific recipients
      recipients = recipient;
    } else {
      // Single recipient
      recipients = [recipient];
    }
    
    if (recipients.length === 0) {
      return res.status(400).json({ message: 'No recipients specified' });
    }
    
    // Create notifications for each recipient
    const notifications = recipients.map(recipientId => ({
      recipient: recipientId,
      sender: req.user.id,
      title,
      message,
      type,
      category,
      data: data || {},
      priority,
      deliveryMethod,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      isRead: false
    }));
    
    const createdNotifications = await Notification.insertMany(notifications);
    
    res.status(201).json({
      message: `${createdNotifications.length} notifications created successfully`,
      notifications: createdNotifications
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Mark notification as read
router.put("/", auth, async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    
    // Check access permissions
    if (notification.recipient.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
    
    res.json({
      message: 'Notification marked as read',
      notification: notification
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Mark all notifications as read
router.put("/", auth, async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user.id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    
    res.json({
      message: `${result.modifiedCount} notifications marked as read`,
      modifiedCount: result.modifiedCount
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete notification
router.delete("/", auth, async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    
    // Check access permissions
    if (notification.recipient.toString() !== req.user.id && req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    await notification.deleteOne();
    
    res.json({ message: 'Notification deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Clear all read notifications
router.delete("/", auth, async (req, res) => {
  try {
    const result = await Notification.deleteMany({
      recipient: req.user.id,
      isRead: true,
      expiresAt: { $lt: new Date() }
    });
    
    res.json({
      message: `${result.deletedCount} expired read notifications cleared`,
      deletedCount: result.deletedCount
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get notification statistics
router.get("/", auth, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const now = new Date();
    
    const stats = await Notification.aggregate([
      {
        $facet: {
          totalStats: [
            { $group: {
              _id: null,
              total: { $sum: 1 },
              unread: { $sum: { $cond: [{ $eq: ['$isRead', false] }, 1, 0] } },
              read: { $sum: { $cond: [{ $eq: ['$isRead', true] }, 1, 0] } }
            }}
          ],
          typeStats: [
            { $group: {
              _id: '$type',
              count: { $sum: 1 },
              unread: { $sum: { $cond: [{ $eq: ['$isRead', false] }, 1, 0] } }
            }}
          ],
          categoryStats: [
            { $group: {
              _id: '$category',
              count: { $sum: 1 }
            }}
          ],
          recentStats: [
            { $match: { createdAt: { $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) } } },
            { $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              count: { $sum: 1 }
            }},
            { $sort: { _id: 1 } }
          ],
          pendingActions: [
            { $match: { actionRequired: true, actionTaken: false } },
            { $group: {
              _id: '$type',
              count: { $sum: 1 }
            }}
          ]
        }
      }
    ]);
    
    res.json({
      total: stats[0].totalStats[0] || { total: 0, unread: 0, read: 0 },
      byType: stats[0].typeStats,
      byCategory: stats[0].categoryStats,
      recentActivity: stats[0].recentStats,
      pendingActions: stats[0].pendingActions
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create notification for assessment result
router.post("/", auth, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const { studentId, assessmentId, resultId, score, status } = req.body;
    
    const student = await User.findById(studentId);
    const assessment = await Task.findById(assessmentId);
    
    if (!student || !assessment) {
      return res.status(404).json({ message: 'Student or assessment not found' });
    }
    
    const notification = new Notification({
      recipient: studentId,
      sender: req.user.id,
      title: 'Assessment Result Published',
      message: `Your assessment "${assessment.title}" has been evaluated. Score: ${score}, Status: ${status}`,
      type: 'result',
      category: 'success',
      data: {
        assessmentId: assessmentId,
        resultId: resultId
      },
      priority: status === 'selected' ? 5 : 3,
      deliveryMethod: ['in_app', 'email'],
      actionRequired: status === 'selected'
    });
    
    await notification.save();
    
    res.status(201).json({
      message: 'Result notification created successfully',
      notification: notification
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create notification for upcoming assessment
router.post("/", auth, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const { assessmentId, startTime, recipients } = req.body;
    
    const assessment = await Task.findById(assessmentId);
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found' });
    }
    
    let notificationRecipients = recipients;
    if (!recipients || recipients.length === 0) {
      // Get all students assigned to this assessment
      const students = await User.find({
        _id: { $in: assessment.assignedTo },
        role: 'student',
        status: 'Active'
      });
      notificationRecipients = students.map(s => s._id);
    }
    
    const notifications = notificationRecipients.map(recipientId => ({
      recipient: recipientId,
      sender: req.user.id,
      title: 'Upcoming Assessment Reminder',
      message: `Reminder: Assessment "${assessment.title}" starts at ${new Date(startTime).toLocaleString()}`,
      type: 'reminder',
      category: 'info',
      data: {
        assessmentId: assessmentId,
        url: `/assessment/${assessmentId}`
      },
      priority: 4,
      deliveryMethod: ['in_app', 'email'],
      expiresAt: new Date(startTime)
    }));
    
    const createdNotifications = await Notification.insertMany(notifications);
    
    res.status(201).json({
      message: `${createdNotifications.length} reminder notifications created`,
      notifications: createdNotifications
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create notification for company drive
router.post("/", auth, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const { companyId, type, additionalRecipients = [] } = req.body;
    
    const company = await Company.findById(companyId);
    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }
    
    let recipients = additionalRecipients;
    
    if (type === 'registration_open') {
      // Get eligible students based on criteria
      const eligibilityFilter = {};
      
      if (company.eligibilityCriteria.targetDepartments.length > 0) {
        eligibilityFilter.department = { $in: company.eligibilityCriteria.targetDepartments };
      }
      
      if (company.eligibilityCriteria.targetYears.length > 0) {
        eligibilityFilter.academicYear = { $in: company.eligibilityCriteria.targetYears };
      }
      
      if (company.eligibilityCriteria.cgpaMin > 0) {
        eligibilityFilter.cgpa = { $gte: company.eligibilityCriteria.cgpaMin };
      }
      
      const eligibleStudents = await User.find({
        role: 'student',
        status: 'Active',
        ...eligibilityFilter
      });
      
      recipients = [...recipients, ...eligibleStudents.map(s => s._id)];
    } else if (type === 'status_update') {
      // Notify registered students
      recipients = [...recipients, ...company.registeredStudents.map(rs => rs.student)];
    }
    
    // Remove duplicates
    recipients = [...new Set(recipients)];
    
    const notificationData = {
      registration_open: {
        title: 'New Company Drive Registration Open',
        message: `Registration is now open for ${company.name} - ${company.jobRole} position. CTC: ${company.ctcOffered} LPA. Deadline: ${new Date(company.registrationDeadline).toLocaleDateString()}`,
        priority: 5
      },
      status_update: {
        title: 'Company Drive Status Update',
        message: `Status update for ${company.name} drive. Current status: ${company.status}`,
        priority: 4
      },
      deadline_reminder: {
        title: 'Registration Deadline Reminder',
        message: `Reminder: Registration deadline for ${company.name} is approaching on ${new Date(company.registrationDeadline).toLocaleDateString()}`,
        priority: 5
      }
    };
    
    const notificationConfig = notificationData[type] || notificationData.registration_open;
    
    const notifications = recipients.map(recipientId => ({
      recipient: recipientId,
      sender: req.user.id,
      title: notificationConfig.title,
      message: notificationConfig.message,
      type: 'drive',
      category: 'urgent',
      data: {
        companyId: companyId,
        url: `/company/${companyId}`
      },
      priority: notificationConfig.priority,
      deliveryMethod: ['in_app', 'email'],
      actionRequired: type === 'registration_open'
    }));
    
    const createdNotifications = await Notification.insertMany(notifications);
    
    res.status(201).json({
      message: `${createdNotifications.length} drive notifications created`,
      notifications: createdNotifications
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// System notification for maintenance
router.post("/", auth, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const { title, message, startTime, endTime, affectedServices } = req.body;
    
    // Notify all active users
    const activeUsers = await User.find({ status: 'Active' });
    
    const notifications = activeUsers.map(user => ({
      recipient: user._id,
      sender: req.user.id,
      title: title || 'System Maintenance Announcement',
      message: message || `Scheduled maintenance from ${new Date(startTime).toLocaleString()} to ${new Date(endTime).toLocaleString()}. Affected services: ${affectedServices || 'All services'}`,
      type: 'system',
      category: 'warning',
      data: {
        startTime: startTime,
        endTime: endTime,
        affectedServices: affectedServices
      },
      priority: 4,
      deliveryMethod: ['in_app'],
      expiresAt: new Date(endTime)
    }));
    
    const createdNotifications = await Notification.insertMany(notifications);
    
    res.status(201).json({
      message: `${createdNotifications.length} system notifications created`,
      notifications: createdNotifications.slice(0, 5) // Return first 5 as sample
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;

