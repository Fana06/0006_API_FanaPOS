const { pool } = require('../../config/db');

async function findTransactionByIdAndUser(userId, transactionId) {
  const result = await pool.query(
    'SELECT id_transaksi FROM transaksi WHERE id_transaksi = $1 AND id_user = $2',
    [transactionId, userId]
  );

  return result.rows[0] || null;
}

function buildFilterClause(userId, { search = '', jenis, start_date, end_date } = {}) {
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

  return { params, whereClause };
}

async function findAllByUser(userId, filters = {}) {
  const { params, whereClause } = buildFilterClause(userId, filters);

  const [listResult, summaryResult] = await Promise.all([
    pool.query(
      `SELECT ck.id_catatan, ck.id_user, ck.id_transaksi, t.kode_transaksi,
              ck.jenis, ck.jumlah, ck.keterangan, TO_CHAR(ck.tanggal, 'YYYY-MM-DD') AS tanggal
       FROM catatan_keuangan ck
       LEFT JOIN transaksi t ON t.id_transaksi = ck.id_transaksi
       ${whereClause}
       ORDER BY ck.tanggal DESC, ck.id_catatan DESC`,
      params
    ),
    pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN ck.jenis = 'pemasukan' THEN ck.jumlah ELSE 0 END), 0) AS total_pemasukan,
         COALESCE(SUM(CASE WHEN ck.jenis = 'pengeluaran' THEN ck.jumlah ELSE 0 END), 0) AS total_pengeluaran
       FROM catatan_keuangan ck
       ${whereClause}`,
      params
    ),
  ]);

  return {
    records: listResult.rows,
    summary: summaryResult.rows[0],
  };
}

async function findByIdAndUser(userId, id) {
  const result = await pool.query(
    `SELECT ck.id_catatan, ck.id_user, ck.id_transaksi, t.kode_transaksi,
            ck.jenis, ck.jumlah, ck.keterangan, TO_CHAR(ck.tanggal, 'YYYY-MM-DD') AS tanggal
     FROM catatan_keuangan ck
     LEFT JOIN transaksi t ON t.id_transaksi = ck.id_transaksi
     WHERE ck.id_catatan = $1 AND ck.id_user = $2`,
    [id, userId]
  );

  return result.rows[0] || null;
}

async function create(userId, payload) {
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

  return result.rows[0].id_catatan;
}

async function updateByIdAndUser(userId, id, payload) {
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
}

async function deleteByIdAndUser(userId, id) {
  await pool.query('DELETE FROM catatan_keuangan WHERE id_catatan = $1 AND id_user = $2', [
    id,
    userId,
  ]);
}

module.exports = {
  findTransactionByIdAndUser,
  findAllByUser,
  findByIdAndUser,
  create,
  updateByIdAndUser,
  deleteByIdAndUser,
};
