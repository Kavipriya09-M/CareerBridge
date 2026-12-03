// routes/tasks.js - Task routes (CRUD)
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const Task = require('../models/Task');
const User = require('../models/User');

// @route   GET /api/tasks
// @desc    Get tasks. Students see assigned tasks. CDC sees all.
router.get('/', protect, async (req, res) => {
  try {
    if (req.user.role === 'student') {
      const tasks = await Task.find({
        $or: [
          { assignedTo: req.user._id },
          { assignedTo: { $size: 0 } }
        ],
      }).populate('assignedBy', 'name email').sort({ createdAt: -1 });
      return res.json(tasks);
    }
    const tasks = await Task.find().populate('assignedBy', 'name email').populate('assignedTo', 'name email studentId').sort({ createdAt: -1 });
    res.json(tasks);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/tasks/:id
// @desc    Get single task with full details
router.get('/:id', protect, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('assignedBy', 'name email')
      .populate('assignedTo', 'name email studentId registerNumber');
    if (!task) return res.status(404).json({ message: 'Task not found' });

    // Students can only access tasks assigned to them
    if (req.user.role === 'student') {
      const isAssigned = task.assignedTo.some(s => s._id.toString() === req.user._id.toString());
      const isPublic = task.assignedTo.length === 0;
      if (!isAssigned && !isPublic) {
        return res.status(403).json({ message: 'Not authorized to access this task' });
      }
    }
    res.json(task);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/tasks
// @desc    CDC creates a new task with questions and auto-assigns to matching students
router.post('/', protect, authorize('cdc'), async (req, res) => {
  const {
    title, type, duration, durationMinutes, deadline, status, icon,
    description, targetYear, targetDepartment, targetSection,
    assessmentDate, assessmentStartTime, assessmentEndTime,
    monitoringRequired, questions
  } = req.body;
  try {
    // Calculate maxScore from questions
    let maxScore = 0;
    if (questions && questions.length > 0) {
      maxScore = questions.reduce((sum, q) => sum + (q.maxScore || 1), 0);
    }

    const task = new Task({
      title, type, duration, durationMinutes: durationMinutes || 30,
      deadline, status: status || 'upcoming', icon: icon || '📝',
      description, assignedBy: req.user._id,
      targetYear, targetDepartment, targetSection,
      assessmentDate, assessmentStartTime, assessmentEndTime,
      monitoringRequired: monitoringRequired !== false,
      questions: questions || [],
      maxScore
    });

    // Auto-assign to matching students
    const filter = { role: 'student', status: 'Active' };
    if (targetYear && targetYear !== 'All Years') filter.academicYear = targetYear;
    if (targetDepartment && targetDepartment !== 'All Departments') filter.department = targetDepartment;
    if (targetSection && targetSection !== 'All Sections') filter.section = targetSection;

    const matchingStudents = await User.find(filter).select('_id');
    task.assignedTo = matchingStudents.map(s => s._id);

    await task.save();
    res.status(201).json(task);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/tasks/:id
// @desc    Update task
router.put('/:id', protect, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });

    if (req.user.role === 'student') {
      const isAssigned = task.assignedTo.some(id => id.toString() === req.user._id.toString());
      if (!isAssigned) {
        return res.status(403).json({ message: 'Not authorized to modify this task' });
      }
      // Students can only update status
      if (req.body.status) task.status = req.body.status;
    } else {
      // CDC can update everything
      Object.assign(task, req.body);
    }

    await task.save();
    res.json(task);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/tasks/:id
// @desc    CDC deletes a task
router.delete('/:id', protect, authorize('cdc'), async (req, res) => {
  try {
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found' });
    res.json({ message: 'Task deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
