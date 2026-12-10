const jwt = require('jsonwebtoken');
const AppError = require('./AppError');
const { HTTP_STATUS } = require('./constants');

/**
 * Reads JWT_SECRET from environment variables without falling back to hardcoded secrets.
 */
function getJwtSecret() {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new AppError(
      'Authentication service is not configured on the server',
      HTTP_STATUS.INTERNAL_SERVER_ERROR
    );
  }
  return secret;
}

/**
 * Generates a signed JWT containing the user's ID and configured expiration.
 */
function generateToken(userId) {
  return jwt.sign({ userId: String(userId) }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

/**
 * Verifies a JWT signature and expiration, returning the decoded payload.
 */
function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

module.exports = {
  generateToken,
  verifyToken,
};
