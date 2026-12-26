const jwt = require('jsonwebtoken');
const env = require('../../src/config/env');
const { authenticate, authorizeRoles } = require('../../src/middlewares/auth.middleware');
const { UnauthorizedError, ForbiddenError } = require('../../src/utils/errors');

describe('Auth & RBAC Middleware Unit Tests', () => {
  it('authenticate rejects missing Authorization header with UnauthorizedError', () => {
    const req = { headers: {} };
    const next = jest.fn();

    authenticate(req, {}, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(UnauthorizedError);
    expect(err.statusCode).toBe(401);
  });

  it('authenticate rejects malformed or expired JWT token', () => {
    const req = { headers: { authorization: 'Bearer invalid.jwt.token' } };
    const next = jest.fn();

    authenticate(req, {}, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(UnauthorizedError);
    expect(err.statusCode).toBe(401);
  });

  it('authenticate attaches decoded user payload on valid JWT', () => {
    const token = jwt.sign(
      { id_user: 10, email: 'owner@test.id', role: 'Pemilik UMKM' },
      env.jwtAccessSecret,
      { expiresIn: '5m' }
    );
    const req = { headers: { authorization: `Bearer ${token}` } };
    const next = jest.fn();

    authenticate(req, {}, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.user).toEqual({
      id_user: 10,
      email: 'owner@test.id',
      role: 'Pemilik UMKM',
      owner_id: null,
      tenant_id: 10,
    });
  });

  it('authorizeRoles rejects unpermitted role with ForbiddenError (403)', () => {
    const req = { user: { id_user: 11, email: 'kasir@test.id', role: 'Kasir' } };
    const next = jest.fn();

    authorizeRoles('Pemilik UMKM')(req, {}, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err.statusCode).toBe(403);
  });

  it('authorizeRoles allows permitted role', () => {
    const req = { user: { id_user: 11, email: 'kasir@test.id', role: 'Kasir' } };
    const next = jest.fn();

    authorizeRoles('Pemilik UMKM', 'Kasir')(req, {}, next);

    expect(next).toHaveBeenCalledWith();
  });
});
