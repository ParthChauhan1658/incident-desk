const ApiError = require('../utils/ApiError');

module.exports = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const message = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join(', ');
    return next(new ApiError(400, 'VALIDATION_ERROR', message));
  }
  req.body = result.data;
  next();
};