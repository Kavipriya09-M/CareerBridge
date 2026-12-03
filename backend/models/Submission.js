// models/Submission.js - Mongoose schema for assessment submissions
const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },
  assessment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment' },
  answers: { type: mongoose.Schema.Types.Mixed },
  score: { type: Number },
  maxScore: { type: Number },
  percentage: { type: Number },
  submittedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ['submitted', 'graded', 'reviewed'], default: 'submitted' },
  gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  feedback: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Submission', submissionSchema);
