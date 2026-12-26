const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/response');
const produkService = require('./produk.service');

const list = asyncHandler(async (req, res) => {
  const data = await produkService.list(
    req.user.tenant_id || req.user.id_user,
    req.validatedQuery || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Daftar produk berhasil diambil',
    data,
  });
});

const getById = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  const data = await produkService.getById(req.user.tenant_id || req.user.id_user, id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Detail produk berhasil diambil',
    data,
  });
});

const create = asyncHandler(async (req, res) => {
  const data = await produkService.create(req.user.id_user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Produk berhasil ditambahkan',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  const data = await produkService.update(req.user.id_user, id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Produk berhasil diperbarui',
    data,
  });
});

const updateStok = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  const data = await produkService.updateStok(req.user.id_user, id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Stok produk berhasil diperbarui',
    data,
  });
});

const remove = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  await produkService.remove(req.user.id_user, id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Produk berhasil dihapus',
  });
});

module.exports = {
  list,
  getById,
  create,
  update,
  updateStok,
  remove,
};
