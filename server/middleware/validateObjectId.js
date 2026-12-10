const AppError = require('../utils/AppError');
const { HTTP_STATUS } = require('../utils/constants');
const { isValidObjectId } = require('../utils/validators');

/**
 * Middleware factory that validates a route parameter is a valid MongoDB ObjectId.
 * Rejects malformed IDs early with 400 Bad Request.
 */
function validateObjectId(paramName = 'id') {
  return function checkObjectId(req, _res, next) {
    const value = req.params?.[paramName];

    if (!isValidObjectId(value)) {
      return next(
        new AppError(
          `Invalid ${paramName}: "${value}" is not a valid MongoDB ID`,
          HTTP_STATUS.BAD_REQUEST
        )
      );
    }

    return next();
  };
}

module.exports = validateObjectId;
