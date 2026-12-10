const dotenv = require('dotenv');
const { connectDB, disconnectDB } = require('../config/db');

dotenv.config();

async function verifyConnection() {
  try {
    const result = await connectDB();
    if (!result.connected) {
      console.error(`[DB Check] Blocked: ${result.reason}`);
      process.exitCode = 1;
      return;
    }

    console.log(
      `[DB Check] Connected successfully to "${result.name}" on host "${result.host}".`
    );
  } catch (error) {
    console.error(`[DB Check] Connection error: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

verifyConnection();
