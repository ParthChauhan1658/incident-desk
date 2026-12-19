const Incident = require('../models/Incident');
const Alert = require('../models/Alert');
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

const notFound = () => new ApiError(404, 'NOT_FOUND', 'Incident not found');

// GET /api/incidents
exports.list = async (req, res) => {
  const { status, severity, service, page, limit } = res.locals.query;
  const filter = { user: req.userId };
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (service) filter.service = service;

  const incidents = await Incident.find(filter)
    .sort({ lastSeenAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  const total = await Incident.countDocuments(filter);
  res.json({ incidents, page, limit, total });
};

// GET /api/incidents/:id
exports.get = async (req, res) => {
  const incident = await Incident.findOne({ _id: req.params.id, user: req.userId }).populate(
    'service',
    'name environment'
  );
  if (!incident) throw notFound();
  res.json({ incident });
};

// GET /api/incidents/:id/alerts
exports.alerts = async (req, res) => {
  // Alerts have no user field, so check the incident's owner first
  const exists = await Incident.exists({ _id: req.params.id, user: req.userId });
  if (!exists) throw notFound();

  const alerts = await Alert.find({ incident: req.params.id }).sort({ receivedAt: -1 }).limit(50);
  res.json({ alerts });
};

// PUT /api/incidents/:id/postmortem
exports.updatePostmortem = async (req, res) => {
  // Dotted paths keep the fields that were not sent
  const changes = {};
  for (const [field, value] of Object.entries(req.body)) {
    changes[`postmortem.${field}`] = value;
  }

  const filter = { _id: req.params.id, user: req.userId, status: 'resolved' };
  const options = { returnDocument: 'after', runValidators: true };
  let incident = null;

  // The timeline entry is added only when the post-mortem was not already final
  if (req.body.status === 'final') {
    const name = await actorName(req.userId);
    incident = await Incident.findOneAndUpdate(
      { ...filter, 'postmortem.status': { $ne: 'final' } },
      {
        $set: changes,
        $push: {
          timeline: { type: 'postmortem_finalized', message: `Post-mortem finalized by ${name}`, by: name, at: new Date() },
        },
      },
      options
    );
  }
  if (!incident) {
    incident = await Incident.findOneAndUpdate(filter, { $set: changes }, options);
  }

  if (!incident) {
    const exists = await Incident.exists({ _id: req.params.id, user: req.userId });
    if (!exists) throw notFound();
    throw new ApiError(409, 'INVALID_TRANSITION', 'Post-mortem can only be edited after the incident is resolved');
  }
  res.json({ incident });
};