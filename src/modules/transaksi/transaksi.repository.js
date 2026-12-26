const { pool } = require('../../config/db');

async function findAllByUser(
  userId,
  { search = '', status, metode_bayar, start_date, end_date } = {}
) {
  const params = [userId];
  let whereClause = 'WHERE t.id_user = $1';

  if (search) {
    params.push(`%${search}%`);
    whereClause += ` AND (
      t.kode_transaksi ILIKE $${params.length}
      OR t.metode_bayar ILIKE $${params.length}
      OR t.status ILIKE $${params.length}
      OR EXISTS (
        SELECT 1 FROM detail_transaksi dt_search
        JOIN produk p_search ON p_search.id_produk = dt_search.id_produk
        WHERE dt_search.id_transaksi = t.id_transaksi
          AND p_search.nama_produk ILIKE $${params.length}
      )
    )`;
  }

  if (status) {
    params.push(status);
    whereClause += ` AND t.status = $${params.length}`;
  }

  if (metode_bayar) {
    params.push(metode_bayar);
    whereClause += ` AND LOWER(t.metode_bayar) = LOWER($${params.length})`;
  }

  if (start_date) {
    params.push(start_date);
    whereClause += ` AND t.tanggal::date >= $${params.length}::date`;
  }

  if (end_date) {
    params.push(end_date);
    whereClause += ` AND t.tanggal::date <= $${params.length}::date`;
  }

  const result = await pool.query(
    `SELECT t.id_transaksi, t.id_user, t.kode_transaksi, t.tanggal,
            t.total_harga, t.metode_bayar, t.status,
            COUNT(dt.id_detail) AS jumlah_item,
            COALESCE(SUM(dt.jumlah), 0) AS total_qty
     FROM transaksi t
     LEFT JOIN detail_transaksi dt ON dt.id_transaksi = t.id_transaksi
     ${whereClause}
     GROUP BY t.id_transaksi
     ORDER BY t.tanggal DESC, t.id_transaksi DESC`,
    params
  );

  return result.rows;
}

async function findByIdAndUser(userId, id) {
  const headerRes = await pool.query(
    `SELECT t.id_transaksi, t.id_user, t.kode_transaksi, t.tanggal,
            t.total_harga, t.metode_bayar, t.status,
            u.nama_usaha, u.nama_lengkap
     FROM transaksi t
     JOIN users u ON u.id_user = t.id_user
     WHERE t.id_transaksi = $1 AND t.id_user = $2`,
    [id, userId]
  );

  if (headerRes.rowCount === 0) {
    return null;
  }

  const itemsRes = await pool.query(
    `SELECT dt.id_detail, dt.id_transaksi, dt.id_produk,
            p.kode_produk, p.nama_produk, p.satuan,
            dt.jumlah, dt.harga_satuan, dt.subtotal
     FROM detail_transaksi dt
     JOIN produk p ON p.id_produk = dt.id_produk
     WHERE dt.id_transaksi = $1
     ORDER BY dt.id_detail ASC`,
    [id]
  );

  return {
    ...headerRes.rows[0],
    items: itemsRes.rows,
  };
}

async function withTransaction(work) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const tx = {
      lockProductsByIds: async (userId, productIds) => {
        const res = await client.query(
          `SELECT id_produk, nama_produk, harga, stok
           FROM produk
           WHERE id_user = $1 AND id_produk = ANY($2::int[])
           FOR UPDATE`,
          [userId, productIds]
        );
        return res.rows;
      },

      insertTransaksi: async (userId, { kode_transaksi, total_harga, metode_bayar, status }) => {
        const res = await client.query(
          `INSERT INTO transaksi (id_user, kode_transaksi, total_harga, metode_bayar, status)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id_transaksi`,
          [userId, kode_transaksi, total_harga, metode_bayar, status]
        );
        return res.rows[0].id_transaksi;
      },

      insertDetailTransaksi: async (idTransaksi, detail) => {
        await client.query(
          `INSERT INTO detail_transaksi (id_transaksi, id_produk, jumlah, harga_satuan, subtotal)
           VALUES ($1, $2, $3, $4, $5)`,
          [idTransaksi, detail.id_produk, detail.jumlah, detail.harga_satuan, detail.subtotal]
        );
      },

      adjustProductStock: async (userId, productId, delta) => {
        await client.query(
          'UPDATE produk SET stok = stok + $1 WHERE id_produk = $2 AND id_user = $3',
          [delta, productId, userId]
        );
      },

      insertFinanceIncome: async (userId, idTransaksi, amount, keterangan) => {
        await client.query(
          `INSERT INTO catatan_keuangan (id_user, id_transaksi, jenis, jumlah, keterangan, tanggal)
           VALUES ($1, $2, 'pemasukan', $3, $4, CURRENT_DATE)`,
          [userId, idTransaksi, amount, keterangan]
        );
      },

      lockTransaksiByIdAndUser: async (userId, id) => {
        const res = await client.query(
          `SELECT id_transaksi, kode_transaksi, total_harga, metode_bayar, status
           FROM transaksi
           WHERE id_transaksi = $1 AND id_user = $2
           FOR UPDATE`,
          [id, userId]
        );
        return res.rows[0] || null;
      },

      findDetailsByTransaksiId: async (id) => {
        const res = await client.query(
          'SELECT id_produk, jumlah FROM detail_transaksi WHERE id_transaksi = $1',
          [id]
        );
        return res.rows;
      },

      lockDetailsWithProductByTransaksiId: async (id) => {
        const res = await client.query(
          `SELECT dt.id_produk, dt.jumlah, p.nama_produk, p.stok
           FROM detail_transaksi dt
           JOIN produk p ON p.id_produk = dt.id_produk
           WHERE dt.id_transaksi = $1
           FOR UPDATE OF p`,
          [id]
        );
        return res.rows;
      },

      deleteFinanceByTransaksiId: async (userId, id) => {
        await client.query(
          'DELETE FROM catatan_keuangan WHERE id_transaksi = $1 AND id_user = $2',
          [id, userId]
        );
      },

      updateTransaksi: async (userId, id, { metode_bayar, status }) => {
        await client.query(
          'UPDATE transaksi SET metode_bayar = $1, status = $2 WHERE id_transaksi = $3 AND id_user = $4',
          [metode_bayar, status, id, userId]
        );
      },

      deleteTransaksi: async (userId, id) => {
        await client.query('DELETE FROM transaksi WHERE id_transaksi = $1 AND id_user = $2', [
          id,
          userId,
        ]);
      },
    };

    const result = await work(tx);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  findAllByUser,
  findByIdAndUser,
  withTransaction,
};
