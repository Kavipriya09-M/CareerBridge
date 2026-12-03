const express = require('express');
const router = express.Router();
const Malpractice = require('../models/Malpractice');
const FaceVerification = require('../models/FaceVerification');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// @route   POST /api/malpractice/record
// @desc    Record a new malpractice event during assessment
// @access  Private (Student or CDC)
router.post('/record', protect, async (req, res) => {
  try {
    const {
      studentId,
      registerNumber,
      studentName,
      department,
      assessmentId,
      assessmentName,
      taskId,
      violationType,
      violationDescription,
      detectionData,
      warningLevel,
      warningCount,
      isRepeatViolation,
      sessionId,
      userAgent
    } = req.body;
    
    // Validate required fields
    if (!violationType || !assessmentId) {
      return res.status(400).json({
        success: false,
        message: 'violationType and assessmentId are required'
      });
    }
    
    // Get student info from authenticated user if not provided
    const finalStudentId = studentId || req.user._id;
    const finalRegisterNumber = registerNumber || req.user.registerNumber || req.user.studentId;
    const finalStudentName = studentName || req.user.name;
    const finalDepartment = department || req.user.department;
    
    // Create malpractice record
    const malpractice = new Malpractice({
      studentId: finalStudentId,
      registerNumber: finalRegisterNumber,
      studentName: finalStudentName,
      department: finalDepartment,
      assessmentId,
      assessmentName: assessmentName || 'Assessment',
      taskId,
      violationType,
      violationDescription: violationDescription || `${violationType} detected`,
      detectionData: detectionData || {},
      warningLevel: warningLevel || 'MEDIUM',
      warningCount: warningCount || 1,
      isRepeatViolation: isRepeatViolation || false,
      sessionId: sessionId || assessmentId,
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: userAgent || req.headers['user-agent'],
      detectedAt: new Date()
    });
    
    await malpractice.save();
    
    // Check if assessment should be auto-flagged
    const autoFlagResult = await Malpractice.autoFlagAssessment(finalStudentId, assessmentId);
    
    console.log(`✅ Malpractice recorded: ${violationType} for ${finalStudentName} (${finalRegisterNumber})`);
    
    res.status(201).json({
      success: true,
      message: 'Malpractice event recorded successfully',
      data: malpractice,
      autoFlagged: autoFlagResult.flagged,
      violationCount: autoFlagResult.violationCount
    });
    
  } catch (error) {
    console.error('Record malpractice error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// @route   GET /api/malpractice/dashboard
// @desc    Get malpractice dashboard statistics
// @access  Private (CDC only)
router.get('/dashboard', protect, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. CDC admin only.'
      });
    }
    
    // Get counts for dashboard
    const pendingCount = await Malpractice.countDocuments({ status: 'PENDING_REVIEW' });
    const underReviewCount = await Malpractice.countDocuments({ status: 'UNDER_REVIEW' });
    const confirmedCount = await Malpractice.countDocuments({ status: 'CONFIRMED' });
    const dismissedCount = await Malpractice.countDocuments({ status: 'DISMISSED' });
    const escalatedCount = await Malpractice.countDocuments({ status: 'ESCALATED' });
    const autoFlaggedCount = await Malpractice.countDocuments({ autoFlagged: true });
    
    // Get violation type counts
    const violationCounts = await Malpractice.aggregate([
      {
        $group: {
          _id: '$violationType',
          count: { $sum: 1 },
          pending: {
            $sum: { $cond: [{ $eq: ['$status', 'PENDING_REVIEW'] }, 1, 0] }
          }
        }
      },
      { $sort: { count: -1 } }
    ]);
    
    // Get recent flagged assessments
    const recentFlagged = await Malpractice.aggregate([
      {
        $match: {
          status: { $in: ['UNDER_REVIEW', 'ESCALATED'] }
        }
      },
      {
        $group: {
          _id: {
            studentId: '$studentId',
            assessmentId: '$assessmentId'
          },
          studentName: { $first: '$studentName' },
          registerNumber: { $first: '$registerNumber' },
          department: { $first: '$department' },
          assessmentName: { $first: '$assessmentName' },
          violationCount: { $sum: 1 },
          firstDetection: { $min: '$detectedAt' },
          lastDetection: { $max: '$detectedAt' },
          autoFlagged: { $max: '$autoFlagged' }
        }
      },
      { $sort: { lastDetection: -1 } },
      { $limit: 10 }
    ]);
    
    // Get department-wise statistics
    const departmentStats = await Malpractice.aggregate([
      {
        $group: {
          _id: '$department',
          count: { $sum: 1 },
          students: { $addToSet: '$studentId' }
        }
      },
      {
        $project: {
          department: '$_id',
          violationCount: '$count',
          studentCount: { $size: '$students' },
          averageViolations: { $divide: ['$count', { $size: '$students' }] }
        }
      },
      { $sort: { violationCount: -1 } }
    ]);
    
    res.json({
      success: true,
      data: {
        counts: {
          pending: pendingCount,
          underReview: underReviewCount,
          confirmed: confirmedCount,
          dismissed: dismissedCount,
          escalated: escalatedCount,
          autoFlagged: autoFlaggedCount,
          total: pendingCount + underReviewCount + confirmedCount + dismissedCount + escalatedCount
        },
        violationTypes: violationCounts,
        recentFlagged,
        departmentStats,
        lastUpdated: new Date()
      }
    });
    
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// @route   GET /api/malpractice/incidents
// @desc    Get malpractice incidents with filtering
// @access  Private (CDC only)
router.get('/incidents', protect, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. CDC admin only.'
      });
    }
    
    const { 
      page = 1, 
      limit = 20, 
      status, 
      violationType, 
      department, 
      startDate, 
      endDate,
      search,
      sortBy = 'detectedAt',
      sortOrder = 'desc'
    } = req.query;
    
    // Build query
    const query = {};
    
    if (status) {
      query.status = status;
    }
    
    if (violationType) {
      query.violationType = violationType;
    }
    
    if (department) {
      query.department = department;
    }
    
    if (startDate || endDate) {
      query.detectedAt = {};
      if (startDate) {
        query.detectedAt.$gte = new Date(startDate);
      }
      if (endDate) {
        query.detectedAt.$lte = new Date(endDate);
      }
    }
    
    // Search by student name or register number
    if (search) {
      query.$or = [
        { studentName: { $regex: search, $options: 'i' } },
        { registerNumber: { $regex: search, $options: 'i' } }
      ];
    }
    
    // Calculate pagination
    const skip = (page - 1) * limit;
    
    // Get incidents
    const incidents = await Malpractice.find(query)
      .populate('studentId', 'name email registerNumber department')
      .populate('reviewedBy', 'name email')
      .sort({ [sortBy]: sortOrder === 'desc' ? -1 : 1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    // Get total count
    const total = await Malpractice.countDocuments(query);
    
    // Get summary stats
    const summary = await Malpractice.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          totalCount: { $sum: 1 },
          uniqueStudents: { $addToSet: '$studentId' },
          pendingCount: {
            $sum: { $cond: [{ $eq: ['$status', 'PENDING_REVIEW'] }, 1, 0] }
          },
          autoFlaggedCount: {
            $sum: { $cond: ['$autoFlagged', 1, 0] }
          }
        }
      }
    ]);
    
    res.json({
      success: true,
      data: {
        incidents,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / limit)
        },
        summary: summary[0] || {
          totalCount: 0,
          uniqueStudents: 0,
          pendingCount: 0,
          autoFlaggedCount: 0
        }
      }
    });
    
  } catch (error) {
    console.error('Get incidents error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// @route   GET /api/malpractice/student/:studentId
// @desc    Get malpractice incidents for a specific student
// @access  Private (CDC only)
router.get('/student/:studentId', protect, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. CDC admin only.'
      });
    }
    
    const { studentId } = req.params;
    
    // Get student details
    const student = await User.findById(studentId).select('name email registerNumber department section academicYear cgpa');
    
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }
    
    // Get all malpractice incidents for this student
    const incidents = await Malpractice.find({ studentId })
      .sort({ detectedAt: -1 })
      .populate('assessmentId', 'name description');
    
    // Get face verification records
    const faceVerifications = await FaceVerification.find({ studentId })
      .sort({ startedAt: -1 })
      .populate('assessmentId', 'name description');
    
    // Get violation statistics
    const violationStats = await Malpractice.aggregate([
      { $match: { studentId: student._id } },
      {
        $group: {
          _id: '$violationType',
          count: { $sum: 1 },
          firstOccurrence: { $min: '$detectedAt' },
          lastOccurrence: { $max: '$detectedAt' },
          assessments: { $addToSet: '$assessmentId' }
        }
      },
      { $sort: { count: -1 } }
    ]);
    
    // Get assessment-wise summary
    const assessmentSummary = await Malpractice.aggregate([
      { $match: { studentId: student._id } },
      {
        $group: {
          _id: '$assessmentId',
          assessmentName: { $first: '$assessmentName' },
          violationCount: { $sum: 1 },
          types: { $push: '$violationType' },
          firstDetection: { $min: '$detectedAt' },
          lastDetection: { $max: '$detectedAt' },
          status: { $max: '$status' }
        }
      },
      { $sort: { lastDetection: -1 } }
    ]);
    
    res.json({
      success: true,
      data: {
        student,
        incidents,
        faceVerifications,
        statistics: {
          totalIncidents: incidents.length,
          violationStats,
          assessmentSummary,
          hasFlaggedAssessments: incidents.some(i => i.autoFlagged)
        }
      }
    });
    
  } catch (error) {
    console.error('Get student incidents error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// @route   PUT /api/malpractice/:incidentId/review
// @desc    Update incident review status
// @access  Private (CDC only)
router.put('/:incidentId/review', protect, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. CDC admin only.'
      });
    }
    
    const { incidentId } = req.params;
    const { action, comments } = req.body;
    
    if (!action || !['CONFIRMED', 'DISMISSED', 'ESCALATED'].includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Valid action required: CONFIRMED, DISMISSED, or ESCALATED'
      });
    }
    
    const incident = await Malpractice.findById(incidentId);
    
    if (!incident) {
      return res.status(404).json({
        success: false,
        message: 'Incident not found'
      });
    }
    
    // Update based on action
    if (action === 'CONFIRMED') {
      await incident.confirm(req.user._id, comments);
    } else if (action === 'DISMISSED') {
      await incident.dismiss(req.user._id, comments);
    } else if (action === 'ESCALATED') {
      await incident.escalate(comments || 'Escalated by admin');
    }
    
    // Get updated incident
    const updatedIncident = await Malpractice.findById(incidentId)
      .populate('reviewedBy', 'name email');
    
    res.json({
      success: true,
      message: `Incident ${action.toLowerCase()} successfully`,
      data: updatedIncident
    });
    
  } catch (error) {
    console.error('Update incident error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// @route   GET /api/malpractice/reports/department
// @desc    Generate department-wise malpractice report
// @access  Private (CDC only)
router.get('/reports/department', protect, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. CDC admin only.'
      });
    }
    
    const { startDate, endDate } = req.query;
    
    const matchStage = {};
    if (startDate || endDate) {
      matchStage.detectedAt = {};
      if (startDate) matchStage.detectedAt.$gte = new Date(startDate);
      if (endDate) matchStage.detectedAt.$lte = new Date(endDate);
    }
    
    const report = await Malpractice.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$department',
          totalIncidents: { $sum: 1 },
          students: { $addToSet: '$studentId' },
          confirmedIncidents: {
            $sum: { $cond: [{ $eq: ['$status', 'CONFIRMED'] }, 1, 0] }
          },
          dismissedIncidents: {
            $sum: { $cond: [{ $eq: ['$status', 'DISMISSED'] }, 1, 0] }
          },
          mobilePhoneCount: {
            $sum: { $cond: [{ $eq: ['$violationType', 'MOBILE_PHONE'] }, 1, 0] }
          },
          faceMismatchCount: {
            $sum: { $cond: [{ $eq: ['$violationType', 'FACE_MISMATCH'] }, 1, 0] }
          },
          multipleFacesCount: {
            $sum: { $cond: [{ $eq: ['$violationType', 'MULTIPLE_FACES'] }, 1, 0] }
          }
        }
      },
      {
        $project: {
          department: '$_id',
          totalIncidents: 1,
          studentCount: { $size: '$students' },
          confirmedIncidents: 1,
          dismissedIncidents: 1,
          mobilePhoneCount: 1,
          faceMismatchCount: 1,
          multipleFacesCount: 1,
          averageIncidentsPerStudent: {
            $divide: ['$totalIncidents', { $size: '$students' }]
          }
        }
      },
      { $sort: { totalIncidents: -1 } }
    ]);
    
    // Get total summary
    const summary = report.reduce((acc, dept) => ({
      totalIncidents: acc.totalIncidents + dept.totalIncidents,
      totalStudents: acc.totalStudents + dept.studentCount,
      totalConfirmed: acc.totalConfirmed + dept.confirmedIncidents,
      totalDismissed: acc.totalDismissed + dept.dismissedIncidents,
      mobilePhoneTotal: acc.mobilePhoneTotal + dept.mobilePhoneCount,
      faceMismatchTotal: acc.faceMismatchTotal + dept.faceMismatchCount,
      multipleFacesTotal: acc.multipleFacesTotal + dept.multipleFacesCount
    }), {
      totalIncidents: 0,
      totalStudents: 0,
      totalConfirmed: 0,
      totalDismissed: 0,
      mobilePhoneTotal: 0,
      faceMismatchTotal: 0,
      multipleFacesTotal: 0
    });
    
    if (summary.totalStudents > 0) {
      summary.averageIncidents = summary.totalIncidents / summary.totalStudents;
    }
    
    res.json({
      success: true,
      data: {
        report,
        summary,
        dateRange: {
          startDate: startDate || 'All time',
          endDate: endDate || 'All time'
        }
      }
    });
    
  } catch (error) {
    console.error('Department report error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

module.exports = router;