const Incident = require('../models/Incident');
const Alert = require('../models/Alert');
const ApiError = require('./ApiError');
const makeFingerprint = require('./fingerprint');

const SEVERITY_RANK = { low: 1, medium: 2, high: 3, critical: 4 };
const OPEN = ['triggered', 'acknowledged'];

// If an open incident with this fingerprint exists, count the alert on it
async function bumpOpenIncident(service, fingerprint, data, now) {
  const incident = await Incident.findOneAndUpdate(
    { service: service._id, fingerprint, status: { $in: OPEN } },
    { $inc: { alertCount: 1 }, $set: { lastSeenAt: now } },
    { returnDocument: 'after' }
  );
  // Raise the severity only if the stored one is lower. This is one atomic update,
  // so two alerts at the same time cannot overwrite a higher severity.
  if (incident) {
    const lower = Object.keys(SEVERITY_RANK).filter((s) => SEVERITY_RANK[s] < SEVERITY_RANK[data.severity]);
    if (lower.length > 0) {
      await Incident.updateOne(
        { _id: incident._id, severity: { $in: lower } },
        { $set: { severity: data.severity } }
      );
    }
  }
  return incident;
}

// Add the alert to an open incident, or open a new incident
async function processAlert(service, data) {
  const fingerprint = makeFingerprint(service._id, data.source, data.title);
  const now = new Date();

  let incident = null;
  let isNew = false;

  // Up to 3 attempts: between our steps another request can open or resolve the incident
  for (let attempt = 0; attempt < 3; attempt += 1) {
    incident = await bumpOpenIncident(service, fingerprint, data, now);
    if (incident) break;

    try {
      incident = await Incident.create({
        user: service.user,
        service: service._id,
        title: data.title,
        severity: data.severity,
        fingerprint,
        firstSeenAt: now,
        lastSeenAt: now,
        timeline: [{ type: 'triggered', message: 'Incident opened by first alert', by: 'system', at: now }],
      });
      isNew = true;
      break;
    } catch (err) {
      // 11000 means another request opened the same incident first, so try again
      if (err.code !== 11000) throw err;
    }
  }

  if (!incident) {
    throw new ApiError(503, 'TEMPORARILY_UNAVAILABLE', 'Could not record the alert, please retry');
  }

  // The raw alert is always stored
  const alert = await Alert.create({
    incident: incident._id,
    service: service._id,
    title: data.title,
    severity: data.severity,
    source: data.source,
    message: data.message,
    fingerprint,
    receivedAt: now,
  });

  return { incident, alert, isNew };
}

module.exports = processAlert;