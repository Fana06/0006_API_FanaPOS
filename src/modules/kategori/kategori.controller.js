const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/response');
const kategoriService = require('./kategori.service');

const list = asyncHandler(async (req, res) => {
  const { search } = req.validatedQuery || {};
  const data = await kategoriService.list(req.user.tenant_id || req.user.id_user, search);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Daftar kategori berhasil diambil',
    data,
  });
});

const getById = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  const data = await kategoriService.getById(req.user.tenant_id || req.user.id_user, id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Detail kategori berhasil diambil',
    data,
  });
});

const create = asyncHandler(async (req, res) => {
  const data = await kategoriService.create(req.user.id_user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Kategori berhasil ditambahkan',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  const data = await kategoriService.update(req.user.id_user, id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Kategori berhasil diperbarui',
    data,
  });
});

const remove = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  await kategoriService.remove(req.user.id_user, id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Kategori berhasil dihapus',
  });
});

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
