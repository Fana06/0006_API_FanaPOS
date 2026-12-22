const app = require('./app');
const env = require('./config/env');
const { pool } = require('./config/db');

const server = app.listen(env.port, () => {
  console.log(`[FanaPOS API] Server running on port ${env.port} (${env.nodeEnv})`);
});

/**
 * Gracefully closes HTTP server and PostgreSQL pool on process termination.
 */
async function shutdown(signal) {
  console.log(`[FanaPOS API] Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    if (pool) {
      await pool.end();
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
