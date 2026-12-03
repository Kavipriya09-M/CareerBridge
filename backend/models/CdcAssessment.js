// models/CdcAssessment.js - CDC-specific assessment model
const mongoose = require('mongoose');

const cdcAssessmentSchema = new mongoose.Schema({
  taskId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Task',
    required: true
  },
  assessmentType: {
    type: String,
    enum: ['practice', 'mock', 'actual', 'placement', 'aptitude', 'technical'],
    required: true
  },
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company'
  },
  rounds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Round'
  }],
  totalRounds: {
    type: Number,
    default: 1
  },
  isRoundBased: {
    type: Boolean,
    default: false
  },
  roundSequence: {
    type: String,
    enum: ['sequential', 'parallel', 'optional'],
    default: 'sequential'
  },
  eligibilityCriteria: {
    minCGPA: {
      type: Number,
      default: 0
    },
    maxBacklogs: {
      type: Number,
      default: 0
    },
    targetDepartments: [{
      type: String
    }],
    targetYears: [{
      type: String
    }],
    prerequisiteAssessments: [{
      assessmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Task'
      },
      minScore: {
        type: Number,
        default: 0
      }
    }]
  },
  registrationStartDate: {
    type: Date,
    required: true
  },
  registrationEndDate: {
    type: Date,
    required: true
  },
  assessmentStartDate: {
    type: Date,
    required: true
  },
  assessmentEndDate: {
    type: Date,
    required: true
  },
  resultDeclarationDate: {
    type: Date
  },
  maxParticipants: {
    type: Number
  },
  currentParticipants: {
    type: Number,
    default: 0
  },
  isFull: {
    type: Boolean,
    default: false
  },
  fee: {
    type: Number,
    default: 0
  },
  isPaid: {
    type: Boolean,
    default: false
  },
  certificateTemplate: {
    type: String
  },
  cutOffScores: {
    overall: {
      type: Number,
      default: 0
    },
    perRound: [{
      roundId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Round'
      },
      minScore: {
        type: Number,
        default: 0
      }
    }]
  },
  leaderboardEnabled: {
    type: Boolean,
    default: true
  },
  showRank: {
    type: Boolean,
    default: false
  },
  showPercentile: {
    type: Boolean,
    default: false
  },
  allowRetake: {
    type: Boolean,
    default: false
  },
  maxRetakes: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['draft', 'registration_open', 'registration_closed', 'ongoing', 'completed', 'cancelled'],
    default: 'draft'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  coordinators: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  instructions: {
    type: String,
    trim: true
  },
  resources: [{
    name: String,
    url: String,
    type: String
  }],
  analytics: {
    totalRegistered: {
      type: Number,
      default: 0
    },
    totalAttempted: {
      type: Number,
      default: 0
    },
    totalPassed: {
      type: Number,
      default: 0
    },
    averageScore: {
      type: Number,
      default: 0
    },
    highestScore: {
      type: Number,
      default: 0
    },
    lowestScore: {
      type: Number,
      default: 0
    }
  }
}, { timestamps: true });

// Index for efficient querying
cdcAssessmentSchema.index({ taskId: 1 });
cdcAssessmentSchema.index({ assessmentType: 1, status: 1 });
cdcAssessmentSchema.index({ registrationEndDate: 1 });
cdcAssessmentSchema.index({ assessmentStartDate: 1 });
cdcAssessmentSchema.index({ createdBy: 1 });

module.exports = mongoose.model('CdcAssessment', cdcAssessmentSchema);