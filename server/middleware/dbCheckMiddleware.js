const AppError = require('../utils/AppError');
const { HTTP_STATUS } = require('../utils/constants');
const db = require('../config/db');

/**
 * Ensures MongoDB is connected before executing database-backed route handlers.
 */
function requireDatabase(_req, _res, next) {
  if (!db.isDatabaseConnected()) {
    return next(
      new AppError(
        'Database connection is unavailable. Configure MONGODB_URI in server/.env.',
        HTTP_STATUS.SERVICE_UNAVAILABLE
      )
    );
  }
  return next();
}

module.exports = requireDatabase;
