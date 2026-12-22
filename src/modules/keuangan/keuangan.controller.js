const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/response');
const keuanganService = require('./keuangan.service');

const list = asyncHandler(async (req, res) => {
  const { records, meta } = await keuanganService.list(req.user.id_user, req.validatedQuery || {});
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Daftar catatan keuangan berhasil diambil',
    data: records,
    meta,
  });
});

const getById = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  const data = await keuanganService.getById(req.user.id_user, id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Detail catatan keuangan berhasil diambil',
    data,
  });
});

const create = asyncHandler(async (req, res) => {
  const data = await keuanganService.create(req.user.id_user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Catatan keuangan berhasil ditambahkan',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  const data = await keuanganService.update(req.user.id_user, id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Catatan keuangan berhasil diperbarui',
    data,
  });
});

const remove = asyncHandler(async (req, res) => {
  const { id } = req.validatedParams;
  await keuanganService.remove(req.user.id_user, id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Catatan keuangan berhasil dihapus',
  });
});

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
