const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const validate = require('../middleware/validate');
const ApiError = require('../utils/ApiError');
const { ingest } = require('../controllers/ingestController');

const router = express.Router();

// Max 120 alerts per minute per IP, errors use our standard format
const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, 'RATE_LIMITED', 'Too many requests')),
});

const alertSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  source: z.string().trim().max(100).optional(),
  message: z.string().trim().max(2000).optional(),
});

// The limiter runs first, so spam is stopped before any validation or DB work
router.post('/:token', limiter, validate(alertSchema), ingest);

module.exports = router;