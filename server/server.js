const dotenv = require('dotenv');
const express = require('express');
const cors = require('cors');
const { connectDB } = require('./config/db');
const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const itemRoutes = require('./routes/itemRoutes');
const claimRoutes = require('./routes/claimRoutes');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const AppError = require('./utils/AppError');
const { HTTP_STATUS } = require('./utils/constants');

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// Allow requests from the React dev server (and CLI/test tools without an Origin header)
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || origin === CLIENT_URL) {
        return callback(null, true);
      }
      return callback(
        new AppError(
          `Origin ${origin} is not allowed by CORS`,
          HTTP_STATUS.FORBIDDEN
        )
      );
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req, res) => {
  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: 'Welcome to the CampusFind API',
    healthCheck: '/api/health',
  });
});

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);

app.use(notFound);
app.use(errorHandler);

async function startServer() {
  try {
    await connectDB();
  } catch (error) {
    console.error(`[DB] MongoDB connection failed: ${error.message}`);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`[Server] CampusFind API running on http://localhost:${PORT}`);
  });

  process.on('unhandledRejection', (err) => {
    console.error(`[Server] Unhandled rejection: ${err.message}`);
    server.close(() => process.exit(1));
  });

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
