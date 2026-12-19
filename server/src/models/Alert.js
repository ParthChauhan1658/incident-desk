const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  // Incident this alert was grouped into
  incident: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', required: true, index: true },
  // Service that sent the alert
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
  title: { type: String, required: true },
  severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
  // Tool or system the alert came from
  source: { type: String },
  message: { type: String },
  // Key shared by alerts about the same problem
  fingerprint: { type: String, required: true },
  // When the alert arrived
  receivedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Alert', alertSchema);
