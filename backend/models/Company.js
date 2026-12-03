// models/Company.js - Company schema for placement drives
const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  industry: {
    type: String,
    enum: ['IT', 'Manufacturing', 'Finance', 'Healthcare', 'Education', 'Retail', 'Consulting', 'Other']
  },
  website: {
    type: String,
    trim: true
  },
  logo: {
    type: String,
    default: ''
  },
  contactEmail: {
    type: String,
    trim: true
  },
  contactPhone: {
    type: String,
    trim: true
  },
  address: {
    type: String,
    trim: true
  },
  ctcOffered: {
    type: Number,
    required: true
  },
  jobRole: {
    type: String,
    required: true,
    trim: true
  },
  jobLocation: {
    type: String,
    required: true,
    trim: true
  },
  eligibilityCriteria: {
    cgpaMin: {
      type: Number,
      default: 0
    },
    backlogsAllowed: {
      type: Number,
      default: 0
    },
    targetDepartments: [{
      type: String
    }],
    targetYears: [{
      type: String
    }]
  },
  driveDate: {
    type: Date,
    required: true
  },
  registrationDeadline: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['upcoming', 'ongoing', 'completed', 'cancelled'],
    default: 'upcoming'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  registeredStudents: [{
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    registrationDate: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['registered', 'shortlisted', 'rejected', 'selected'],
      default: 'registered'
    },
    roundResults: [{
      roundName: String,
      roundType: String,
      score: Number,
      feedback: String,
      status: String
    }],
    finalStatus: {
      type: String,
      enum: ['pending', 'selected', 'rejected', 'offer_accepted', 'offer_declined']
    }
  }],
  totalRegistered: {
    type: Number,
    default: 0
  },
  totalSelected: {
    type: Number,
    default: 0
  }
}, { timestamps: true });

module.exports = mongoose.model('Company', companySchema);