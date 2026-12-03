// routes/cdcAssessments.js - CDC-specific assessment management routes
const express = require('express');
const router = express.Router();
const CdcAssessment = require('../models/CdcAssessment');
const Task = require('../models/Task');
const User = require('../models/User');
const Company = require('../models/Company');
const Round = require('../models/Round');
const auth = require('../middleware/auth');

// Get all CDC assessments
router.get("/", auth, async (req, res) => {
  try {
    const { 
      type, 
      status, 
      upcoming, 
      companyId,
      page = 1,
      limit = 20
    } = req.query;
    
    let filter = {};
    
    if (type && type !== 'all') filter.assessmentType = type;
    if (status && status !== 'all') filter.status = status;
    if (companyId) filter.company = companyId;
    
    if (upcoming === 'true') {
      filter.assessmentStartDate = { $gte: new Date() };
      filter.status = { $in: ['registration_open', 'registration_closed'] };
    }
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const [assessments, total] = await Promise.all([
      CdcAssessment.find(filter)
        .populate('taskId', 'title type description durationMinutes')
        .populate('company', 'name jobRole')
        .populate('createdBy', 'name email')
        .populate('coordinators', 'name email')
        .populate('rounds', 'name roundType sequence duration')
        .sort({ assessmentStartDate: 1 })
        .skip(skip)
        .limit(parseInt(limit)),
      CdcAssessment.countDocuments(filter)
    ]);
    
    res.json({
      assessments,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single CDC assessment
router.get("/", auth, async (req, res) => {
  try {
    const assessment = await CdcAssessment.findById(req.params.id)
      .populate('taskId', 'title type description durationMinutes questions maxScore')
      .populate('company', 'name jobRole ctcOffered industry')
      .populate('createdBy', 'name email')
      .populate('coordinators', 'name email')
      .populate('rounds', 'name roundType sequence duration totalQuestions passingScore')
      .populate('eligibilityCriteria.prerequisiteAssessments.assessmentId', 'title type');
    
    if (!assessment) {
      return res.status(404).json({ message: 'CDC assessment not found' });
    }
    
    res.json(assessment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new CDC assessment
router.post("/", auth, async (req, res) => {
  try {
    // Only CDC admins can create CDC assessments
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const { taskId, companyId, rounds, ...assessmentData } = req.body;
    
    // Validate task exists
    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }
    
    // Validate company if provided
    if (companyId) {
      const company = await Company.findById(companyId);
      if (!company) {
        return res.status(404).json({ message: 'Company not found' });
      }
    }
    
    // Validate rounds if provided
    if (rounds && rounds.length > 0) {
      const roundDocuments = await Round.find({ _id: { $in: rounds } });
      if (roundDocuments.length !== rounds.length) {
        return res.status(400).json({ message: 'One or more rounds not found' });
      }
    }
    
    const cdcAssessmentData = {
      ...assessmentData,
      taskId,
      company: companyId,
      rounds: rounds || [],
      totalRounds: rounds ? rounds.length : 1,
      isRoundBased: rounds && rounds.length > 0,
      createdBy: req.user.id,
      status: 'draft',
      currentParticipants: 0,
      isFull: false
    };
    
    // Calculate analytics
    cdcAssessmentData.analytics = {
      totalRegistered: 0,
      totalAttempted: 0,
      totalPassed: 0,
      averageScore: 0,
      highestScore: 0,
      lowestScore: 0
    };
    
    const cdcAssessment = new CdcAssessment(cdcAssessmentData);
    await cdcAssessment.save();
    
    // Update task with CDC flag
    task.isCdcAssessment = true;
    task.cdcAssessmentType = cdcAssessment.assessmentType;
    task.companyName = companyId ? (await Company.findById(companyId)).name : null;
    task.registrationRequired = cdcAssessment.registrationRequired || false;
    await task.save();
    
    res.status(201).json(cdcAssessment);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update CDC assessment
router.put("/", auth, async (req, res) => {
  try {
    const assessment = await CdcAssessment.findById(req.params.id);
    if (!assessment) {
      return res.status(404).json({ message: 'CDC assessment not found' });
    }
    
    // Only CDC admins or creator can update
    if (req.user.role !== 'cdc' && assessment.createdBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const { rounds, ...updateData } = req.body;
    
    // Validate rounds if provided
    if (rounds) {
      const roundDocuments = await Round.find({ _id: { $in: rounds } });
      if (roundDocuments.length !== rounds.length) {
        return res.status(400).json({ message: 'One or more rounds not found' });
      }
      
      updateData.rounds = rounds;
      updateData.totalRounds = rounds.length;
      updateData.isRoundBased = rounds.length > 0;
    }
    
    Object.assign(assessment, updateData);
    await assessment.save();
    
    // Update task if company name changed
    if (updateData.company) {
      const company = await Company.findById(updateData.company);
      if (company) {
        await Task.findByIdAndUpdate(assessment.taskId, {
          companyName: company.name
        });
      }
    }
    
    res.json(assessment);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete CDC assessment
router.delete("/", auth, async (req, res) => {
  try {
    const assessment = await CdcAssessment.findById(req.params.id);
    if (!assessment) {
      return res.status(404).json({ message: 'CDC assessment not found' });
    }
    
    // Only CDC admins can delete
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    // Update task to remove CDC flag
    await Task.findByIdAndUpdate(assessment.taskId, {
      isCdcAssessment: false,
      cdcAssessmentType: null,
      companyName: null,
      registrationRequired: false
    });
    
    await assessment.deleteOne();
    
    res.json({ message: 'CDC assessment deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Register student for CDC assessment
router.post("/", auth, async (req, res) => {
  try {
    const assessment = await CdcAssessment.findById(req.params.id)
      .populate('taskId')
      .populate('company');
    
    if (!assessment) {
      return res.status(404).json({ message: 'CDC assessment not found' });
    }
    
    // Check registration status
    if (assessment.status !== 'registration_open') {
      return res.status(400).json({ 
        message: `Registration is not open. Current status: ${assessment.status}` 
      });
    }
    
    // Check registration dates
    const now = new Date();
    if (now < assessment.registrationStartDate) {
      return res.status(400).json({ 
        message: `Registration starts on ${assessment.registrationStartDate.toLocaleDateString()}` 
      });
    }
    
    if (now > assessment.registrationEndDate) {
      return res.status(400).json({ 
        message: 'Registration deadline has passed' 
      });
    }
    
    // Check maximum participants
    if (assessment.maxParticipants && assessment.currentParticipants >= assessment.maxParticipants) {
      return res.status(400).json({ 
        message: 'Assessment is full. Maximum participants reached.' 
      });
    }
    
    // Check eligibility criteria
    const student = await User.findById(req.user.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    
    // Check CGPA requirement
    if (assessment.eligibilityCriteria.minCGPA > 0 && student.cgpa < assessment.eligibilityCriteria.minCGPA) {
      return res.status(400).json({ 
        message: `Minimum CGPA required: ${assessment.eligibilityCriteria.minCGPA}. Your CGPA: ${student.cgpa || 'Not available'}` 
      });
    }
    
    // Check department eligibility
    if (assessment.eligibilityCriteria.targetDepartments.length > 0 &&
        !assessment.eligibilityCriteria.targetDepartments.includes(student.department)) {
      return res.status(400).json({ 
        message: `This assessment is only for ${assessment.eligibilityCriteria.targetDepartments.join(', ')} departments` 
      });
    }
    
    // Check year eligibility
    if (assessment.eligibilityCriteria.targetYears.length > 0 &&
        !assessment.eligibilityCriteria.targetYears.includes(student.academicYear)) {
      return res.status(400).json({ 
        message: `This assessment is only for ${assessment.eligibilityCriteria.targetYears.join(', ')} years` 
      });
    }
    
    // Check prerequisite assessments
    if (assessment.eligibilityCriteria.prerequisiteAssessments.length > 0) {
      for (const prerequisite of assessment.eligibilityCriteria.prerequisiteAssessments) {
        // In a real implementation, you would check if student passed the prerequisite
        // This is a placeholder for the actual logic
        console.log(`Checking prerequisite: ${prerequisite.assessmentId} with min score ${prerequisite.minScore}`);
      }
    }
    
    // Register student
    assessment.currentParticipants += 1;
    assessment.analytics.totalRegistered += 1;
    
    if (assessment.maxParticipants && assessment.currentParticipants >= assessment.maxParticipants) {
      assessment.isFull = true;
    }
    
    await assessment.save();
    
    // Also register for the underlying task
    const task = await Task.findById(assessment.taskId);
    if (task) {
      if (!task.assignedTo.includes(req.user.id)) {
        task.assignedTo.push(req.user.id);
        await task.save();
      }
    }
    
    res.json({ 
      message: 'Successfully registered for assessment',
      assessment: {
        id: assessment._id,
        title: task?.title,
        startDate: assessment.assessmentStartDate,
        currentParticipants: assessment.currentParticipants,
        maxParticipants: assessment.maxParticipants,
        isFull: assessment.isFull
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update assessment status
router.put("/", auth, async (req, res) => {
  try {
    const assessment = await CdcAssessment.findById(req.params.id);
    if (!assessment) {
      return res.status(404).json({ message: 'CDC assessment not found' });
    }
    
    // Only CDC admins can update status
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const { status } = req.body;
    if (!['draft', 'registration_open', 'registration_closed', 'ongoing', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    
    const oldStatus = assessment.status;
    assessment.status = status;
    
    // Handle status transitions
    if (status === 'registration_open' && oldStatus !== 'registration_open') {
      // Opening registration - ensure dates are valid
      const now = new Date();
      if (assessment.registrationEndDate < now) {
        return res.status(400).json({ message: 'Registration end date is in the past' });
      }
    }
    
    if (status === 'ongoing') {
      assessment.assessmentStartDate = new Date();
    }
    
    if (status === 'completed') {
      assessment.assessmentEndDate = new Date();
    }
    
    await assessment.save();
    
    res.json({
      message: `Assessment status updated from ${oldStatus} to ${status}`,
      assessment: assessment
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get assessment participants
router.get("/", auth, async (req, res) => {
  try {
    const assessment = await CdcAssessment.findById(req.params.id)
      .populate('taskId');
    
    if (!assessment) {
      return res.status(404).json({ message: 'CDC assessment not found' });
    }
    
    // Only CDC admins can view participants
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const task = assessment.taskId;
    if (!task) {
      return res.status(404).json({ message: 'Associated task not found' });
    }
    
    const participants = await User.find({
      _id: { $in: task.assignedTo },
      role: 'student'
    })
    .select('name email studentId department academicYear cgpa')
    .sort({ name: 1 });
    
    res.json({
      assessment: assessment._id,
      title: task.title,
      totalParticipants: participants.length,
      maxParticipants: assessment.maxParticipants,
      participants: participants
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get assessment analytics
router.get("/", auth, async (req, res) => {
  try {
    const assessment = await CdcAssessment.findById(req.params.id)
      .populate('taskId', 'title')
      .populate('company', 'name');
    
    if (!assessment) {
      return res.status(404).json({ message: 'CDC assessment not found' });
    }
    
    // Only CDC admins can view analytics
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    // Get registered students count
    const task = assessment.taskId;
    const registeredCount = task ? task.assignedTo.length : 0;
    
    // In a real implementation, you would get actual attempt and score data
    // This is placeholder data
    const analytics = {
      basic: {
        title: task?.title || 'Assessment',
        company: assessment.company?.name || 'N/A',
        type: assessment.assessmentType,
        status: assessment.status,
        startDate: assessment.assessmentStartDate,
        endDate: assessment.assessmentEndDate
      },
      registration: {
        maxParticipants: assessment.maxParticipants,
        registered: registeredCount,
        available: assessment.maxParticipants ? assessment.maxParticipants - registeredCount : 'Unlimited',
        registrationRate: assessment.maxParticipants 
          ? ((registeredCount / assessment.maxParticipants) * 100).toFixed(2) + '%'
          : 'N/A'
      },
      performance: assessment.analytics,
      rounds: {
        total: assessment.totalRounds,
        isRoundBased: assessment.isRoundBased,
        sequence: assessment.roundSequence
      }
    };
    
    // If there are rounds, get round details
    if (assessment.rounds && assessment.rounds.length > 0) {
      const rounds = await Round.find({ _id: { $in: assessment.rounds } })
        .select('name roundType sequence duration passingScore totalQuestions');
      
      analytics.roundDetails = rounds.sort((a, b) => a.sequence - b.sequence);
    }
    
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get upcoming CDC assessments for student
router.get("/", auth, async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ message: 'Access denied. Students only.' });
    }
    
    const student = await User.findById(req.user.id);
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    
    const now = new Date();
    
    // Find assessments where student is eligible
    const assessments = await CdcAssessment.find({
      status: { $in: ['registration_open', 'registration_closed', 'ongoing'] },
      assessmentStartDate: { $gte: now },
      $or: [
        { 'eligibilityCriteria.targetDepartments': { $size: 0 } },
        { 'eligibilityCriteria.targetDepartments': student.department }
      ],
      $or: [
        { 'eligibilityCriteria.targetYears': { $size: 0 } },
        { 'eligibilityCriteria.targetYears': student.academicYear }
      ]
    })
    .populate('taskId', 'title type description durationMinutes')
    .populate('company', 'name jobRole')
    .sort({ assessmentStartDate: 1 })
    .limit(20);
    
    // Filter by CGPA requirement
    const eligibleAssessments = assessments.filter(assessment => {
      if (assessment.eligibilityCriteria.minCGPA > 0) {
        return student.cgpa >= assessment.eligibilityCriteria.minCGPA;
      }
      return true;
    });
    
    res.json({
      total: eligibleAssessments.length,
      assessments: eligibleAssessments
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get CDC assessment statistics
router.get("/", auth, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({ message: 'Access denied. CDC admins only.' });
    }
    
    const stats = await CdcAssessment.aggregate([
      {
        $facet: {
          totalStats: [
            { $group: {
              _id: null,
              total: { $sum: 1 },
              byType: { $push: '$assessmentType' },
              byStatus: { $push: '$status' }
            }}
          ],
          participationStats: [
            { $group: {
              _id: null,
              totalRegistered: { $sum: '$analytics.totalRegistered' },
              totalAttempted: { $sum: '$analytics.totalAttempted' },
              totalPassed: { $sum: '$analytics.totalPassed' },
              avgParticipants: { $avg: '$currentParticipants' }
            }}
          ],
          upcomingStats: [
            { $match: { assessmentStartDate: { $gte: new Date() } } },
            { $group: {
              _id: null,
              count: { $sum: 1 },
              byType: { $push: '$assessmentType' }
            }}
          ]
        }
      }
    ]);
    
    const totalStats = stats[0].totalStats[0] || { total: 0, byType: [], byStatus: [] };
    const participationStats = stats[0].participationStats[0] || { 
      totalRegistered: 0, 
      totalAttempted: 0, 
      totalPassed: 0, 
      avgParticipants: 0 
    };
    const upcomingStats = stats[0].upcomingStats[0] || { count: 0, byType: [] };
    
    // Calculate type distribution
    const typeDistribution = totalStats.byType.reduce((acc, type) => {
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {});
    
    // Calculate status distribution
    const statusDistribution = totalStats.byStatus.reduce((acc, status) => {
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {});
    
    res.json({
      totalAssessments: totalStats.total,
      typeDistribution: typeDistribution,
      statusDistribution: statusDistribution,
      participation: {
        totalRegistered: participationStats.totalRegistered,
        totalAttempted: participationStats.totalAttempted,
        totalPassed: participationStats.totalPassed,
        successRate: participationStats.totalAttempted > 0 
          ? ((participationStats.totalPassed / participationStats.totalAttempted) * 100).toFixed(2) + '%'
          : '0%',
        averageParticipants: participationStats.avgParticipants.toFixed(1)
      },
      upcoming: {
        count: upcomingStats.count,
        typeDistribution: upcomingStats.byType.reduce((acc, type) => {
          acc[type] = (acc[type] || 0) + 1;
          return acc;
        }, {})
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Search CDC assessments
router.get("/", auth, async (req, res) => {
  try {
    const query = req.params.query;
    
    const tasks = await Task.find({
      $or: [
        { title: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } },
        { type: { $regex: query, $options: 'i' } }
      ],
      isCdcAssessment: true
    }).select('_id title');
    
    const taskIds = tasks.map(task => task._id);
    
    const assessments = await CdcAssessment.find({
      $or: [
        { taskId: { $in: taskIds } },
        { assessmentType: { $regex: query, $options: 'i' } }
      ]
    })
    .populate('taskId', 'title type')
    .populate('company', 'name')
    .sort({ assessmentStartDate: 1 })
    .limit(20);
    
    res.json(assessments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;

