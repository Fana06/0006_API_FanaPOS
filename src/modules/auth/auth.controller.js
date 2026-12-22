const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/response');
const authService = require('./auth.service');

const register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Registrasi akun berhasil',
    data: user,
  });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Login berhasil',
    data: result,
  });
});

const refresh = asyncHandler(async (req, res) => {
  const result = await authService.refresh(req.body.refresh_token);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Token berhasil diperbarui',
    data: result,
  });
});

const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.body.refresh_token);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logout berhasil',
  });
});

const me = asyncHandler(async (req, res) => {
  const profile = await authService.getProfile(req.user.id_user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Profil pengguna berhasil diambil',
    data: profile,
  });
});

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
};
