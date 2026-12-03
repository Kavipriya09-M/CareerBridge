// routes/monitoring.js - Monitoring event routes
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const MonitoringEvent = require('../models/MonitoringEvent');
const Assessment = require('../models/Assessment');
const Attendance = require('../models/Attendance');

// @route   POST /api/monitoring/:assessmentId
// @desc    Record a monitoring event
router.post('/:assessmentId', protect, async (req, res) => {
  const { assessmentId } = req.params;
  const { eventType, details, severity, duration } = req.body;
  try {
    const assessment = await Assessment.findById(assessmentId);
    if (!assessment) return res.status(404).json({ message: 'Assessment not found' });
    if (req.user.role === 'student' && assessment.student.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    const event = new MonitoringEvent({
      assessment: assessmentId,
      student: assessment.student,
      eventType,
      details,
      severity: severity || 'medium',
      duration: duration || 0
    });
    await event.save();

    // Link event to attendance record
    await Attendance.findOneAndUpdate(
      { assessment: assessmentId },
      { $push: { monitoringEvents: event._id } }
    );

    res.status(201).json(event);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/monitoring/cdc/dashboard
// @desc    CDC - aggregated monitoring summary built from Tasks + Submissions
router.get('/cdc/dashboard', protect, authorize('cdc'), async (req, res) => {
  try {
    const Task = require('../models/Task');
    const Submission = require('../models/Submission');

    // Get all tasks with assigned students
    const tasks = await Task.find()
      .populate('assignedTo', 'name email studentId registerNumber department academicYear')
      .sort({ createdAt: -1 });

    // Get all submissions
    const submissions = await Submission.find()
      .populate('student', 'name email studentId registerNumber department academicYear')
      .populate('task', 'title type maxScore questions');

    // Build a submission lookup: { `${studentId}_${taskId}`: submissionDoc }
    const subLookup = {};
    submissions.forEach(sub => {
      const key = `${sub.student?._id || sub.student}_${sub.task?._id || sub.task}`;
      subLookup[key] = sub;
    });

    // Get malpractice records for phone/camera stats
    let malpracticeRecords = [];
    try {
      const Malpractice = require('../models/Malpractice');
      malpracticeRecords = await Malpractice.find().lean();
    } catch (e) { /* model may not exist */ }

    // Get assessment records for camera/monitoring data
    let assessmentRecords = [];
    try {
      assessmentRecords = await Assessment.find().lean();
    } catch (e) { /* might be empty */ }

    // Build monitoring rows: one row per (student, task) assignment
    const monitoringData = [];
    let totalAssigned = 0;
    let submitted = 0;
    let present = 0;
    let absent = 0;
    let attending = 0;
    let underReview = 0;
    let cameraIssues = 0;
    let phoneDetected = 0;

    tasks.forEach(task => {
      if (!task.assignedTo || task.assignedTo.length === 0) return;
      task.assignedTo.forEach(student => {
        if (!student || !student._id) return;
        totalAssigned++;
        const key = `${student._id}_${task._id}`;
        const sub = subLookup[key];

        // Determine assessment status
        let assessmentStatus = 'Not Started';
        let attendanceStatus = 'Absent';
        let score = null;
        let maxScore = task.maxScore || 0;
        let submittedAt = null;

        if (sub) {
          assessmentStatus = sub.status === 'graded' ? 'Completed' : 'Submitted';
          attendanceStatus = 'Present';
          score = sub.score;
          submittedAt = sub.submittedAt;
          submitted++;
          present++;
          if (sub.status === 'submitted') underReview++;
        } else if (task.status === 'pending' || task.status === 'active') {
          // Task is active but no submission yet — could be in progress or not started
          assessmentStatus = 'Not Started';
          attendanceStatus = 'Under Review';
          absent++;
        } else {
          absent++;
        }

        // Camera status from Assessment model (if exists)
        const assessDoc = assessmentRecords.find(a =>
          a.student && a.student.toString() === student._id.toString() &&
          a.task && a.task.toString() === task._id.toString()
        );
        let cameraStatus = 'not_started';
        let monitoringSummary = null;
        if (assessDoc) {
          cameraStatus = assessDoc.cameraStatus || 'not_started';
          monitoringSummary = assessDoc.monitoringSummary;
          if (cameraStatus === 'disconnected') cameraIssues++;
          if (monitoringSummary && monitoringSummary.phoneDetectionCount > 0) phoneDetected++;
        }

        // Malpractice check
        const studentMalpractice = malpracticeRecords.filter(m =>
          m.studentId && m.studentId.toString() === student._id.toString()
        );
        let monitoringStatus = 'Clean';
        if (studentMalpractice.length > 0) {
          const hasHigh = studentMalpractice.some(m => m.severity === 'high');
          monitoringStatus = hasHigh ? 'Suspicious' : 'Warning';
        } else if (monitoringSummary) {
          if (monitoringSummary.phoneDetectionCount > 0) monitoringStatus = 'Suspicious';
          else if (monitoringSummary.tabSwitchCount > 3 || monitoringSummary.faceAbsenceCount > 2) monitoringStatus = 'Warning';
          else if (monitoringSummary.totalWarnings > 0) monitoringStatus = 'Minor Issues';
        }

        monitoringData.push({
          _id: sub ? sub._id : `${student._id}_${task._id}`,
          student: student,
          task: { _id: task._id, title: task.title, type: task.type },
          attendance: attendanceStatus,
          assessmentStatus,
          cameraStatus,
          monitoringStatus,
          score,
          maxScore,
          submittedAt,
          submissionId: sub ? sub._id : null,
          assessmentId: assessDoc ? assessDoc._id : null,
          monitoringSummary
        });
      });
    });

    res.json({
      summary: {
        totalAssigned,
        currentlyAttending: attending,
        present,
        absent,
        underReview,
        submitted,
        cameraInterruptions: cameraIssues,
        phoneDetections: phoneDetected
      },
      monitoringData
    });
  } catch (err) {
    console.error('Monitoring dashboard error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

function getMonitoringStatus(assessment) {
  if (!assessment) return 'No Data';
  const s = assessment.monitoringSummary;
  if (!s) return 'Clean';
  if (s.phoneDetectionCount > 0) return 'Suspicious';
  if (s.faceAbsenceCount > 2 || s.cameraInterruptionCount > 1 || s.tabSwitchCount > 3) return 'Warning';
  if (s.totalWarnings > 0) return 'Minor Issues';
  return 'Clean';
}

// @route   GET /api/monitoring/cdc/:assessmentId
// @desc    CDC views detailed monitoring logs for a specific assessment
router.get('/cdc/:assessmentId', protect, authorize('cdc'), async (req, res) => {
  try {
    const events = await MonitoringEvent.find({ assessment: req.params.assessmentId })
      .populate('student', 'name email studentId')
      .sort({ timestamp: 1 });
    const assessment = await Assessment.findById(req.params.assessmentId)
      .populate('student', 'name email studentId registerNumber')
      .populate('task', 'title type');
    res.json({ assessment, events });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/monitoring/cdc/suspicious
// @desc    CDC gets assessments with suspicious events
router.get('/cdc/suspicious', protect, authorize('cdc'), async (req, res) => {
  try {
    const assessments = await Assessment.find({
      $or: [
        { 'monitoringSummary.phoneDetectionCount': { $gt: 0 } },
        { 'monitoringSummary.faceAbsenceCount': { $gt: 2 } },
        { 'monitoringSummary.cameraInterruptionCount': { $gt: 1 } },
        { 'monitoringSummary.tabSwitchCount': { $gt: 3 } }
      ]
    })
      .populate('student', 'name email studentId registerNumber department academicYear')
      .populate('task', 'title type');
    res.json(assessments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
