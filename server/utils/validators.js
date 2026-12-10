const mongoose = require('mongoose');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Checks whether a value is a valid 24-character MongoDB ObjectId.
 */
function isValidObjectId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

/**
 * Checks whether a string looks like a valid email address.
 */
function isValidEmail(value) {
  return typeof value === 'string' && EMAIL_REGEX.test(value.trim());
}

/**
 * Checks whether a non-empty string is a valid http:// or https:// URL.
 * Empty/undefined values are considered valid for optional URL fields.
 */
function isValidOptionalHttpUrl(value) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return true;
  }

  try {
    const parsed = new URL(String(value).trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Escapes special RegExp characters in user-supplied search strings.
 */
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parses a date input and checks that it represents a valid calendar date
 * not unreasonably in the future (allows a 24-hour timezone buffer).
 */
function parseValidItemDate(value) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return null;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  const maxAllowed = Date.now() + 24 * 60 * 60 * 1000;
  if (parsed.getTime() > maxAllowed) {
    return null;
  }
  return parsed;
}

/**
 * Strictly parses a positive integer query parameter (rejects decimals/suffixes like "1abc").
 */
function parseStrictPositiveInt(value, defaultValue) {
  if (value === undefined) {
    return defaultValue;
  }
  const str = String(value).trim();
  if (!/^\d+$/.test(str)) {
    return NaN;
  }
  return Number(str);
}

module.exports = {
  EMAIL_REGEX,
  isValidObjectId,
  isValidEmail,
  isValidOptionalHttpUrl,
  escapeRegex,
  parseValidItemDate,
  parseStrictPositiveInt,
};
