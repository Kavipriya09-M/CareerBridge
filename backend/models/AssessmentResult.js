// models/AssessmentResult.js - Assessment result tracking
const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema({
  questionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Question',
    required: true
  },
  roundId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Round',
    required: true
  },
  answer: {
    type: mongoose.Schema.Types.Mixed  // Can be string for MCQ, object for coding, etc.
  },
  isCorrect: {
    type: Boolean
  },
  pointsAwarded: {
    type: Number,
    default: 0
  },
  timeTaken: {
    type: Number,  // Time in seconds
    default: 0
  },
  submittedAt: {
    type: Date
  }
}, { _id: true });

const roundResultSchema = new mongoose.Schema({
  roundId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Round',
    required: true
  },
  roundName: {
    type: String,
    required: true
  },
  roundType: {
    type: String,
    required: true
  },
  startTime: {
    type: Date
  },
  endTime: {
    type: Date
  },
  totalQuestions: {
    type: Number,
    default: 0
  },
  questionsAttempted: {
    type: Number,
    default: 0
  },
  correctAnswers: {
    type: Number,
    default: 0
  },
  totalPoints: {
    type: Number,
    default: 0
  },
  score: {
    type: Number,
    default: 0
  },
  passingScore: {
    type: Number,
    default: 0
  },
  isPassed: {
    type: Boolean,
    default: false
  },
  answers: [answerSchema],
  feedback: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['not_started', 'in_progress', 'completed', 'abandoned'],
    default: 'not_started'
  }
}, { _id: true });

const assessmentResultSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  assessment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Task',
    required: true
  },
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company'
  },
  registrationId: {
    type: String,
    unique: true
  },
  startTime: {
    type: Date
  },
  endTime: {
    type: Date
  },
  totalDuration: {
    type: Number,  // In minutes
    default: 0
  },
  roundResults: [roundResultSchema],
  overallScore: {
    type: Number,
    default: 0
  },
  totalRounds: {
    type: Number,
    default: 0
  },
  roundsCompleted: {
    type: Number,
    default: 0
  },
  roundsPassed: {
    type: Number,
    default: 0
  },
  finalStatus: {
    type: String,
    enum: ['not_started', 'in_progress', 'completed', 'disqualified', 'qualified', 'selected'],
    default: 'not_started'
  },
  rank: {
    type: Number
  },
  percentile: {
    type: Number
  },
  certificateUrl: {
    type: String
  },
  feedback: {
    type: String,
    trim: true
  },
  isEligibleForNextRound: {
    type: Boolean,
    default: false
  },
  nextRoundId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Round'
  }
}, { timestamps: true });

// Index for efficient querying
assessmentResultSchema.index({ student: 1, assessment: 1 });
assessmentResultSchema.index({ assessment: 1, overallScore: -1 });
assessmentResultSchema.index({ finalStatus: 1 });
assessmentResultSchema.index({ company: 1 });

module.exports = mongoose.model('AssessmentResult', assessmentResultSchema);