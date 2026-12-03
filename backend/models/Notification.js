// models/Notification.js - Notification system
const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  message: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['assessment', 'drive', 'result', 'system', 'alert', 'reminder', 'deadline'],
    required: true
  },
  category: {
    type: String,
    enum: ['info', 'warning', 'success', 'error', 'urgent'],
    default: 'info'
  },
  data: {
    assessmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task'
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company'
    },
    roundId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Round'
    },
    resultId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AssessmentResult'
    },
    url: {
      type: String,
      trim: true
    },
    customData: {
      type: mongoose.Schema.Types.Mixed
    }
  },
  isRead: {
    type: Boolean,
    default: false
  },
  readAt: {
    type: Date
  },
  actionRequired: {
    type: Boolean,
    default: false
  },
  actionTaken: {
    type: Boolean,
    default: false
  },
  actionTakenAt: {
    type: Date
  },
  priority: {
    type: Number,
    enum: [1, 2, 3, 4, 5], // 1 = lowest, 5 = highest
    default: 3
  },
  expiresAt: {
    type: Date
  },
  deliveryMethod: {
    type: [String],
    enum: ['in_app', 'email', 'sms', 'push'],
    default: ['in_app']
  },
  sentViaEmail: {
    type: Boolean,
    default: false
  },
  sentViaSMS: {
    type: Boolean,
    default: false
  },
  sentViaPush: {
    type: Boolean,
    default: false
  }
}, { timestamps: true });

// Index for efficient querying
notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ type: 1, category: 1 });
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // Auto-expire based on expiresAt
notificationSchema.index({ createdAt: 1 });

module.exports = mongoose.model('Notification', notificationSchema);