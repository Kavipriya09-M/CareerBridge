const mongoose = require('mongoose');

const faceVerificationSchema = new mongoose.Schema({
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
  assessmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Assessment',
    required: true
  },
  
  // Initial face capture
  initialFaceImage: {
    type: String, // Base64 encoded image or path to stored image
    required: true
  },
  initialFaceDescriptors: {
    type: [Number], // Array of face descriptor values for comparison
    required: true
  },
  initialCaptureTime: {
    type: Date,
    default: Date.now
  },
  
  // Current face verification
  currentFaceDescriptors: {
    type: [Number],
    default: []
  },
  lastVerificationTime: {
    type: Date,
    default: Date.now
  },
  
  // Verification metrics
  verificationScore: {
    type: Number, // Similarity score (0-1)
    default: 0
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  verificationCount: {
    type: Number,
    default: 0
  },
  
  // Face detection metrics
  faceDetected: {
    type: Boolean,
    default: false
  },
  faceCount: {
    type: Number,
    default: 0
  },
  lastFaceCount: {
    type: Number,
    default: 0
  },
  
  // Status
  status: {
    type: String,
    enum: ['Active', 'Completed', 'Flagged', 'Suspended'],
    default: 'Active'
  },
  
  // Timestamps
  startedAt: {
    type: Date,
    default: Date.now
  },
  completedAt: {
    type: Date
  }
}, { timestamps: true });

// Index for faster queries
faceVerificationSchema.index({ studentId: 1, assessmentId: 1 });
faceVerificationSchema.index({ registerNumber: 1, status: 1 });

// Methods
faceVerificationSchema.methods.updateVerification = function(descriptors, faceCount) {
  this.currentFaceDescriptors = descriptors;
  this.lastVerificationTime = Date.now();
  this.faceDetected = descriptors.length > 0;
  this.faceCount = faceCount;
  this.verificationCount += 1;
  
  // Calculate similarity score if we have initial descriptors
  if (this.initialFaceDescriptors.length > 0 && descriptors.length > 0) {
    // Simple Euclidean distance for demo (in real app, use proper face recognition library)
    const distance = this.calculateDistance(this.initialFaceDescriptors, descriptors);
    this.verificationScore = 1 - Math.min(distance, 1); // Convert to similarity score
    this.isVerified = this.verificationScore > 0.6; // Threshold for verification
  }
  
  return this.save();
};

faceVerificationSchema.methods.calculateDistance = function(descriptors1, descriptors2) {
  // Simple Euclidean distance for demo
  // In real app, use proper face recognition algorithm
  if (descriptors1.length !== descriptors2.length) return 1;
  
  let sum = 0;
  for (let i = 0; i < descriptors1.length; i++) {
    sum += Math.pow(descriptors1[i] - descriptors2[i], 2);
  }
  return Math.sqrt(sum) / descriptors1.length;
};

faceVerificationSchema.methods.flagForReview = function(reason) {
  this.status = 'Flagged';
  this.completedAt = Date.now();
  return this.save();
};

module.exports = mongoose.model('FaceVerification', faceVerificationSchema);