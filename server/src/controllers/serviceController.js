const crypto = require('crypto');
const Service = require('../models/Service');
const Incident = require('../models/Incident');
const Alert = require('../models/Alert');
const ApiError = require('../utils/ApiError');

const notFound = () => new ApiError(404, 'NOT_FOUND', 'Service not found');

// Another user's service gives the same 404 as a missing one
async function findOwnService(req) {
  const service = await Service.findOne({ _id: req.params.id, user: req.userId });
  if (!service) {
    throw notFound();
  }
  return service;
}

async function updateOwnService(req, changes) {
  const service = await Service.findOneAndUpdate(
    { _id: req.params.id, user: req.userId },
    { $set: changes },
    { returnDocument: 'after', runValidators: true }
  );
  if (!service) {
    throw notFound();
  }
  return service;
}

// GET /api/services
exports.list = async (req, res) => {
  const services = await Service.find({ user: req.userId }).sort({ createdAt: -1 });
  res.json({ services });
};

// POST /api/services
exports.create = async (req, res) => {
  const service = await Service.create({ ...req.body, user: req.userId });
  res.status(201).json({ service });
};

// GET /api/services/:id
exports.get = async (req, res) => {
  const service = await findOwnService(req);
  res.json({ service });
};

// PUT /api/services/:id
exports.update = async (req, res) => {
  const service = await updateOwnService(req, req.body);
  res.json({ service });
};

// DELETE /api/services/:id
exports.remove = async (req, res) => {
  const service = await findOwnService(req);

  // The service goes last, so a failed delete can be retried
  await Alert.deleteMany({ service: service._id });
  await Incident.deleteMany({ service: service._id, user: req.userId });
  await Service.deleteOne({ _id: service._id, user: req.userId });

  res.status(204).end();
};

// POST /api/services/:id/rotate-token
exports.rotateToken = async (req, res) => {
  const ingestToken = crypto.randomBytes(32).toString('hex');
  await updateOwnService(req, { ingestToken });
  res.json({ ingestToken });
};
