// routes/assessments.js - Assessment routes
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const Assessment = require('../models/Assessment');
const Task = require('../models/Task');
const Attendance = require('../models/Attendance');
const Submission = require('../models/Submission');

// @route   POST /api/assessments/start
// @desc    Student starts an assessment session with 15-minute grace period
router.post('/start', protect, authorize('student'), async (req, res) => {
  const { taskId } = req.body;
  try {
    const task = taskId ? await Task.findById(taskId) : null;
    
    // Check if task exists and has scheduled assessment
    if (task) {
      // Check for assessment schedule with grace period
      if (task.assessmentDate && task.assessmentStartTime) {
        const assessmentDate = new Date(task.assessmentDate);
        const [hours, minutes] = task.assessmentStartTime.split(':').map(Number);
        const scheduledStartTime = new Date(assessmentDate);
        scheduledStartTime.setHours(hours, minutes, 0, 0);
        
        const currentTime = new Date();
        
        // Calculate time difference in minutes
        const timeDiff = (currentTime - scheduledStartTime) / (1000 * 60);
        
        // Allow start within 15-minute grace period after scheduled start time
        const GRACE_PERIOD_MINUTES = 15;
        
        if (timeDiff < -15) {
          // Too early (more than 15 minutes before scheduled time)
          return res.status(400).json({ 
            message: 'Assessment not available yet. Please wait until 15 minutes before the scheduled start time.',
            scheduledStartTime: scheduledStartTime.toISOString(),
            gracePeriodStart: new Date(scheduledStartTime.getTime() - (15 * 60 * 1000)).toISOString()
          });
        } else if (timeDiff > GRACE_PERIOD_MINUTES) {
          // Too late (more than 15 minutes after scheduled time)
          return res.status(400).json({ 
            message: 'Assessment start window has closed. The 15-minute grace period has expired.',
            scheduledStartTime: scheduledStartTime.toISOString(),
            gracePeriodEnd: new Date(scheduledStartTime.getTime() + (GRACE_PERIOD_MINUTES * 60 * 1000)).toISOString(),
            currentTime: currentTime.toISOString()
          });
        }
        
        // Within grace period, log the actual start time
        console.log(`Assessment start for task ${taskId}: Scheduled at ${scheduledStartTime}, Started at ${currentTime}, Diff: ${timeDiff.toFixed(2)} minutes`);
      }
    }
    
    const sessionId = `ASSESS-${Date.now()}-${req.user._id.toString().slice(-6)}`;

    // Check for existing in-progress assessment for same task
    if (taskId) {
      const existing = await Assessment.findOne({
        student: req.user._id,
        task: taskId,
        status: 'in_progress'
      });
      if (existing) {
        return res.json({
          assessmentId: existing._id,
          startTime: existing.startTime,
          resumed: true,
          withinGracePeriod: true
        });
      }
    }

    const assessment = new Assessment({
      sessionId,
      student: req.user._id,
      task: taskId || null,
      startTime: new Date(),
      status: 'in_progress',
      durationMinutes: task ? task.durationMinutes : 30,
      cameraStatus: 'connected'
    });
    await assessment.save();

    // Create attendance record
    const attendance = new Attendance({
      student: req.user._id,
      task: taskId || null,
      sessionId,
      studentName: req.user.name,
      registerNumber: req.user.registerNumber || '',
      startTime: new Date(),
      status: 'Under Review',
      cameraStatus: 'connected',
      assessment: assessment._id
    });
    await attendance.save();

    res.status(201).json({
      assessmentId: assessment._id,
      startTime: assessment.startTime,
      durationMinutes: assessment.durationMinutes,
      withinGracePeriod: true,
      message: task && task.assessmentStartTime ? 
        `Assessment started within grace period. Scheduled: ${task.assessmentStartTime}` :
        'Assessment started'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PATCH /api/assessments/:id/submit
// @desc    Student submits assessment answers
router.patch('/:id/submit', protect, authorize('student'), async (req, res) => {
  const { answers } = req.body;
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ message: 'Assessment not found' });
    if (assessment.student.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Auto-grade MCQ answers
    let score = 0;
    let maxScore = 0;
    const task = assessment.task ? await Task.findById(assessment.task) : null;
    if (task && task.questions && answers) {
      task.questions.forEach((q, idx) => {
        maxScore += q.maxScore || 1;
        if (q.questionType === 'mcq' && answers[idx] !== undefined) {
          if (answers[idx] === q.correctAnswer) {
            score += q.maxScore || 1;
          }
        }
      });
    }

    assessment.endTime = new Date();
    assessment.status = 'completed';
    assessment.answers = answers;
    assessment.score = score;
    assessment.submissionStatus = 'submitted';
    await assessment.save();

    // Create submission record
    const submission = new Submission({
      student: req.user._id,
      task: assessment.task,
      assessment: assessment._id,
      answers,
      score,
      maxScore: maxScore || (task ? task.maxScore : 0),
      percentage: maxScore > 0 ? Math.round((score / maxScore) * 100) : 0,
      status: 'submitted'
    });
    await submission.save();

    // Update attendance
    await Attendance.findOneAndUpdate(
      { student: req.user._id, assessment: assessment._id },
      {
        endTime: new Date(),
        status: 'Present',
        submissionStatus: 'submitted'
      }
    );

    // Update task status for this student if completed
    if (task) {
      task.status = 'completed';
      await task.save();
    }

    res.json({
      message: 'Assessment submitted',
      assessmentId: assessment._id,
      score,
      maxScore,
      percentage: maxScore > 0 ? Math.round((score / maxScore) * 100) : 0
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PATCH /api/assessments/:id/camera-status
// @desc    Update camera connection status during assessment
router.patch('/:id/camera-status', protect, async (req, res) => {
  const { cameraStatus } = req.body;
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ message: 'Assessment not found' });
    if (req.user.role === 'student' && assessment.student.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    assessment.cameraStatus = cameraStatus;
    await assessment.save();

    // Update attendance camera status
    await Attendance.findOneAndUpdate(
      { assessment: assessment._id },
      { cameraStatus }
    );

    res.json({ message: 'Camera status updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PATCH /api/assessments/:id/monitoring
// @desc    Update monitoring summary counters
router.patch('/:id/monitoring', protect, async (req, res) => {
  const { eventType } = req.body;
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ message: 'Assessment not found' });

    if (!assessment.monitoringSummary) {
      assessment.monitoringSummary = { 
        faceAbsenceCount: 0, 
        cameraInterruptionCount: 0, 
        phoneDetectionCount: 0, 
        tabSwitchCount: 0,
        totalWarnings: 0 
      };
    }
    
    // Increment appropriate counters based on event type
    if (eventType === 'faceMissing') assessment.monitoringSummary.faceAbsenceCount += 1;
    if (eventType === 'cameraLost') assessment.monitoringSummary.cameraInterruptionCount += 1;
    if (eventType === 'phoneDetected') assessment.monitoringSummary.phoneDetectionCount += 1;
    if (eventType === 'tabSwitch' || eventType === 'tabSwitchExtended' || eventType === 'windowBlur') {
      assessment.monitoringSummary.tabSwitchCount += 1;
    }
    
    // Increment total warnings for any monitoring event except positive ones
    if (!['faceRestored', 'cameraRestored', 'tabReturn', 'windowFocus'].includes(eventType)) {
      assessment.monitoringSummary.totalWarnings += 1;
    }
    assessment.markModified('monitoringSummary');
    await assessment.save();
    res.json({ message: 'Monitoring updated', summary: assessment.monitoringSummary });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/assessments/student
// @desc    Student fetches their own assessments
router.get('/student', protect, authorize('student'), async (req, res) => {
  try {
    const assessments = await Assessment.find({ student: req.user._id })
      .populate('task', 'title type duration')
      .sort({ createdAt: -1 });
    res.json(assessments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/assessments/cdc/all
// @desc    CDC gets all assessments with student info
router.get('/cdc/all', protect, authorize('cdc'), async (req, res) => {
  try {
    const assessments = await Assessment.find()
      .populate('student', 'name email studentId registerNumber department academicYear')
      .populate('task', 'title type')
      .sort({ createdAt: -1 });
    res.json(assessments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
