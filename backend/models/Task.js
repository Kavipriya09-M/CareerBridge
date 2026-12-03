// models/Task.js - Enhanced Mongoose schema for tasks
const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  questionText: { type: String, required: true },
  questionType: { type: String, enum: ['mcq', 'coding', 'written'], default: 'mcq' },
  options: [{ type: String }],          // for MCQ
  correctAnswer: { type: String },       // for MCQ – the correct option text
  maxScore: { type: Number, default: 1 }
}, { _id: true });

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  type: { type: String, required: true },
  description: { type: String },
  duration: { type: String },
  durationMinutes: { type: Number, default: 30 },
  deadline: { type: String },
  status: { type: String, enum: ['pending', 'upcoming', 'active', 'completed'], default: 'upcoming' },
  icon: { type: String, default: '📝' },
  assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  assignedTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  targetYear: { type: String },
  targetDepartment: { type: String },
  targetSection: { type: String },
  assessmentDate: { type: Date },
  assessmentStartTime: { type: String },   // e.g. "10:00"
  assessmentEndTime: { type: String },     // e.g. "11:30"
  monitoringRequired: { type: Boolean, default: true },
  questions: [questionSchema],
  maxScore: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  
  // CDC-specific fields
  isCdcAssessment: { type: Boolean, default: false },
  cdcAssessmentType: { type: String, enum: ['practice', 'mock', 'placement', 'aptitude', 'technical'] },
  companyName: { type: String },
  registrationRequired: { type: Boolean, default: false },
  maxParticipants: { type: Number },
  currentParticipants: { type: Number, default: 0 },
  resultDeclarationDate: { type: Date },
  leaderboardEnabled: { type: Boolean, default: false },
  certificateAvailable: { type: Boolean, default: false }
}, { id: false }); // Disable auto-generated id field to avoid duplicate key errors

module.exports = mongoose.model('Task', taskSchema);
