const AppError = require('../utils/AppError');
const { HTTP_STATUS } = require('../utils/constants');

/**
 * Handles requests to undefined API routes.
 */
function notFound(req, _res, next) {
  next(
    new AppError(
      `Route not found: ${req.method} ${req.originalUrl}`,
      HTTP_STATUS.NOT_FOUND
    )
  );
}

/**
 * Centralized Express error handler.
 * Normalizes Mongoose, JSON parsing, JWT, and operational errors into clean JSON.
 */
function errorHandler(err, _req, res, _next) {
  let statusCode =
    err.statusCode ||
    (res.statusCode && res.statusCode !== 200
      ? res.statusCode
      : HTTP_STATUS.INTERNAL_SERVER_ERROR);
  let message = err.message || 'Internal server error';
  let details = err.details || undefined;

  // Invalid MongoDB ObjectId passed to a Mongoose query
  if (err.name === 'CastError') {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    message = `Invalid ${err.path || 'identifier'}: ${err.value}`;
  }
  // Schema validation failures (required fields, enums, lengths, custom validators)
  else if (err.name === 'ValidationError') {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    const fieldErrors = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    message =
      fieldErrors.map((item) => item.message).join(', ') || 'Validation failed';
    details = fieldErrors;
  }
  // Unique index conflicts (e.g., duplicate email or duplicate claim)
  else if (err.code === 11000) {
    statusCode = HTTP_STATUS.CONFLICT;
    const duplicateFields = Object.keys(err.keyValue || {});
    const fieldLabel =
      duplicateFields.length > 0 ? duplicateFields.join(', ') : 'record';
    message = `Duplicate value for ${fieldLabel}`;
  }
  // Malformed JSON request payload
  else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    message = 'Malformed JSON in request body';
  }
  // JWT verification failures
  else if (
    err.name === 'JsonWebTokenError' ||
    err.name === 'TokenExpiredError'
  ) {
    statusCode = HTTP_STATUS.UNAUTHORIZED;
    message =
      err.name === 'TokenExpiredError'
        ? 'Authentication token has expired'
        : 'Invalid authentication token';
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details && { details }),
    ...(process.env.NODE_ENV === 'development' &&
      statusCode >= HTTP_STATUS.INTERNAL_SERVER_ERROR && { stack: err.stack }),
  });
}

module.exports = { notFound, errorHandler };
