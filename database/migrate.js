const fs = require('fs');
const path = require('path');
const { pool } = require('../src/config/db');

/**
 * Executes database/schema.sql against the configured PostgreSQL database.
 */
async function runMigration() {
  if (!pool) {
    console.error('[DB Migrate] DATABASE_URL is not configured in .env');
    process.exit(1);
  }

  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  try {
    await pool.query(sql);
    console.log('[DB Migrate] Schema 7 tabel FanaPOS berhasil dijalankan.');
  } catch (err) {
    console.error('[DB Migrate] Gagal menjalankan migrasi:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

runMigration();
