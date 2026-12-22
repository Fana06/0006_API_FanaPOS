const { pool } = require('../../config/db');
const { NotFoundError } = require('../../utils/errors');

async function verifyOwnedTransaction(userId, transactionId) {
  if (!transactionId) return;

  const result = await pool.query(
    'SELECT id_transaksi FROM transaksi WHERE id_transaksi = $1 AND id_user = $2',
    [transactionId, userId]
  );

  if (result.rowCount === 0) {
    throw new NotFoundError('Transaksi terkait tidak ditemukan');
  }
}

async function list(userId, { search = '', jenis, start_date, end_date } = {}) {
  const params = [userId];
  let whereClause = 'WHERE ck.id_user = $1';

  if (search) {
    params.push(`%${search}%`);
    whereClause += ` AND ck.keterangan ILIKE $${params.length}`;
  }

  if (jenis) {
    params.push(jenis);
    whereClause += ` AND ck.jenis = $${params.length}`;
  }

  if (start_date) {
    params.push(start_date);
    whereClause += ` AND ck.tanggal >= $${params.length}::date`;
  }

  if (end_date) {
    params.push(end_date);
    whereClause += ` AND ck.tanggal <= $${params.length}::date`;
  }

  const listResult = await pool.query(
    `SELECT ck.id_catatan, ck.id_user, ck.id_transaksi, t.kode_transaksi,
            ck.jenis, ck.jumlah, ck.keterangan, TO_CHAR(ck.tanggal, 'YYYY-MM-DD') AS tanggal
     FROM catatan_keuangan ck
     LEFT JOIN transaksi t ON t.id_transaksi = ck.id_transaksi
     ${whereClause}
     ORDER BY ck.tanggal DESC, ck.id_catatan DESC`,
    params
  );

  const summaryResult = await pool.query(
    `SELECT
       COALESCE(SUM(CASE WHEN ck.jenis = 'pemasukan' THEN ck.jumlah ELSE 0 END), 0) AS total_pemasukan,
       COALESCE(SUM(CASE WHEN ck.jenis = 'pengeluaran' THEN ck.jumlah ELSE 0 END), 0) AS total_pengeluaran
     FROM catatan_keuangan ck
     ${whereClause}`,
    params
  );

  const summary = summaryResult.rows[0];
  const totalPemasukan = Number(summary.total_pemasukan || 0);
  const totalPengeluaran = Number(summary.total_pengeluaran || 0);

  return {
    records: listResult.rows,
    meta: {
      total_pemasukan: totalPemasukan,
      total_pengeluaran: totalPengeluaran,
      saldo_bersih: Number((totalPemasukan - totalPengeluaran).toFixed(2)),
    },
  };
}

async function getById(userId, id) {
  const result = await pool.query(
    `SELECT ck.id_catatan, ck.id_user, ck.id_transaksi, t.kode_transaksi,
            ck.jenis, ck.jumlah, ck.keterangan, TO_CHAR(ck.tanggal, 'YYYY-MM-DD') AS tanggal
     FROM catatan_keuangan ck
     LEFT JOIN transaksi t ON t.id_transaksi = ck.id_transaksi
     WHERE ck.id_catatan = $1 AND ck.id_user = $2`,
    [id, userId]
  );

  if (result.rowCount === 0) {
    throw new NotFoundError('Catatan keuangan tidak ditemukan');
  }

  return result.rows[0];
}

async function create(userId, payload) {
  await verifyOwnedTransaction(userId, payload.id_transaksi);

  const result = await pool.query(
    `INSERT INTO catatan_keuangan (id_user, id_transaksi, jenis, jumlah, keterangan, tanggal)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6::date, CURRENT_DATE))
     RETURNING id_catatan`,
    [
      userId,
      payload.id_transaksi || null,
      payload.jenis,
      payload.jumlah,
      payload.keterangan,
      payload.tanggal || null,
    ]
  );

  return getById(userId, result.rows[0].id_catatan);
}

async function update(userId, id, payload) {
  await getById(userId, id);
  await verifyOwnedTransaction(userId, payload.id_transaksi);

  await pool.query(
    `UPDATE catatan_keuangan
     SET id_transaksi = $1, jenis = $2, jumlah = $3, keterangan = $4,
         tanggal = COALESCE($5::date, tanggal)
     WHERE id_catatan = $6 AND id_user = $7`,
    [
      payload.id_transaksi || null,
      payload.jenis,
      payload.jumlah,
      payload.keterangan,
      payload.tanggal || null,
      id,
      userId,
    ]
  );

  return getById(userId, id);
}

async function remove(userId, id) {
  await getById(userId, id);
  await pool.query('DELETE FROM catatan_keuangan WHERE id_catatan = $1 AND id_user = $2', [
    id,
    userId,
  ]);
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
