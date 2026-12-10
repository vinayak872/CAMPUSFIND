const express = require('express');
const { register, login, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const requireDatabase = require('../middleware/dbCheckMiddleware');
const { authRateLimiter } = require('../middleware/rateLimitMiddleware');

const router = express.Router();

router.post('/register', authRateLimiter, requireDatabase, register);
router.post('/login', authRateLimiter, requireDatabase, login);
router.get('/me', authRateLimiter, requireDatabase, protect, getMe);

module.exports = router;
