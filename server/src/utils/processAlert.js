const Incident = require('../models/Incident');
const Alert = require('../models/Alert');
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
  // Raise the severity if the new alert is worse
  if (incident && SEVERITY_RANK[data.severity] > SEVERITY_RANK[incident.severity]) {
    incident.severity = data.severity;
    await incident.save();
  }
  return incident;
}

// Add the alert to an open incident, or open a new incident
async function processAlert(service, data) {
  const fingerprint = makeFingerprint(service._id, data.source, data.title);
  const now = new Date();

  let incident = await bumpOpenIncident(service, fingerprint, data, now);
  let isNew = false;

  if (!incident) {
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
    } catch (err) {
      // Another request opened the same incident at the same moment
      if (err.code !== 11000) throw err;
      incident = await bumpOpenIncident(service, fingerprint, data, now);
    }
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