const { Pool } = require('pg');
const env = require('./env');

const poolConfig = env.databaseUrl
  ? {
      connectionString: env.databaseUrl,
      ssl:
        env.dbSsl || env.nodeEnv === 'production'
          ? { rejectUnauthorized: false }
          : false,
    }
  : null;

const pool = poolConfig ? new Pool(poolConfig) : null;

if (pool) {
  pool.on('error', (err) => {
    console.error('[DB] Unexpected PostgreSQL pool error:', err.message);
  });
}

/**
 * Verifies PostgreSQL Cloud connectivity using a lightweight query.
 * @returns {Promise<{ connected: boolean, message: string }>}
 */
async function checkDatabaseConnection() {
  if (!pool) {
    return {
      connected: false,
      message: 'DATABASE_URL is not configured',
    };
  }

  try {
    await pool.query('SELECT 1');
    return {
      connected: true,
      message: 'PostgreSQL connected',
    };
  } catch (err) {
    return {
      connected: false,
      message: err.message,
    };
  }
}

module.exports = {
  pool,
  checkDatabaseConnection,
};
