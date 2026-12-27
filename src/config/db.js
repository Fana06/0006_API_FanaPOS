const { Pool, types } = require('pg');
const env = require('./env');

// Parse PostgreSQL NUMERIC/DECIMAL (OID 1700) and INT8/COUNT (OID 20) as JS numbers
types.setTypeParser(types.builtins.NUMERIC, (val) => (val === null ? null : parseFloat(val)));
types.setTypeParser(types.builtins.INT8, (val) => (val === null ? null : parseInt(val, 10)));

const poolConfig = env.databaseUrl
  ? {
      connectionString: env.databaseUrl,
      ssl: env.dbSsl ? { rejectUnauthorized: false } : false,
      max: Number(process.env.DB_POOL_MAX) || 5,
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
