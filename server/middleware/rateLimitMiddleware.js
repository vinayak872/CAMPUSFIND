const AppError = require('../utils/AppError');
const { HTTP_STATUS } = require('../utils/constants');

/**
 * Creates a lightweight in-memory fixed-window rate limiter middleware.
 * Helps protect authentication endpoints from brute-force attempts.
 */
function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  maxRequests = 20,
  message = 'Too many authentication attempts. Please try again later.',
} = {}) {
  const requestStore = new Map();

  // Periodically prune expired windows without preventing Node from exiting
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of requestStore.entries()) {
      if (entry.resetAt <= now) {
        requestStore.delete(key);
      }
    }
  }, windowMs);
  cleanupTimer.unref();

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const clientKey = `${req.ip || req.socket?.remoteAddress || 'unknown'}:${req.baseUrl}${req.path}`;
    const current = requestStore.get(clientKey);

    if (!current || current.resetAt <= now) {
      requestStore.set(clientKey, { count: 1, resetAt: now + windowMs });
      res.set('X-RateLimit-Limit', String(maxRequests));
      res.set('X-RateLimit-Remaining', String(Math.max(0, maxRequests - 1)));
      return next();
    }

    current.count += 1;
    const remaining = Math.max(0, maxRequests - current.count);
    res.set('X-RateLimit-Limit', String(maxRequests));
    res.set('X-RateLimit-Remaining', String(remaining));

    if (current.count > maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((current.resetAt - now) / 1000)
      );
      res.set('Retry-After', String(retryAfterSeconds));
      return next(new AppError(message, HTTP_STATUS.TOO_MANY_REQUESTS));
    }

    return next();
  };
}

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 25,
  message: 'Too many authentication requests. Please wait a few minutes and try again.',
});

module.exports = {
  createRateLimiter,
  authRateLimiter,
};
