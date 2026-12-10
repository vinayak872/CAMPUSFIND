const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { HTTP_STATUS } = require('../utils/constants');
const { verifyToken } = require('../utils/jwt');
const { isValidObjectId } = require('../utils/validators');

/**
 * Protects private routes by verifying the Bearer JWT in the Authorization header
 * and attaching the authenticated user document (without password) to req.user.
 */
const protect = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(
      'Authentication required. Please provide a valid Bearer token.',
      HTTP_STATUS.UNAUTHORIZED
    );
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError(
      'Authentication required. Token is missing.',
      HTTP_STATUS.UNAUTHORIZED
    );
  }

  const decoded = verifyToken(token);

  if (!decoded?.userId || !isValidObjectId(decoded.userId)) {
    throw new AppError(
      'Invalid authentication token',
      HTTP_STATUS.UNAUTHORIZED
    );
  }

  const user = await User.findById(decoded.userId);
  if (!user) {
    throw new AppError(
      'User associated with this token no longer exists',
      HTTP_STATUS.UNAUTHORIZED
    );
  }

  req.user = user;
  next();
});

module.exports = { protect };
