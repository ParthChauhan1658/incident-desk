const mongoose = require('mongoose');

// One entry in the incident's history
const timelineSchema = new mongoose.Schema({
  // Kind of event. Written as { type: String } so Mongoose treats "type" as a field
  type: { type: String },
  message: { type: String },
  // Who caused the event
  by: { type: String },
  // When the event happened
  at: { type: Date, default: Date.now },
});

const incidentSchema = new mongoose.Schema(
  {
    // Owner of this incident
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Service the incident is about
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    title: { type: String, required: true },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], required: true },
    status: { type: String, enum: ['triggered', 'acknowledged', 'resolved'], default: 'triggered' },
    // Key shared by alerts about the same problem
    fingerprint: { type: String, required: true },
    // Number of alerts grouped into this incident
    alertCount: { type: Number, default: 1 },
    // Time of the first grouped alert
    firstSeenAt: { type: Date, default: Date.now },
    // Time of the latest grouped alert
    lastSeenAt: { type: Date, default: Date.now },
    acknowledgedAt: { type: Date },
    acknowledgedBy: { type: String },
    resolvedAt: { type: Date },
    timeline: [timelineSchema],
    // Write-up filled in after the incident
    postmortem: {
      summary: { type: String, default: '' },
      impact: { type: String, default: '' },
      rootCause: { type: String, default: '' },
      // Follow-up work to prevent a repeat
      actionItems: [{ type: String }],
      // "final" once the write-up is finished
      status: { type: String, enum: ['draft', 'final'], default: 'draft' },
    },
  },
  { timestamps: true }
);

// Only one open incident per service and fingerprint. Resolved ones are not indexed.
incidentSchema.index(
  { service: 1, fingerprint: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['triggered', 'acknowledged'] } } }
);

module.exports = mongoose.model('Incident', incidentSchema);
