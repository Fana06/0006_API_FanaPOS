const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../../config/env');
const { pool } = require('../../config/db');
const {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} = require('../../utils/errors');

const DEFAULT_ROLE = 'Pemilik UMKM';

function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signAccessToken(user) {
  return jwt.sign(
    {
      id_user: user.id_user,
      email: user.email,
      role: user.role,
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    {
      id_user: user.id_user,
      jti: crypto.randomUUID(),
    },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
}

async function issueTokenPair(client, user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const decoded = jwt.decode(refreshToken);
  const expiresAt = new Date(decoded.exp * 1000);
  const tokenHash = hashRefreshToken(refreshToken);

  await client.query(
    `INSERT INTO refresh_tokens (id_user, token_hash, expires_at, revoked)
     VALUES ($1, $2, $3, FALSE)`,
    [user.id_user, tokenHash, expiresAt]
  );

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    token_type: 'Bearer',
    expires_in: env.jwtAccessExpiresIn,
  };
}

/**
 * Registers a new UMKM owner account with unique email validation (REQ-1).
 */
async function register({ nama_lengkap, nama_usaha, email, password }) {
  const existing = await pool.query('SELECT id_user FROM users WHERE email = $1', [email]);
  if (existing.rowCount > 0) {
    throw new ConflictError('Email sudah terdaftar. Gunakan email lain.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `INSERT INTO users (nama_lengkap, nama_usaha, email, password_hash, role)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id_user, nama_lengkap, nama_usaha, email, role, created_at`,
    [nama_lengkap, nama_usaha, email, passwordHash, DEFAULT_ROLE]
  );

  return result.rows[0];
}

/**
 * Authenticates credentials and issues JWT Access + Refresh Token pair (REQ-2).
 */
async function login({ email, password }) {
  const result = await pool.query(
    `SELECT id_user, nama_lengkap, nama_usaha, email, password_hash, role, created_at
     FROM users WHERE email = $1`,
    [email]
  );

  if (result.rowCount === 0) {
    throw new UnauthorizedError('Email atau password salah');
  }

  const userRow = result.rows[0];
  const isPasswordValid = await bcrypt.compare(password, userRow.password_hash);
  if (!isPasswordValid) {
    throw new UnauthorizedError('Email atau password salah');
  }

  const user = {
    id_user: userRow.id_user,
    nama_lengkap: userRow.nama_lengkap,
    nama_usaha: userRow.nama_usaha,
    email: userRow.email,
    role: userRow.role,
    created_at: userRow.created_at,
  };

  const tokens = await issueTokenPair(pool, user);

  return {
    user,
    ...tokens,
  };
}

/**
 * Validates and rotates a refresh token to issue a new access token (REQ-2).
 */
async function refresh(refreshToken) {
  let decoded;
  try {
    decoded = jwt.verify(refreshToken, env.jwtRefreshSecret);
  } catch (err) {
    throw new UnauthorizedError('Refresh token tidak valid atau telah kedaluwarsa');
  }

  const tokenHash = hashRefreshToken(refreshToken);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const tokenRes = await client.query(
      `SELECT rt.id_token, rt.id_user, rt.expires_at, rt.revoked,
              u.nama_lengkap, u.nama_usaha, u.email, u.role, u.created_at
       FROM refresh_tokens rt
       JOIN users u ON u.id_user = rt.id_user
       WHERE rt.token_hash = $1 AND rt.id_user = $2
       FOR UPDATE`,
      [tokenHash, decoded.id_user]
    );

    if (tokenRes.rowCount === 0) {
      throw new UnauthorizedError('Refresh token tidak ditemukan');
    }

    const record = tokenRes.rows[0];
    if (record.revoked || new Date(record.expires_at) <= new Date()) {
      throw new UnauthorizedError('Refresh token sudah dicabut atau kedaluwarsa');
    }

    await client.query('UPDATE refresh_tokens SET revoked = TRUE WHERE id_token = $1', [
      record.id_token,
    ]);

    const user = {
      id_user: record.id_user,
      nama_lengkap: record.nama_lengkap,
      nama_usaha: record.nama_usaha,
      email: record.email,
      role: record.role,
      created_at: record.created_at,
    };

    const tokens = await issueTokenPair(client, user);
    await client.query('COMMIT');

    return {
      user,
      ...tokens,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Revokes the provided refresh token on logout.
 */
async function logout(refreshToken) {
  const tokenHash = hashRefreshToken(refreshToken);
  await pool.query('UPDATE refresh_tokens SET revoked = TRUE WHERE token_hash = $1', [tokenHash]);
}

/**
 * Retrieves the currently authenticated user's profile.
 */
async function getProfile(userId) {
  const result = await pool.query(
    `SELECT id_user, nama_lengkap, nama_usaha, email, role, created_at
     FROM users WHERE id_user = $1`,
    [userId]
  );

  if (result.rowCount === 0) {
    throw new NotFoundError('Pengguna tidak ditemukan');
  }

  return result.rows[0];
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  getProfile,
};
