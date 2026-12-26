const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/response');
const transaksiService = require('./transaksi.service');

const list = asyncHandler(async (req, res) => {
  const data = await transaksiService.list(
    req.user.tenant_id || req.user.id_user,
    req.validatedQuery || {}
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Riwayat transaksi berhasil diambil',
    data,
  });
});

const getById = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  const data = await transaksiService.getById(req.user.tenant_id || req.user.id_user, id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Detail transaksi berhasil diambil',
    data,
  });
});

const create = asyncHandler(async (req, res) => {
  const data = await transaksiService.create(
    req.user.tenant_id || req.user.id_user,
    req.body
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Transaksi penjualan berhasil disimpan',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  const data = await transaksiService.update(req.user.id_user, id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Transaksi berhasil diperbarui',
    data,
  });
});

const remove = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  await transaksiService.remove(req.user.id_user, id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Transaksi berhasil dihapus',
  });
});

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
