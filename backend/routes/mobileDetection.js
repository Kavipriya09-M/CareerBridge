const express = require('express');
const router = express.Router();
const Malpractice = require('../models/Malpractice');
const { protect } = require('../middleware/auth');

// @route   POST /api/mobile/detect
// @desc    Detect mobile phone during assessment
// @access  Private (Student)
router.post('/detect', protect, async (req, res) => {
  try {
    const { assessmentId, confidence, coordinates, imageEvidence } = req.body;
    
    if (!assessmentId || confidence === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Assessment ID and confidence score are required'
      });
    }
    
    // Only log if confidence is high enough (e.g., > 0.7)
    if (confidence < 0.7) {
      return res.json({
        success: true,
        detected: false,
        message: 'Low confidence detection - not logged'
      });
    }
    
    // Check if similar detection happened recently (last 30 seconds)
    const recentDetection = await Malpractice.findOne({
      studentId: req.user._id,
      assessmentId,
      violationType: 'MOBILE_PHONE',
      detectedAt: { $gt: new Date(Date.now() - 30000) } // 30 seconds
    }).sort({ detectedAt: -1 });
    
    // Don't create duplicate records for the same incident
    if (recentDetection) {
      return res.json({
        success: true,
        detected: true,
        message: 'Mobile phone detection (recently logged)',
        warningId: recentDetection._id
      });
    }
    
    // Create malpractice record
    const malpractice = new Malpractice({
      studentId: req.user._id,
      registerNumber: req.user.registerNumber,
      studentName: req.user.name,
      department: req.user.department,
      assessmentId,
      assessmentName: 'Assessment',
      violationType: 'MOBILE_PHONE',
      violationDescription: `Mobile phone detected with ${(confidence * 100).toFixed(2)}% confidence`,
      detectionData: {
        confidence,
        objectType: 'mobile_phone',
        coordinates,
        imageEvidence,
        timestamp: new Date()
      },
      warningLevel: 'HIGH'
    });
    
    await malpractice.save();
    
    // Check for auto-flagging
    const flagResult = await Malpractice.autoFlagAssessment(req.user._id, assessmentId);
    
    res.json({
      success: true,
      detected: true,
      message: 'Mobile phone detected and logged',
      warningId: malpractice._id,
      autoFlagged: flagResult.flagged,
      violationCount: flagResult.violationCount,
      warning: flagResult.flagged ? flagResult.message : null
    });
    
  } catch (error) {
    console.error('Mobile detection error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during mobile detection',
      error: error.message
    });
  }
});

// @route   POST /api/mobile/object
// @desc    Detect any unauthorized object
// @access  Private (Student)
router.post('/object', protect, async (req, res) => {
  try {
    const { assessmentId, objectType, confidence, coordinates, imageEvidence } = req.body;
    
    if (!assessmentId || !objectType || confidence === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Assessment ID, object type, and confidence are required'
      });
    }
    
    // Define prohibited objects
    const prohibitedObjects = [
      'mobile_phone', 'cell_phone', 'smartphone',
      'book', 'notebook', 'paper',
      'headphone', 'earphone', 'earbud',
      'calculator', 'electronic_device'
    ];
    
    if (!prohibitedObjects.includes(objectType)) {
      return res.json({
        success: true,
        prohibited: false,
        message: 'Object type not in prohibited list'
      });
    }
    
    // Only log if confidence is high enough
    if (confidence < 0.7) {
      return res.json({
        success: true,
        detected: false,
        message: 'Low confidence detection - not logged'
      });
    }
    
    // Check recent detection
    const recentDetection = await Malpractice.findOne({
      studentId: req.user._id,
      assessmentId,
      violationType: 'UNAUTHORIZED_OBJECT',
      'detectionData.objectType': objectType,
      detectedAt: { $gt: new Date(Date.now() - 30000) } // 30 seconds
    }).sort({ detectedAt: -1 });
    
    if (recentDetection) {
      return res.json({
        success: true,
        detected: true,
        message: `${objectType} detection (recently logged)`,
        warningId: recentDetection._id
      });
    }
    
    // Create malpractice record
    const malpractice = new Malpractice({
      studentId: req.user._id,
      registerNumber: req.user.registerNumber,
      studentName: req.user.name,
      department: req.user.department,
      assessmentId,
      assessmentName: 'Assessment',
      violationType: 'UNAUTHORIZED_OBJECT',
      violationDescription: `Unauthorized object detected: ${objectType} (${(confidence * 100).toFixed(2)}% confidence)`,
      detectionData: {
        confidence,
        objectType,
        coordinates,
        imageEvidence,
        timestamp: new Date()
      },
      warningLevel: 'MEDIUM'
    });
    
    await malpractice.save();
    
    // Check for auto-flagging
    const flagResult = await Malpractice.autoFlagAssessment(req.user._id, assessmentId);
    
    res.json({
      success: true,
      detected: true,
      message: `${objectType} detected and logged`,
      warningId: malpractice._id,
      autoFlagged: flagResult.flagged,
      violationCount: flagResult.violationCount,
      warning: flagResult.flagged ? flagResult.message : null
    });
    
  } catch (error) {
    console.error('Object detection error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during object detection',
      error: error.message
    });
  }
});

// @route   GET /api/mobile/stats/:assessmentId
// @desc    Get mobile detection statistics
// @access  Private (Student/CDC)
router.get('/stats/:assessmentId', protect, async (req, res) => {
  try {
    const { assessmentId } = req.params;
    
    // Get mobile phone detections
    const mobileDetections = await Malpractice.find({
      studentId: req.user._id,
      assessmentId,
      violationType: 'MOBILE_PHONE',
      status: { $ne: 'DISMISSED' }
    }).sort({ detectedAt: -1 }).limit(10);
    
    // Get unauthorized object detections
    const objectDetections = await Malpractice.find({
      studentId: req.user._id,
      assessmentId,
      violationType: 'UNAUTHORIZED_OBJECT',
      status: { $ne: 'DISMISSED' }
    }).sort({ detectedAt: -1 }).limit(10);
    
    // Count total violations
    const totalViolations = await Malpractice.countDocuments({
      studentId: req.user._id,
      assessmentId,
      status: { $ne: 'DISMISSED' }
    });
    
    // Count mobile-specific violations
    const mobileCount = await Malpractice.countDocuments({
      studentId: req.user._id,
      assessmentId,
      violationType: 'MOBILE_PHONE',
      status: { $ne: 'DISMISSED' }
    });
    
    res.json({
      success: true,
      data: {
        mobileDetections,
        objectDetections,
        counts: {
          total: totalViolations,
          mobile: mobileCount,
          objects: objectDetections.length
        }
      }
    });
    
  } catch (error) {
    console.error('Get mobile stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

module.exports = router;