const mongoose = require('mongoose');

const malpracticeSchema = new mongoose.Schema({
  // Student Information
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  registerNumber: {
    type: String,
    required: true,
    index: true
  },
  studentName: {
    type: String,
    required: true
  },
  department: {
    type: String,
    required: true
  },
  
  // Assessment Information
  assessmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Assessment',
    required: true
  },
  assessmentName: {
    type: String,
    required: true
  },
  taskId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Task'
  },
  
  // Violation Details
  violationType: {
    type: String,
    enum: [
      'FACE_MISMATCH',
      'MULTIPLE_FACES',
      'MOBILE_PHONE',
      'FACE_NOT_VISIBLE',
      'TAB_SWITCH',
      'UNAUTHORIZED_OBJECT',
      'VOICE_DETECTED',
      'OTHER'
    ],
    required: true
  },
  violationDescription: {
    type: String,
    required: true
  },
  
  // Detection Data
  detectionData: {
    faceCount: Number,
    confidence: Number,
    objectType: String,
    coordinates: {
      x: Number,
      y: Number,
      width: Number,
      height: Number
    },
    imageEvidence: String, // Base64 encoded image snippet
    timestamp: Date
  },
  
  // Warning System
  warningLevel: {
    type: String,
    enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
    default: 'MEDIUM'
  },
  warningCount: {
    type: Number,
    default: 1
  },
  isRepeatViolation: {
    type: Boolean,
    default: false
  },
  
  // Status and Review
  status: {
    type: String,
    enum: ['PENDING_REVIEW', 'UNDER_REVIEW', 'CONFIRMED', 'DISMISSED', 'ESCALATED'],
    default: 'PENDING_REVIEW'
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: {
    type: Date
  },
  reviewerComments: {
    type: String
  },
  
  // Automated Flagging
  autoFlagged: {
    type: Boolean,
    default: false
  },
  flagReason: {
    type: String
  },
  
  // Metadata
  sessionId: {
    type: String,
    index: true
  },
  ipAddress: {
    type: String
  },
  userAgent: {
    type: String
  },
  
  // Timestamps
  detectedAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  resolvedAt: {
    type: Date
  }
}, { timestamps: true });

// Indexes for efficient queries
malpracticeSchema.index({ studentId: 1, status: 1 });
malpracticeSchema.index({ registerNumber: 1, detectedAt: -1 });
malpracticeSchema.index({ assessmentId: 1, violationType: 1 });
malpracticeSchema.index({ autoFlagged: 1, status: 1 });

// Static methods
malpracticeSchema.statics.getStudentViolationCount = async function(studentId, assessmentId) {
  const counts = await this.aggregate([
    {
      $match: {
        studentId: new mongoose.Types.ObjectId(studentId),
        assessmentId: new mongoose.Types.ObjectId(assessmentId),
        status: { $ne: 'DISMISSED' }
      }
    },
    {
      $group: {
        _id: '$violationType',
        count: { $sum: 1 },
        latest: { $max: '$detectedAt' }
      }
    }
  ]);
  
  const result = {
    total: 0,
    byType: {}
  };
  
  counts.forEach(item => {
    result.byType[item._id] = {
      count: item.count,
      latest: item.latest
    };
    result.total += item.count;
  });
  
  return result;
};

malpracticeSchema.statics.autoFlagAssessment = async function(studentId, assessmentId) {
  const violationCount = await this.countDocuments({
    studentId: new mongoose.Types.ObjectId(studentId),
    assessmentId: new mongoose.Types.ObjectId(assessmentId),
    status: { $ne: 'DISMISSED' }
  });
  
  // Auto-flag if more than 5 violations
  if (violationCount >= 5) {
    await this.updateMany(
      {
        studentId: new mongoose.Types.ObjectId(studentId),
        assessmentId: new mongoose.Types.ObjectId(assessmentId),
        status: 'PENDING_REVIEW'
      },
      {
        $set: {
          autoFlagged: true,
          flagReason: `Exceeded violation threshold (${violationCount} violations)`,
          status: 'UNDER_REVIEW'
        }
      }
    );
    
    return {
      flagged: true,
      violationCount,
      message: `Assessment auto-flagged due to ${violationCount} violations`
    };
  }
  
  return { flagged: false, violationCount };
};

// Instance methods
malpracticeSchema.methods.escalate = function(reason) {
  this.status = 'ESCALATED';
  this.flagReason = reason;
  return this.save();
};

malpracticeSchema.methods.confirm = function(adminId, comments) {
  this.status = 'CONFIRMED';
  this.reviewedBy = adminId;
  this.reviewedAt = Date.now();
  this.reviewerComments = comments;
  return this.save();
};

malpracticeSchema.methods.dismiss = function(adminId, comments) {
  this.status = 'DISMISSED';
  this.reviewedBy = adminId;
  this.reviewedAt = Date.now();
  this.reviewerComments = comments;
  this.resolvedAt = Date.now();
  return this.save();
};

module.exports = mongoose.model('Malpractice', malpracticeSchema);