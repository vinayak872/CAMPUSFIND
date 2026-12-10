const mongoose = require('mongoose');

const MONGOOSE_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Returns the current MongoDB connection status as a readable string.
 */
function getDatabaseStatus() {
  if (!process.env.MONGODB_URI || !process.env.MONGODB_URI.trim()) {
    return 'not_configured';
  }
  return MONGOOSE_STATES[mongoose.connection.readyState] || 'unknown';
}

/**
 * Returns true when Mongoose has an active connection to MongoDB.
 */
function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

/**
 * Connects to MongoDB Atlas using MONGODB_URI from environment variables.
 * Returns a status object so callers can inspect connection results or blockers.
 */
async function connectDB() {
  const mongoUri = process.env.MONGODB_URI?.trim();

  if (!mongoUri) {
    console.warn(
      '[DB] MONGODB_URI is not set in server/.env. Skipping MongoDB connection.'
    );
    return {
      connected: false,
      status: 'not_configured',
      reason: 'MONGODB_URI is not set in environment variables',
    };
  }

  const conn = await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 5000,
  });

  console.log(`[DB] MongoDB connected: ${conn.connection.host}`);
  return {
    connected: true,
    status: 'connected',
    host: conn.connection.host,
    name: conn.connection.name,
  };
}

/**
 * Closes the active Mongoose connection cleanly.
 */
async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDB,
  disconnectDB,
  getDatabaseStatus,
  isDatabaseConnected,
};
