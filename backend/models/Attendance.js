// models/Attendance.js - Enhanced Mongoose schema for attendance records
const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task' },
  sessionId: { type: String },
  studentName: { type: String },
  registerNumber: { type: String },
  startTime: { type: Date },
  endTime: { type: Date },
  status: { type: String, enum: ['Present', 'Absent', 'Under Review'], default: 'Under Review' },
  submissionStatus: { type: String, enum: ['not_submitted', 'submitted', 'graded'], default: 'not_submitted' },
  cameraStatus: { type: String, enum: ['connected', 'disconnected', 'not_started'], default: 'not_started' },
  assessment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment' },
  monitoringEvents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MonitoringEvent' }],
  finalStatus: { type: String },
  reason: { type: String },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
