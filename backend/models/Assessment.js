// models/Assessment.js - Enhanced Mongoose schema for assessments
const mongoose = require('mongoose');

const assessmentSchema = new mongoose.Schema({
  sessionId: { type: String },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task' },
  startTime: { type: Date },
  endTime: { type: Date },
  status: { type: String, enum: ['not_started', 'in_progress', 'completed', 'abandoned'], default: 'not_started' },
  durationMinutes: { type: Number },
  answers: { type: mongoose.Schema.Types.Mixed },
  score: { type: Number },
  cameraStatus: { type: String, enum: ['connected', 'disconnected', 'not_started'], default: 'not_started' },
  submissionStatus: { type: String, enum: ['not_submitted', 'submitted', 'graded'], default: 'not_submitted' },
  monitoringSummary: {
    faceAbsenceCount: { type: Number, default: 0 },
    cameraInterruptionCount: { type: Number, default: 0 },
    phoneDetectionCount: { type: Number, default: 0 },
    tabSwitchCount: { type: Number, default: 0 },
    totalWarnings: { type: Number, default: 0 }
  }
}, { timestamps: true });

module.exports = mongoose.model('Assessment', assessmentSchema);
