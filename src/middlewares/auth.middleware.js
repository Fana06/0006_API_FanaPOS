const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { UnauthorizedError, ForbiddenError } = require('../utils/errors');

/**
 * Verifies JWT Access Token from Authorization: Bearer <token> header (REQ-2, Bab 5.3).
 */
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Token autentikasi tidak ditemukan'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new UnauthorizedError('Token autentikasi kosong'));
  }

  try {
    const decoded = jwt.verify(token, env.jwtAccessSecret);
    req.user = {
      id_user: decoded.id_user,
      email: decoded.email,
      role: decoded.role,
      owner_id: decoded.owner_id || null,
      tenant_id: decoded.owner_id || decoded.id_user,
    };
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new UnauthorizedError('Access token telah kedaluwarsa'));
    }
    return next(new UnauthorizedError('Access token tidak valid'));
  }
}

/**
 * Restricts endpoint access to specific user roles (REQ-3).
 * @param {...string} allowedRoles
 */
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Pengguna belum terautentikasi'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError('Peran Anda tidak memiliki akses ke fitur ini'));
    }

    return next();
  };
}

module.exports = {
  authenticate,
  authorizeRoles,
};
