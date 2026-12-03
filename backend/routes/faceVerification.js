const express = require('express');
const router = express.Router();
const FaceVerification = require('../models/FaceVerification');
const Malpractice = require('../models/Malpractice');
const { protect } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');

// Configure multer for image uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Only image files (jpeg, jpg, png) are allowed'));
  }
});

// @route   POST /api/face/register
// @desc    Register initial face for assessment
// @access  Private (Student)
router.post('/register', protect, upload.single('faceImage'), async (req, res) => {
  try {
    const { assessmentId, descriptors } = req.body;
    
    if (!assessmentId || !descriptors || !req.file) {
      return res.status(400).json({ 
        success: false, 
        message: 'Assessment ID, face descriptors, and image are required' 
      });
    }
    
    // Check if student already has face verification for this assessment
    const existing = await FaceVerification.findOne({
      studentId: req.user._id,
      assessmentId
    });
    
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Face already registered for this assessment'
      });
    }
    
    // Convert image to base64
    const base64Image = req.file.buffer.toString('base64');
    
    // Parse descriptors
    let faceDescriptors;
    try {
      faceDescriptors = JSON.parse(descriptors);
      if (!Array.isArray(faceDescriptors)) {
        throw new Error('Descriptors must be an array');
      }
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: 'Invalid face descriptors format'
      });
    }
    
    // Create face verification record
    const faceVerification = new FaceVerification({
      studentId: req.user._id,
      registerNumber: req.user.registerNumber,
      assessmentId,
      initialFaceImage: base64Image,
      initialFaceDescriptors: faceDescriptors,
      status: 'Active'
    });
    
    await faceVerification.save();
    
    res.status(201).json({
      success: true,
      message: 'Face registered successfully',
      data: {
        verificationId: faceVerification._id,
        registeredAt: faceVerification.initialCaptureTime
      }
    });
    
  } catch (error) {
    console.error('Face registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during face registration',
      error: error.message
    });
  }
});

// @route   POST /api/face/verify
// @desc    Verify face during assessment
// @access  Private (Student)
router.post('/verify', protect, async (req, res) => {
  try {
    const { assessmentId, descriptors, faceCount } = req.body;
    
    if (!assessmentId || !descriptors) {
      return res.status(400).json({
        success: false,
        message: 'Assessment ID and descriptors are required'
      });
    }
    
    // Get face verification record
    const faceVerification = await FaceVerification.findOne({
      studentId: req.user._id,
      assessmentId,
      status: 'Active'
    });
    
    if (!faceVerification) {
      return res.status(404).json({
        success: false,
        message: 'No face registration found for this assessment'
      });
    }
    
    // Parse current descriptors
    let currentDescriptors;
    try {
      currentDescriptors = JSON.parse(descriptors);
      if (!Array.isArray(currentDescriptors)) {
        throw new Error('Descriptors must be an array');
      }
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: 'Invalid face descriptors format'
      });
    }
    
    // Update verification
    await faceVerification.updateVerification(currentDescriptors, faceCount || 1);
    
    // Check for violations
    const violations = [];
    
    // 1. Check face mismatch
    if (faceVerification.verificationScore < 0.6 && currentDescriptors.length > 0) {
      violations.push({
        type: 'FACE_MISMATCH',
        description: 'Identity mismatch detected',
        score: faceVerification.verificationScore
      });
      
      // Log malpractice
      await Malpractice.create({
        studentId: req.user._id,
        registerNumber: req.user.registerNumber,
        studentName: req.user.name,
        department: req.user.department,
        assessmentId,
        assessmentName: 'Assessment',
        violationType: 'FACE_MISMATCH',
        violationDescription: `Face verification failed. Similarity score: ${(faceVerification.verificationScore * 100).toFixed(2)}%`,
        detectionData: {
          faceCount,
          confidence: faceVerification.verificationScore,
          timestamp: new Date()
        },
        warningLevel: 'HIGH'
      });
    }
    
    // 2. Check multiple faces
    if (faceCount > 1) {
      violations.push({
        type: 'MULTIPLE_FACES',
        description: `Multiple faces detected: ${faceCount}`,
        count: faceCount
      });
      
      // Log malpractice
      await Malpractice.create({
        studentId: req.user._id,
        registerNumber: req.user.registerNumber,
        studentName: req.user.name,
        department: req.user.department,
        assessmentId,
        assessmentName: 'Assessment',
        violationType: 'MULTIPLE_FACES',
        violationDescription: `Multiple faces detected: ${faceCount}`,
        detectionData: {
          faceCount,
          timestamp: new Date()
        },
        warningLevel: 'HIGH'
      });
    }
    
    // 3. Check face not visible
    if (currentDescriptors.length === 0) {
      violations.push({
        type: 'FACE_NOT_VISIBLE',
        description: 'Face not detected in frame'
      });
    }
    
    // Auto-flag check
    const violationStats = await Malpractice.getStudentViolationCount(req.user._id, assessmentId);
    const shouldFlag = violationStats.total >= 5;
    
    if (shouldFlag) {
      await faceVerification.flagForReview(`Exceeded violation threshold (${violationStats.total} violations)`);
    }
    
    res.json({
      success: true,
      verified: faceVerification.isVerified,
      verificationScore: faceVerification.verificationScore,
      violations,
      stats: {
        verificationCount: faceVerification.verificationCount,
        faceDetected: faceVerification.faceDetected,
        faceCount: faceVerification.faceCount
      },
      autoFlagged: shouldFlag,
      warning: shouldFlag ? `Assessment flagged for review due to ${violationStats.total} violations` : null
    });
    
  } catch (error) {
    console.error('Face verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during face verification',
      error: error.message
    });
  }
});

// @route   GET /api/face/status/:assessmentId
// @desc    Get face verification status for assessment
// @access  Private (Student/CDC)
router.get('/status/:assessmentId', protect, async (req, res) => {
  try {
    const { assessmentId } = req.params;
    
    const faceVerification = await FaceVerification.findOne({
      studentId: req.user._id,
      assessmentId
    }).select('-initialFaceImage -initialFaceDescriptors -currentFaceDescriptors');
    
    if (!faceVerification) {
      return res.status(404).json({
        success: false,
        message: 'No face verification found for this assessment'
      });
    }
    
    // Get violation counts
    const violationStats = await Malpractice.getStudentViolationCount(req.user._id, assessmentId);
    
    res.json({
      success: true,
      data: {
        verification: faceVerification,
        violations: violationStats
      }
    });
    
  } catch (error) {
    console.error('Get face status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// @route   DELETE /api/face/:verificationId
// @desc    Delete face verification record (admin only)
// @access  Private (CDC)
router.delete('/:verificationId', protect, async (req, res) => {
  try {
    if (req.user.role !== 'cdc') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. CDC admin only.'
      });
    }
    
    const { verificationId } = req.params;
    
    const deleted = await FaceVerification.findByIdAndDelete(verificationId);
    
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Face verification record not found'
      });
    }
    
    res.json({
      success: true,
      message: 'Face verification record deleted successfully'
    });
    
  } catch (error) {
    console.error('Delete face verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

module.exports = router;