const crypto = require('crypto');
const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    // Owner of this service
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    environment: { type: String, enum: ['prod', 'staging', 'dev'], default: 'prod' },
    // Display name of the person or team responsible
    ownerName: { type: String },
    // Secret that identifies the service when it sends alerts
    ingestToken: {
      type: String,
      required: true,
      unique: true,
      index: true,
      // A function, so every new document gets its own token
      default: () => crypto.randomBytes(32).toString('hex'),
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Service', serviceSchema);
