const mongoose = require('mongoose');
const Incident = require('../models/Incident');

// 1 when the condition holds, so $sum counts the matches
const countIf = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });

const isOpen = { $in: ['$status', ['triggered', 'acknowledged']] };
const openWithSeverity = (severity) => countIf({ $and: [isOpen, { $eq: ['$severity', severity] }] });

const round1 = (value) => Math.round(value * 10) / 10;
const toMinutes = (ms) => (ms == null ? null : round1(ms / 60000));

// GET /api/dashboard/summary
exports.summary = async (req, res) => {
  const [stats] = await Incident.aggregate([
    // Aggregation does not cast ids, so convert the string here
    { $match: { user: new mongoose.Types.ObjectId(req.userId) } },
    {
      $group: {
        _id: null,
        totalIncidents: { $sum: 1 },
        totalAlerts: { $sum: '$alertCount' },
        openIncidents: countIf(isOpen),
        low: openWithSeverity('low'),
        medium: openWithSeverity('medium'),
        high: openWithSeverity('high'),
        critical: openWithSeverity('critical'),
        // $avg skips incidents where the timestamp is missing
        mttaMs: { $avg: { $subtract: ['$acknowledgedAt', '$firstSeenAt'] } },
        mttrMs: { $avg: { $subtract: ['$resolvedAt', '$firstSeenAt'] } },
      },
    },
  ]);

  // No incidents means no group at all
  const {
    totalIncidents = 0,
    totalAlerts = 0,
    openIncidents = 0,
    low = 0,
    medium = 0,
    high = 0,
    critical = 0,
    mttaMs,
    mttrMs,
  } = stats || {};

  res.json({
    openIncidents,
    bySeverity: { low, medium, high, critical },
    totalIncidents,
    totalAlerts,
    avgMttaMinutes: toMinutes(mttaMs),
    avgMttrMinutes: toMinutes(mttrMs),
    noiseReductionPercent: totalAlerts === 0 ? 0 : round1((1 - totalIncidents / totalAlerts) * 100),
  });
};
