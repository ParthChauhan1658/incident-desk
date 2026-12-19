const jwt = require('jsonwebtoken');
const ApiError = require('../utils/ApiError');


module.exports = (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Missing or malformed token'));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.id; 
    next();
  } catch (err) {
    next(new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired token'));
  }
};