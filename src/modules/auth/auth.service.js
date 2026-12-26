const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../../config/env');
const authRepository = require('./auth.repository');
const {
  BadRequestError,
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
      owner_id: user.owner_id || null,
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

async function issueTokenPair(persistToken, user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const decoded = jwt.decode(refreshToken);
  const expiresAt = new Date(decoded.exp * 1000);
  const tokenHash = hashRefreshToken(refreshToken);

  await persistToken({
    id_user: user.id_user,
    token_hash: tokenHash,
    expires_at: expiresAt,
  });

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
async function register({ nama_lengkap, nama_usaha, email, password, role = DEFAULT_ROLE, owner_email }) {
  const existing = await authRepository.findIdByEmail(email);
  if (existing) {
    throw new ConflictError('Email sudah terdaftar. Gunakan email lain.');
  }

  let ownerId = null;
  if (role === 'Kasir') {
    if (!owner_email) {
      throw new BadRequestError('Email Pemilik UMKM (owner_email) wajib diisi untuk akun Kasir');
    }
    const owner = await authRepository.findOwnerIdByEmail(owner_email);
    if (!owner) {
      throw new NotFoundError('Email Pemilik UMKM untuk akun Kasir tidak ditemukan');
    }
    ownerId = owner.id_user;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  return authRepository.createUser({
    nama_lengkap,
    nama_usaha,
    email,
    password_hash: passwordHash,
    role,
    owner_id: ownerId,
  });
}

/**
 * Authenticates credentials and issues JWT Access + Refresh Token pair (REQ-2).
 */
async function login({ email, password }) {
  const userRow = await authRepository.findByEmail(email);
  if (!userRow) {
    throw new UnauthorizedError('Email atau password salah');
  }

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
    owner_id: userRow.owner_id || null,
    created_at: userRow.created_at,
  };

  const tokens = await issueTokenPair(
    (data) => authRepository.insertRefreshToken(data),
    user
  );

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

  return authRepository.withTransaction(async (tx) => {
    const record = await tx.findRefreshTokenForUpdate(tokenHash, decoded.id_user);
    if (!record) {
      throw new UnauthorizedError('Refresh token tidak ditemukan');
    }

    if (record.revoked || new Date(record.expires_at) <= new Date()) {
      throw new UnauthorizedError('Refresh token sudah dicabut atau kedaluwarsa');
    }

    await tx.revokeRefreshTokenById(record.id_token);

    const user = {
      id_user: record.id_user,
      nama_lengkap: record.nama_lengkap,
      nama_usaha: record.nama_usaha,
      email: record.email,
      role: record.role,
      owner_id: record.owner_id || null,
      created_at: record.created_at,
    };

    const tokens = await issueTokenPair(tx.insertRefreshToken, user);

    return {
      user,
      ...tokens,
    };
  });
}

/**
 * Revokes the provided refresh token on logout.
 */
async function logout(refreshToken) {
  const tokenHash = hashRefreshToken(refreshToken);
  await authRepository.revokeRefreshTokenByHash(tokenHash);
}

/**
 * Retrieves the currently authenticated user's profile.
 */
async function getProfile(userId) {
  const user = await authRepository.findProfileById(userId);
  if (!user) {
    throw new NotFoundError('Pengguna tidak ditemukan');
  }

  return user;
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  getProfile,
};
