const { getDatabaseStatus, isDatabaseConnected } = require('../config/db');
const { HTTP_STATUS } = require('../utils/constants');

/**
 * GET /api/health
 * Reports API availability and MongoDB connection state.
 */
function getHealth(_req, res) {
  res.status(HTTP_STATUS.OK).json({
    success: true,
    service: 'CampusFind API',
    status: 'ok',
    database: getDatabaseStatus(),
    databaseConnected: isDatabaseConnected(),
    uptimeSeconds: Math.floor(process.uptime()),
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
}

module.exports = { getHealth };
