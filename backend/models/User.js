const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true,
    unique: true
  },
  passwordHash: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['student', 'cdc'],
    required: true
  },
  studentId: {
    type: String
  },
  registerNumber: {
    type: String
  },
  department: {
    type: String
  },
  section: {
    type: String
  },
  academicYear: {
    type: String
  },
  batch: {
    type: String
  },
  cgpa: {
    type: Number
  },
  status: {
    type: String,
    enum: ['Active', 'Inactive', 'Graduated'],
    default: 'Active'
  },
  
  // CDC-specific fields for students
  placementStatus: {
    type: String,
    enum: ['not_applied', 'applied', 'shortlisted', 'selected', 'placed'],
    default: 'not_applied'
  },
  placedCompany: {
    type: String
  },
  placementPackage: {
    type: Number,
    default: 0
  },
  placementDate: {
    type: Date
  },
  
  // Assessment performance tracking
  totalAssessments: {
    type: Number,
    default: 0
  },
  assessmentsCompleted: {
    type: Number,
    default: 0
  },
  averageScore: {
    type: Number,
    default: 0
  },
  bestScore: {
    type: Number,
    default: 0
  },
  
  // Skills and preferences
  technicalSkills: [{
    skill: String,
    level: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'expert']
    }
  }],
  preferredJobRoles: [{
    type: String
  }],
  preferredLocations: [{
    type: String
  }],
  
  // Resume and documents
  resumeUrl: {
    type: String
  },
  portfolioUrl: {
    type: String
  },
  linkedinUrl: {
    type: String
  },
  githubUrl: {
    type: String
  }
}, { timestamps: true });

// Compare entered password with stored hash
userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.passwordHash);
};

// Hash password only once before saving
userSchema.pre('save', async function () {
  if (!this.isModified('passwordHash')) {
    return;
  }

  const salt = await bcrypt.genSalt(10);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
});

module.exports = mongoose.model('User', userSchema);