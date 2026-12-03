// routes/submissions.js - Submission routes (CRUD)
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const Submission = require('../models/Submission');
const Task = require('../models/Task');

// @route   POST /api/submissions
// @desc    Student submits assessment answers, calculate score and save
router.post('/', protect, authorize('student'), async (req, res) => {
  try {
    const { taskId, answers, timeTaken, warnings, tabSwitchCount, monitoringSummary } = req.body;
    if (!taskId) return res.status(400).json({ message: 'taskId is required' });

    // Check if student already submitted for this task
    const existing = await Submission.findOne({ student: req.user._id, task: taskId });
    if (existing) {
      return res.status(409).json({ message: 'You have already submitted this assessment', submission: existing });
    }

    // Fetch task with questions to calculate score
    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    // Calculate score for MCQ questions (auto-graded)
    let score = 0;
    let maxScore = task.maxScore || 0;
    const gradedAnswers = {};

    if (task.questions && task.questions.length > 0 && answers) {
      task.questions.forEach(q => {
        const qId = q._id.toString();
        const studentAnswer = answers[qId];
        gradedAnswers[qId] = {
          questionId: qId,
          questionType: q.questionType,
          studentAnswer: studentAnswer || null,
          isCorrect: false,
          pointsAwarded: 0,
          maxScore: q.maxScore || 1
        };

        if (q.questionType === 'mcq' && studentAnswer != null) {
          // Compare the student's selected option text with the correct answer
          const selectedOption = q.options[parseInt(studentAnswer)];
          if (selectedOption && selectedOption === q.correctAnswer) {
            gradedAnswers[qId].isCorrect = true;
            gradedAnswers[qId].pointsAwarded = q.maxScore || 1;
            score += q.maxScore || 1;
          }
        }
        // coding and written are NOT auto-graded – CDC reviews manually
      });
    }

    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;

    const submission = new Submission({
      student: req.user._id,
      task: taskId,
      answers: gradedAnswers,
      score,
      maxScore,
      percentage,
      status: 'submitted',
      submittedAt: new Date()
    });

    await submission.save();

    // Update task status to 'completed' for this student
    // (We mark on the task itself only if every assigned student has submitted, 
    //  but per-student we just keep the submission record.)
    // However the user wants task status to update, so update task status for simplicity
    try {
      await Task.findByIdAndUpdate(taskId, { status: 'completed' });
    } catch (e) {
      console.warn('Could not update task status:', e.message);
    }

    console.log(`✅ Submission saved: student=${req.user.name}, task=${task.title}, score=${score}/${maxScore} (${percentage}%)`);

    res.status(201).json({
      message: 'Assessment submitted successfully',
      submission: {
        _id: submission._id,
        score,
        maxScore,
        percentage,
        status: 'submitted',
        submittedAt: submission.submittedAt
      }
    });
  } catch (err) {
    console.error('Submission error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// @route   GET /api/submissions/student
// @desc    Student gets their submissions
router.get('/student', protect, authorize('student'), async (req, res) => {
  try {
    const submissions = await Submission.find({ student: req.user._id })
      .populate('task', 'title type maxScore questions')
      .sort({ submittedAt: -1 });
    res.json(submissions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/submissions/cdc/all
// @desc    CDC gets all submissions
router.get('/cdc/all', protect, authorize('cdc'), async (req, res) => {
  try {
    const submissions = await Submission.find()
      .populate('student', 'name email studentId registerNumber department academicYear')
      .populate('task', 'title type maxScore questions')
      .populate('gradedBy', 'name')
      .sort({ submittedAt: -1 });
    res.json(submissions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/submissions/cdc/task/:taskId
// @desc    CDC gets submissions for a specific task
router.get('/cdc/task/:taskId', protect, authorize('cdc'), async (req, res) => {
  try {
    const submissions = await Submission.find({ task: req.params.taskId })
      .populate('student', 'name email studentId registerNumber department academicYear')
      .populate('task', 'title type maxScore questions')
      .sort({ submittedAt: -1 });
    res.json(submissions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PATCH /api/submissions/:id/grade
// @desc    CDC grades a submission
router.patch('/:id/grade', protect, authorize('cdc'), async (req, res) => {
  const { score, feedback } = req.body;
  try {
    const submission = await Submission.findById(req.params.id);
    if (!submission) return res.status(404).json({ message: 'Submission not found' });
    if (score !== undefined) submission.score = score;
    if (feedback) submission.feedback = feedback;
    submission.status = 'graded';
    submission.gradedBy = req.user._id;
    if (submission.maxScore > 0) {
      submission.percentage = Math.round((submission.score / submission.maxScore) * 100);
    }
    await submission.save();
    res.json(submission);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
