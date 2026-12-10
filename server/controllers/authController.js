const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { HTTP_STATUS } = require('../utils/constants');
const { generateToken } = require('../utils/jwt');
const { isValidEmail } = require('../utils/validators');

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

/**
 * Formats user fields safely for API responses (never includes password).
 */
function formatUserResponse(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * Normalizes email input by trimming whitespace and converting to lowercase.
 */
function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

/**
 * POST /api/auth/register
 * Registers a new student account, hashes password via User model hook, and returns a JWT.
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body || {};
  const errors = [];

  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = normalizeEmail(email);

  if (!trimmedName || trimmedName.length < 2 || trimmedName.length > 80) {
    errors.push({
      field: 'name',
      message: 'Name must be between 2 and 80 characters',
    });
  }

  if (!isValidEmail(normalizedEmail)) {
    errors.push({
      field: 'email',
      message: 'Please provide a valid email address',
    });
  }

  if (
    typeof password !== 'string' ||
    password.trim().length === 0 ||
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    errors.push({
      field: 'password',
      message: `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters`,
    });
  }

  if (errors.length > 0) {
    throw new AppError(
      errors.map((e) => e.message).join(', '),
      HTTP_STATUS.BAD_REQUEST,
      errors
    );
  }

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new AppError(
      'An account with this email already exists',
      HTTP_STATUS.CONFLICT
    );
  }

  const user = await User.create({
    name: trimmedName,
    email: normalizedEmail,
    password,
  });

  const token = generateToken(user._id);

  res.status(HTTP_STATUS.CREATED).json({
    success: true,
    message: 'Account registered successfully',
    token,
    user: formatUserResponse(user),
  });
});

/**
 * POST /api/auth/login
 * Authenticates an existing student by email and password and returns a JWT.
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = normalizeEmail(email);

  if (
    !isValidEmail(normalizedEmail) ||
    typeof password !== 'string' ||
    password.length === 0
  ) {
    throw new AppError(
      'Please provide a valid email and password',
      HTTP_STATUS.BAD_REQUEST
    );
  }

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  const isPasswordValid = user ? await user.comparePassword(password) : false;

  if (!user || !isPasswordValid) {
    throw new AppError('Invalid email or password', HTTP_STATUS.UNAUTHORIZED);
  }

  const token = generateToken(user._id);

  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: 'Logged in successfully',
    token,
    user: formatUserResponse(user),
  });
});

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's profile.
 */
const getMe = asyncHandler(async (req, res) => {
  res.status(HTTP_STATUS.OK).json({
    success: true,
    user: formatUserResponse(req.user),
  });
});

module.exports = {
  register,
  login,
  getMe,
};
