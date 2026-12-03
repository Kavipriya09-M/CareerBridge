// models/Round.js - Round schema for assessment rounds
const mongoose = require('mongoose');

const roundSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  roundType: {
    type: String,
    enum: ['aptitude', 'technical', 'coding', 'group_discussion', 'interview', 'presentation'],
    required: true
  },
  sequence: {
    type: Number,
    required: true,
    min: 1
  },
  assessmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Task',
    required: true
  },
  duration: {
    type: Number,  // Duration in minutes
    required: true,
    min: 1
  },
  totalQuestions: {
    type: Number,
    default: 0
  },
  totalPoints: {
    type: Number,
    default: 0
  },
  passingScore: {
    type: Number,
    default: 0
  },
  questions: [{
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question'
    },
    points: {
      type: Number,
      default: 1
    },
    sequence: {
      type: Number
    }
  }],
  shuffleQuestions: {
    type: Boolean,
    default: false
  },
  shuffleOptions: {
    type: Boolean,
    default: false
  },
  allowBacktracking: {
    type: Boolean,
    default: true
  },
  showResultImmediately: {
    type: Boolean,
    default: false
  },
  negativeMarking: {
    type: Boolean,
    default: false
  },
  negativeMarkValue: {
    type: Number,
    default: 0.25
  },
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['draft', 'scheduled', 'active', 'completed', 'cancelled'],
    default: 'draft'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  instructions: {
    type: String,
    trim: true
  },
  timezone: {
    type: String,
    default: 'UTC'
  }
}, { timestamps: true });

// Index for efficient querying
roundSchema.index({ assessmentId: 1, sequence: 1 });
roundSchema.index({ status: 1, startDate: 1 });

module.exports = mongoose.model('Round', roundSchema);