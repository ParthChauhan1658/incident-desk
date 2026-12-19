const express = require('express');
const { z } = require('zod');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');
const ApiError = require('../utils/ApiError');
const { list, get, alerts, updatePostmortem, acknowledge, resolve } = require('../controllers/incidentController');

const router = express.Router();

const listSchema = z.object({
  status: z.enum(['triggered', 'acknowledged', 'resolved']).optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  service: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid service id').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// All fields are optional; unknown keys are dropped by zod
const postmortemSchema = z.object({
  summary: z.string().optional(),
  impact: z.string().optional(),
  rootCause: z.string().optional(),
  actionItems: z.array(z.string().trim().min(1)).optional(),
  status: z.enum(['draft', 'final']).optional(),
});

// req.query is read-only in Express 5, so the parsed values go in res.locals
function validateQuery(req, res, next) {
  const result = listSchema.safeParse(req.query);
  if (!result.success) {
    const message = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join(', ');
    return next(new ApiError(400, 'VALIDATION_ERROR', message));
  }
  res.locals.query = result.data;
  next();
}

router.use(auth);

// Reject ids that are not a 24-character hex string
router.param('id', (req, res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return next(new ApiError(400, 'VALIDATION_ERROR', 'Invalid incident id'));
  }
  next();
});

router.get('/', validateQuery, list);
router.get('/:id', get);
router.get('/:id/alerts', alerts);
router.put('/:id/postmortem', validate(postmortemSchema), updatePostmortem);
router.post('/:id/acknowledge', acknowledge);
router.post('/:id/resolve', resolve);

module.exports = router;