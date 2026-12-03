// models/MonitoringEvent.js - Enhanced Mongoose schema for monitoring events
const mongoose = require('mongoose');

const monitoringEventSchema = new mongoose.Schema({
  assessment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  eventType: { type: String, enum: [
    'faceMissing', 'faceRestored', 'cameraLost', 'cameraRestored', 
    'phoneDetected', 'tabSwitch', 'tabSwitchExtended', 'tabReturn',
    'windowBlur', 'windowFocus', 'attemptExit', 'warning'
  ], required: true },
  timestamp: { type: Date, default: Date.now },
  duration: { type: Number },          // seconds of interruption
  details: { type: String },
  severity: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  resolved: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('MonitoringEvent', monitoringEventSchema);
