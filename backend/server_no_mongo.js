// server_no_mongo.js - Simplified backend without MongoDB for assignment
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Serve static frontend files from the project root
app.use(express.static(path.join(__dirname, '..')));

// In-memory storage for demo
let users = [];
let tasks = [];
let assessments = [];
let submissions = [];

// Demo data initialization
function initializeDemoData() {
  // CDC Admin
  const cdcId = 'cdc-' + Date.now();
  users.push({
    _id: cdcId,
    name: 'CDC Admin',
    email: 'cdc@placementpro.com',
    passwordHash: bcrypt.hashSync('cdc123', 10),
    role: 'cdc',
    department: 'Placement Cell',
    status: 'Active'
  });

  // Student Demo
  const studentId = 'student-' + Date.now();
  users.push({
    _id: studentId,
    name: 'Kavipriya M',
    email: 'student@placementpro.com',
    passwordHash: bcrypt.hashSync('student123', 10),
    role: 'student',
    studentId: '22CS001',
    registerNumber: '912222104045',
    department: 'CSE',
    section: 'B',
    academicYear: 'III',
    batch: 'A',
    cgpa: 8.7,
    status: 'Active'
  });

  // Sample task with mixed question types
  const taskId = 'task-' + Date.now();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  tasks.push({
    _id: taskId,
    title: 'Aptitude Assessment - Demo',
    type: 'Aptitude Test',
    description: 'Sample assessment with different question types for testing.',
    duration: '30 Minutes',
    durationMinutes: 30,
    deadline: tomorrow.toISOString().split('T')[0],
    status: 'pending',
    icon: '📝',
    assignedBy: cdcId,
    assignedTo: [studentId],
    targetYear: 'III',
    targetDepartment: 'CSE',
    targetSection: 'B',
    assessmentDate: tomorrow,
    assessmentStartTime: '10:00',
    assessmentEndTime: '10:30',
    monitoringRequired: true,
    questions: [
      {
        _id: 'q1',
        questionText: 'What is 25% of 200?',
        questionType: 'mcq',
        options: ['25', '50', '75', '100'],
        correctAnswer: '50',
        maxScore: 2
      },
      {
        _id: 'q2',
        questionText: 'Write a function to reverse a string.',
        questionType: 'coding',
        maxScore: 5,
        codingInstructions: 'Write a function that takes a string and returns its reverse.',
        language: 'javascript'
      },
      {
        _id: 'q3',
        questionText: 'Explain the importance of data structures.',
        questionType: 'written',
        maxScore: 3,
        answerLength: 'medium'
      }
    ],
    maxScore: 10,
    createdAt: new Date()
  });

  console.log('Demo data initialized:');
  console.log('- CDC: cdc@placementpro.com / cdc123');
  console.log('- Student: student@placementpro.com / student123');
  console.log('- 1 sample task with MCQ, Coding, Written questions');
}

// Initialize demo data
initializeDemoData();

// JWT middleware
const protect = (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token' });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = users.find(u => u._id === decoded.id);
    if (!req.user) {
      return res.status(401).json({ message: 'User not found' });
    }
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized for this role' });
    }
    next();
  };
};

// Auth Routes
app.post('/api/auth/login', async (req, res) => {
  const { email, password, role } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password required' });
  }
  
  const user = users.find(u => u.email === email);
  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }
  
  if (role && user.role !== role) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }
  
  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }
  
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '2h',
  });
  
  res.json({
    token,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      studentId: user.studentId,
      registerNumber: user.registerNumber,
      department: user.department,
      section: user.section,
      academicYear: user.academicYear,
      batch: user.batch,
      cgpa: user.cgpa,
      status: user.status
    }
  });
});

app.get('/api/auth/me', protect, (req, res) => {
  res.json({
    _id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    role: req.user.role,
    studentId: req.user.studentId,
    registerNumber: req.user.registerNumber,
    department: req.user.department,
    section: req.user.section,
    academicYear: req.user.academicYear,
    batch: req.user.batch,
    cgpa: req.user.cgpa,
    status: req.user.status
  });
});

// Task Routes
app.get('/api/tasks', protect, (req, res) => {
  if (req.user.role === 'student') {
    const studentTasks = tasks.filter(t => 
      t.assignedTo.includes(req.user._id) || t.assignedTo.length === 0
    );
    return res.json(studentTasks);
  }
  res.json(tasks);
});

app.get('/api/tasks/:id', protect, (req, res) => {
  const task = tasks.find(t => t._id === req.params.id);
  if (!task) return res.status(404).json({ message: 'Task not found' });
  
  if (req.user.role === 'student') {
    const isAssigned = task.assignedTo.includes(req.user._id) || task.assignedTo.length === 0;
    if (!isAssigned) {
      return res.status(403).json({ message: 'Not authorized' });
    }
  }
  
  res.json(task);
});

app.post('/api/tasks', protect, authorize('cdc'), (req, res) => {
  const task = {
    _id: 'task-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9),
    ...req.body,
    assignedBy: req.user._id,
    createdAt: new Date()
  };
  tasks.push(task);
  res.status(201).json(task);
});

// Assessment Routes
app.post('/api/assessments/start', protect, authorize('student'), (req, res) => {
  const { taskId } = req.body;
  const task = tasks.find(t => t._id === taskId);
  
  if (task) {
    // Check grace period
    if (task.assessmentDate && task.assessmentStartTime) {
      const assessmentDate = new Date(task.assessmentDate);
      const [hours, minutes] = task.assessmentStartTime.split(':').map(Number);
      const scheduledStartTime = new Date(assessmentDate);
      scheduledStartTime.setHours(hours, minutes, 0, 0);
      
      const currentTime = new Date();
      const timeDiff = (currentTime - scheduledStartTime) / (1000 * 60);
      const GRACE_PERIOD_MINUTES = 15;
      
      if (timeDiff < -15) {
        return res.status(400).json({ 
          message: 'Assessment not available yet. Please wait until 15 minutes before the scheduled start time.',
          scheduledStartTime: scheduledStartTime.toISOString()
        });
      } else if (timeDiff > GRACE_PERIOD_MINUTES) {
        return res.status(400).json({ 
          message: 'Assessment start window has closed. The 15-minute grace period has expired.',
          scheduledStartTime: scheduledStartTime.toISOString()
        });
      }
    }
  }
  
  const assessment = {
    _id: 'assessment-' + Date.now(),
    sessionId: `ASSESS-${Date.now()}-${req.user._id.slice(-6)}`,
    student: req.user._id,
    task: taskId || null,
    startTime: new Date(),
    status: 'in_progress',
    durationMinutes: task ? task.durationMinutes : 30,
    cameraStatus: 'connected',
    monitoringSummary: {
      faceAbsenceCount: 0,
      cameraInterruptionCount: 0,
      phoneDetectionCount: 0,
      totalWarnings: 0
    },
    answers: {},
    score: 0,
    submissionStatus: 'not_submitted'
  };
  
  assessments.push(assessment);
  
  res.status(201).json({
    assessmentId: assessment._id,
    startTime: assessment.startTime,
    durationMinutes: assessment.durationMinutes,
    withinGracePeriod: true,
    message: task && task.assessmentStartTime ? 
      `Assessment started within grace period. Scheduled: ${task.assessmentStartTime}` :
      'Assessment started'
  });
});

app.patch('/api/assessments/:id/submit', protect, authorize('student'), (req, res) => {
  const { answers } = req.body;
  const assessment = assessments.find(a => a._id === req.params.id);
  
  if (!assessment) return res.status(404).json({ message: 'Assessment not found' });
  if (assessment.student !== req.user._id) {
    return res.status(403).json({ message: 'Not authorized' });
  }
  
  // Auto-grade MCQ answers
  let score = 0;
  let maxScore = 0;
  const task = assessment.task ? tasks.find(t => t._id === assessment.task) : null;
  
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
  
  // Create submission record
  const submission = {
    _id: 'submission-' + Date.now(),
    student: req.user._id,
    task: assessment.task,
    assessment: assessment._id,
    answers,
    score,
    maxScore: maxScore || (task ? task.maxScore : 0),
    percentage: maxScore > 0 ? Math.round((score / maxScore) * 100) : 0,
    status: 'submitted',
    submittedAt: new Date()
  };
  
  submissions.push(submission);
  
  // Update task status
  if (task) {
    task.status = 'completed';
  }
  
  res.json({
    message: 'Assessment submitted',
    assessmentId: assessment._id,
    score,
    maxScore,
    percentage: maxScore > 0 ? Math.round((score / maxScore) * 100) : 0
  });
});

app.patch('/api/assessments/:id/camera-status', protect, (req, res) => {
  const { cameraStatus } = req.body;
  const assessment = assessments.find(a => a._id === req.params.id);
  
  if (!assessment) return res.status(404).json({ message: 'Assessment not found' });
  if (req.user.role === 'student' && assessment.student !== req.user._id) {
    return res.status(403).json({ message: 'Not authorized' });
  }
  
  assessment.cameraStatus = cameraStatus;
  res.json({ message: 'Camera status updated' });
});

app.patch('/api/assessments/:id/monitoring', protect, (req, res) => {
  const { eventType } = req.body;
  const assessment = assessments.find(a => a._id === req.params.id);
  
  if (!assessment) return res.status(404).json({ message: 'Assessment not found' });
  
  if (eventType === 'faceMissing') assessment.monitoringSummary.faceAbsenceCount += 1;
  if (eventType === 'cameraLost') assessment.monitoringSummary.cameraInterruptionCount += 1;
  if (eventType === 'phoneDetected') assessment.monitoringSummary.phoneDetectionCount += 1;
  assessment.monitoringSummary.totalWarnings += 1;
  
  res.json({ message: 'Monitoring updated', summary: assessment.monitoringSummary });
});

// Monitoring Routes
app.post('/api/monitoring/:assessmentId', protect, (req, res) => {
  res.json({ message: 'Monitoring event logged' });
});

// Fallback: serve index.html for root
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Endpoint not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Server error', error: err.message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('No MongoDB required - using in-memory storage');
  console.log('Demo accounts available:');
  console.log('  CDC: cdc@placementpro.com / cdc123');
  console.log('  Student: student@placementpro.com / student123');
});