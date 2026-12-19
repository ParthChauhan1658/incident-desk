const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // Stored lowercase so the unique index ignores letter case
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Hashed password, never the plain one
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
