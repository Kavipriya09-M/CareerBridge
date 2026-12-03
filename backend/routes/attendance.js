// routes/attendance.js - Attendance routes
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const Attendance = require('../models/Attendance');
const Assessment = require('../models/Assessment');

// @route   POST /api/attendance/mark-login
// @desc    Mark student attendance on login (auto-create daily attendance)
// @access  Private (Student)
router.post('/mark-login', protect, async (req, res) => {
  try {
    const { studentId, studentName, registerNumber, department, loginTime } = req.body;
    
    // Use authenticated user if not provided
    const finalStudentId = studentId || req.user._id;
    const finalStudentName = studentName || req.user.name;
    const finalRegisterNumber = registerNumber || req.user.registerNumber || req.user.studentId;
    const finalDepartment = department || req.user.department;
    
    // Check if attendance already exists for today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    let attendance = await Attendance.findOne({
      student: finalStudentId,
      createdAt: {
        $gte: today,
        $lt: tomorrow
      }
    });
    
    if (attendance) {
      // Already marked today - just update login time if needed
      console.log(`Attendance already exists for ${finalStudentName} today`);
      
      // Update login time if this is a new session
      if (!attendance.startTime || new Date(loginTime) > new Date(attendance.startTime)) {
        attendance.startTime = loginTime || new Date();
        await attendance.save();
      }
      
      return res.json({
        success: true,
        message: 'Attendance already marked for today',
        data: attendance,
        alreadyExists: true
      });
    }
    
    // Create new attendance record
    attendance = new Attendance({
      student: finalStudentId,
      studentName: finalStudentName,
      registerNumber: finalRegisterNumber,
      startTime: loginTime || new Date(),
      status: 'Present',
      cameraStatus: 'not_started',
      submissionStatus: 'not_submitted'
    });
    
    await attendance.save();
    
    console.log(`✅ Attendance marked: ${finalStudentName} (${finalRegisterNumber}) - Present`);
    
    res.status(201).json({
      success: true,
      message: 'Attendance marked successfully',
      data: attendance
    });
    
  } catch (err) {
    console.error('Mark attendance error:', err);
    res.status(500).json({ 
      success: false,
      message: 'Server error', 
      error: err.message 
    });
  }
});

// @route   PUT /api/attendance/mark-logout/:attendanceId
// @desc    Update logout time for student
// @access  Private (Student)
router.put('/mark-logout/:attendanceId', protect, async (req, res) => {
  try {
    const { attendanceId } = req.params;
    const { logoutTime } = req.body;
    
    const attendance = await Attendance.findById(attendanceId);
    
    if (!attendance) {
      return res.status(404).json({
        success: false,
        message: 'Attendance record not found'
      });
    }
    
    // Update logout time
    attendance.endTime = logoutTime || new Date();
    await attendance.save();
    
    console.log(`✅ Logout marked: ${attendance.studentName} at ${attendance.endTime}`);
    
    res.json({
      success: true,
      message: 'Logout time updated',
      data: attendance
    });
    
  } catch (err) {
    console.error('Mark logout error:', err);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: err.message
    });
  }
});

// @route   POST /api/attendance/heartbeat
// @desc    Update working hours heartbeat
// @access  Private (Student)
router.post('/heartbeat', protect, async (req, res) => {
  try {
    const { attendanceId, activeTime } = req.body;
    
    if (!attendanceId) {
      return res.status(400).json({
        success: false,
        message: 'attendanceId is required'
      });
    }
    
    const attendance = await Attendance.findById(attendanceId);
    
    if (!attendance) {
      return res.status(404).json({
        success: false,
        message: 'Attendance record not found'
      });
    }
    
    // Update last active time and working hours
    if (!attendance.endTime) {
      attendance.endTime = new Date(); // Update current time as last active
    }
    
    await attendance.save();
    
    res.json({
      success: true,
      message: 'Heartbeat received',
      workingHours: calculateWorkingHours(attendance.startTime, attendance.endTime)
    });
    
  } catch (err) {
    console.error('Heartbeat error:', err);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: err.message
    });
  }
});

// Helper function to calculate working hours
function calculateWorkingHours(startTime, endTime) {
  if (!startTime || !endTime) return 0;
  
  const start = new Date(startTime);
  const end = new Date(endTime);
  const diffMs = end - start;
  const diffHours = diffMs / (1000 * 60 * 60);
  
  return Math.max(0, Math.round(diffHours * 100) / 100); // Round to 2 decimals
}

// @route   GET /api/attendance
// @desc    Student fetches their attendance records
router.get('/', protect, authorize('student'), async (req, res) => {
  try {
    const records = await Attendance.find({ student: req.user._id })
      .populate('task', 'title type')
      .populate('assessment', 'sessionId status score')
      .sort({ createdAt: -1 });
    res.json(records);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/attendance/cdc/all
// @desc    CDC gets complete attendance records
router.get('/cdc/all', protect, authorize('cdc'), async (req, res) => {
  try {
    const records = await Attendance.find()
      .populate('student', 'name email studentId registerNumber department academicYear section')
      .populate('task', 'title type')
      .populate('assessment')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 });
    res.json(records);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PATCH /api/attendance/:id
// @desc    CDC updates attendance status after review
router.patch('/:id', protect, authorize('cdc'), async (req, res) => {
  const { status, reason } = req.body;
  try {
    const attendance = await Attendance.findById(req.params.id);
    if (!attendance) return res.status(404).json({ message: 'Attendance record not found' });
    if (status) attendance.status = status;
    if (reason) attendance.reason = reason;
    attendance.finalStatus = status;
    attendance.reviewedBy = req.user._id;
    await attendance.save();
    res.json(attendance);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/attendance/summary
// @desc    CDC dashboard summary counts
router.get('/summary', protect, authorize('cdc'), async (req, res) => {
  try {
    const total = await Attendance.countDocuments();
    const present = await Attendance.countDocuments({ status: 'Present' });
    const absent = await Attendance.countDocuments({ status: 'Absent' });
    const underReview = await Attendance.countDocuments({ status: 'Under Review' });
    const submitted = await Attendance.countDocuments({ submissionStatus: 'submitted' });
    const cameraIssues = await Attendance.countDocuments({ cameraStatus: 'disconnected' });
    res.json({ total, present, absent, underReview, submitted, cameraIssues });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
