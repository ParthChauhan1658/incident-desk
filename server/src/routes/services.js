const express = require('express');
const { z } = require('zod');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');
const ApiError = require('../utils/ApiError');
const { list, create, get, update, remove, rotateToken } = require('../controllers/serviceController');

const router = express.Router();

// Unknown keys (ingestToken, user) are dropped by zod
const createSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  environment: z.enum(['prod', 'staging', 'dev']).optional(),
  ownerName: z.string().trim().optional(),
});

// An update changes only the fields that are sent
const updateSchema = createSchema.partial();

router.use(auth);

router.param('id', (req, res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return next(new ApiError(400, 'VALIDATION_ERROR', 'Invalid service id'));
  }
  next();
});

router.get('/', list);
router.post('/', validate(createSchema), create);
router.get('/:id', get);
router.put('/:id', validate(updateSchema), update);
router.delete('/:id', remove);
router.post('/:id/rotate-token', rotateToken);

module.exports = router;
