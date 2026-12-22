const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/response');
const laporanService = require('./laporan.service');

const dashboard = asyncHandler(async (req, res) => {
  const data = await laporanService.getDashboard(req.user.id_user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Ringkasan dashboard berhasil diambil',
    data,
  });
});

const penjualan = asyncHandler(async (req, res) => {
  const data = await laporanService.getSalesReport(req.user.id_user, req.validatedQuery || {});
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Laporan penjualan berhasil diambil',
    data,
  });
});

module.exports = {
  dashboard,
  penjualan,
};
