const { pool } = require('../../config/db');

async function findIdByEmail(email) {
  const result = await pool.query('SELECT id_user FROM users WHERE email = $1', [email]);
  return result.rows[0] || null;
}

async function findByEmail(email) {
  const result = await pool.query(
    `SELECT id_user, nama_lengkap, nama_usaha, email, password_hash, role, owner_id, created_at
     FROM users WHERE email = $1`,
    [email]
  );
  return result.rows[0] || null;
}

async function findOwnerIdByEmail(email) {
  const result = await pool.query(
    `SELECT id_user FROM users WHERE email = $1 AND role = 'Pemilik UMKM'`,
    [email]
  );
  return result.rows[0] || null;
}

async function findProfileById(userId) {
  const result = await pool.query(
    `SELECT id_user, nama_lengkap, nama_usaha, email, role, owner_id, created_at
     FROM users WHERE id_user = $1`,
    [userId]
  );
  return result.rows[0] || null;
}

async function createUser({ nama_lengkap, nama_usaha, email, password_hash, role, owner_id = null }) {
  const result = await pool.query(
    `INSERT INTO users (nama_lengkap, nama_usaha, email, password_hash, role, owner_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id_user, nama_lengkap, nama_usaha, email, role, owner_id, created_at`,
    [nama_lengkap, nama_usaha, email, password_hash, role, owner_id]
  );
  return result.rows[0];
}

async function insertRefreshToken(
  { id_user, token_hash, expires_at },
  client = pool
) {
  await client.query(
    `INSERT INTO refresh_tokens (id_user, token_hash, expires_at, revoked)
     VALUES ($1, $2, $3, FALSE)`,
    [id_user, token_hash, expires_at]
  );
}

async function revokeRefreshTokenByHash(tokenHash) {
  await pool.query('UPDATE refresh_tokens SET revoked = TRUE WHERE token_hash = $1', [tokenHash]);
}

async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work({
      findRefreshTokenForUpdate: async (tokenHash, userId) => {
        const tokenRes = await client.query(
          `SELECT rt.id_token, rt.id_user, rt.expires_at, rt.revoked,
                  u.nama_lengkap, u.nama_usaha, u.email, u.role, u.owner_id, u.created_at
           FROM refresh_tokens rt
           JOIN users u ON u.id_user = rt.id_user
           WHERE rt.token_hash = $1 AND rt.id_user = $2
           FOR UPDATE`,
          [tokenHash, userId]
        );
        return tokenRes.rows[0] || null;
      },
      revokeRefreshTokenById: async (idToken) => {
        await client.query('UPDATE refresh_tokens SET revoked = TRUE WHERE id_token = $1', [
          idToken,
        ]);
      },
      insertRefreshToken: (data) => insertRefreshToken(data, client),
    });
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  findIdByEmail,
  findByEmail,
  findOwnerIdByEmail,
  findProfileById,
  createUser,
  insertRefreshToken,
  revokeRefreshTokenByHash,
  withTransaction,
};
