const Service = require('../models/Service');
const ApiError = require('../utils/ApiError');
const processAlert = require('../utils/processAlert');

// POST /api/ingest/:token
exports.ingest = async (req, res) => {
  const service = await Service.findOne({ ingestToken: req.params.token });
  if (!service) {
    throw new ApiError(401, 'INVALID_TOKEN', 'Invalid ingest token');
  }

  const { incident, isNew } = await processAlert(service, req.body);

  // 201 = new incident opened, 200 = alert grouped into an existing one
  res.status(isNew ? 201 : 200).json({
    incidentId: incident._id,
    created: isNew,
    alertCount: incident.alertCount,
  });
};