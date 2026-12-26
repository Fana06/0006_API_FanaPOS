const keuanganRepository = require('./keuangan.repository');
const { NotFoundError } = require('../../utils/errors');

async function verifyOwnedTransaction(userId, transactionId) {
  if (!transactionId) return;

  const tx = await keuanganRepository.findTransactionByIdAndUser(userId, transactionId);
  if (!tx) {
    throw new NotFoundError('Transaksi terkait tidak ditemukan');
  }
}

async function list(userId, filters = {}) {
  const { records, summary } = await keuanganRepository.findAllByUser(userId, filters);
  const totalPemasukan = Number(summary.total_pemasukan || 0);
  const totalPengeluaran = Number(summary.total_pengeluaran || 0);

  return {
    records,
    meta: {
      total_pemasukan: totalPemasukan,
      total_pengeluaran: totalPengeluaran,
      saldo_bersih: Number((totalPemasukan - totalPengeluaran).toFixed(2)),
    },
  };
}

async function getById(userId, id) {
  const record = await keuanganRepository.findByIdAndUser(userId, id);
  if (!record) {
    throw new NotFoundError('Catatan keuangan tidak ditemukan');
  }

  return record;
}

async function create(userId, payload) {
  await verifyOwnedTransaction(userId, payload.id_transaksi);
  const createdId = await keuanganRepository.create(userId, payload);
  return getById(userId, createdId);
}

async function update(userId, id, payload) {
  await getById(userId, id);
  await verifyOwnedTransaction(userId, payload.id_transaksi);

  await keuanganRepository.updateByIdAndUser(userId, id, payload);
  return getById(userId, id);
}

async function remove(userId, id) {
  await getById(userId, id);
  await keuanganRepository.deleteByIdAndUser(userId, id);
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
