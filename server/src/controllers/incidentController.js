const Incident = require('../models/Incident');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

// Name shown in the timeline
async function actorName(userId) {
  const user = await User.findById(userId).select('name');
  return user ? user.name : 'unknown';
}

// Move an incident to a new status only if it is in one of the allowed states.
// The status is part of the filter, so two requests cannot both win.
async function transition(req, fromStatuses, changes, timelineEntry) {
  const incident = await Incident.findOneAndUpdate(
    { _id: req.params.id, user: req.userId, status: { $in: fromStatuses } },
    { $set: changes, $push: { timeline: timelineEntry } },
    { returnDocument: 'after' }
  );
  if (incident) return incident;

  // Nothing matched: either not the user's incident, or it is in the wrong state
  const exists = await Incident.exists({ _id: req.params.id, user: req.userId });
  if (!exists) {
    throw new ApiError(404, 'NOT_FOUND', 'Incident not found');
  }
  throw new ApiError(409, 'INVALID_TRANSITION', 'Incident cannot move to this status from its current status');
}

// Draft post-mortem, filled in from what we already know
function draftPostmortem(incident) {
  const minutes = Math.round((incident.resolvedAt - incident.firstSeenAt) / 60000);
  return {
    summary: `${incident.title} was detected at ${incident.firstSeenAt.toISOString()} and resolved after ${minutes} minute(s). ${incident.alertCount} alert(s) were grouped into this incident.`,
    impact: `Severity: ${incident.severity}.`,
    rootCause: '',
    actionItems: [],
    status: 'draft',
  };
}

// POST /api/incidents/:id/acknowledge
exports.acknowledge = async (req, res) => {
  const now = new Date();
  const name = await actorName(req.userId);
  const incident = await transition(
    req,
    ['triggered'],
    { status: 'acknowledged', acknowledgedAt: now, acknowledgedBy: req.userId },
    { type: 'acknowledged', message: `Acknowledged by ${name}`, by: name, at: now }
  );
  res.json({ incident });
};

// POST /api/incidents/:id/resolve
exports.resolve = async (req, res) => {
  const now = new Date();
  const name = await actorName(req.userId);
  const incident = await transition(
    req,
    ['triggered', 'acknowledged'],
    { status: 'resolved', resolvedAt: now },
    { type: 'resolved', message: `Resolved by ${name}`, by: name, at: now }
  );
  incident.postmortem = draftPostmortem(incident);
  await incident.save();
  res.json({ incident });
};