const express = require('express');
const auth = require('../middleware/auth');
const ApiError = require('../utils/ApiError');
const { acknowledge, resolve } = require('../controllers/incidentController');

const router = express.Router();

router.use(auth);

// Reject ids that are not a 24-character hex string
router.param('id', (req, res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return next(new ApiError(400, 'VALIDATION_ERROR', 'Invalid incident id'));
  }
  next();
});

router.post('/:id/acknowledge', acknowledge);
router.post('/:id/resolve', resolve);

module.exports = router;