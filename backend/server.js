// server.js - Entry point for CareerBridge backend
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');

const authRoutes = require('./routes/auth');
const taskRoutes = require('./routes/tasks');
const assessmentRoutes = require('./routes/assessments');
const monitoringRoutes = require('./routes/monitoring');
const attendanceRoutes = require('./routes/attendance');
const submissionRoutes = require('./routes/submissions');
const faceVerificationRoutes = require('./routes/faceVerification');
const mobileDetectionRoutes = require('./routes/mobileDetection');
const malpracticeMonitoringRoutes = require('./routes/malpracticeMonitoring');

// CDC Routes
const companyRoutes = require('./routes/companies');
const questionRoutes = require('./routes/questions');
const roundRoutes = require('./routes/rounds');
const assessmentResultRoutes = require('./routes/assessmentResults');
const notificationRoutes = require('./routes/notifications');
const cdcAssessmentRoutes = require('./routes/cdcAssessments');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Serve static frontend files from the project root
app.use(express.static(path.join(__dirname, '..')));

// Connect to MongoDB
const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/careerbridge';
mongoose.connect(mongoUri)
    .then(() => {
        console.log("MongoDB connected successfully!");
    })
    .catch((err) => {
        console.error("MongoDB connection error:", err.message);
    });

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/monitoring', monitoringRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/face', faceVerificationRoutes);
app.use('/api/mobile', mobileDetectionRoutes);
app.use('/api/malpractice', malpracticeMonitoringRoutes);

// CDC Routes
app.use('/api/companies', companyRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/rounds', roundRoutes);
app.use('/api/results', assessmentResultRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/cdc-assessments', cdcAssessmentRoutes);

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
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

module.exports = app;
