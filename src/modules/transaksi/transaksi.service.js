const crypto = require('crypto');
const { pool } = require('../../config/db');
const { BadRequestError, NotFoundError } = require('../../utils/errors');

function generateKodeTransaksi() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TRX-${y}${m}${d}-${rand}`;
}

function consolidateItems(items) {
  const map = new Map();
  for (const item of items) {
    map.set(item.id_produk, (map.get(item.id_produk) || 0) + item.jumlah);
  }
  return Array.from(map.entries()).map(([id_produk, jumlah]) => ({ id_produk, jumlah }));
}

async function list(userId, { search = '', status, metode_bayar, start_date, end_date } = {}) {
  const params = [userId];
  let whereClause = 'WHERE t.id_user = $1';

  if (search) {
    params.push(`%${search}%`);
    whereClause += ` AND (t.kode_transaksi ILIKE $${params.length} OR t.metode_bayar ILIKE $${params.length} OR t.status ILIKE $${params.length})`;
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

async function getById(userId, id) {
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
    throw new NotFoundError('Transaksi tidak ditemukan');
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

/**
 * Creates a sales transaction, records detail_transaksi, deducts product stock,
 * and logs income in catatan_keuangan atomically (REQ-6, REQ-7).
 */
async function create(userId, { metode_bayar, jumlah_bayar, items }) {
  const mergedItems = consolidateItems(items);
  const productIds = mergedItems.map((i) => i.id_produk);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const productsRes = await client.query(
      `SELECT id_produk, nama_produk, harga, stok
       FROM produk
       WHERE id_user = $1 AND id_produk = ANY($2::int[])
       FOR UPDATE`,
      [userId, productIds]
    );

    const productMap = new Map(productsRes.rows.map((p) => [p.id_produk, p]));
    let totalHarga = 0;
    const preparedDetails = [];

    for (const item of mergedItems) {
      const product = productMap.get(item.id_produk);
      if (!product) {
        throw new NotFoundError(`Produk dengan ID ${item.id_produk} tidak ditemukan`);
      }

      if (product.stok < item.jumlah) {
        throw new BadRequestError(
          `Stok produk "${product.nama_produk}" tidak mencukupi (tersedia: ${product.stok}, diminta: ${item.jumlah})`
        );
      }

      const hargaSatuan = Number(product.harga);
      const subtotal = Number((hargaSatuan * item.jumlah).toFixed(2));
      totalHarga = Number((totalHarga + subtotal).toFixed(2));

      preparedDetails.push({
        id_produk: item.id_produk,
        jumlah: item.jumlah,
        harga_satuan: hargaSatuan,
        subtotal,
      });
    }

    if (jumlah_bayar !== undefined && jumlah_bayar < totalHarga) {
      throw new BadRequestError(
        `Jumlah pembayaran (${jumlah_bayar}) kurang dari total belanja (${totalHarga})`
      );
    }

    const kodeTransaksi = generateKodeTransaksi();
    const txRes = await client.query(
      `INSERT INTO transaksi (id_user, kode_transaksi, total_harga, metode_bayar, status)
       VALUES ($1, $2, $3, $4, 'selesai')
       RETURNING id_transaksi`,
      [userId, kodeTransaksi, totalHarga, metode_bayar]
    );

    const idTransaksi = txRes.rows[0].id_transaksi;

    for (const detail of preparedDetails) {
      await client.query(
        `INSERT INTO detail_transaksi (id_transaksi, id_produk, jumlah, harga_satuan, subtotal)
         VALUES ($1, $2, $3, $4, $5)`,
        [idTransaksi, detail.id_produk, detail.jumlah, detail.harga_satuan, detail.subtotal]
      );

      await client.query(
        'UPDATE produk SET stok = stok - $1 WHERE id_produk = $2 AND id_user = $3',
        [detail.jumlah, detail.id_produk, userId]
      );
    }

    if (totalHarga > 0) {
      await client.query(
        `INSERT INTO catatan_keuangan (id_user, id_transaksi, jenis, jumlah, keterangan, tanggal)
         VALUES ($1, $2, 'pemasukan', $3, $4, CURRENT_DATE)`,
        [userId, idTransaksi, totalHarga, `Penjualan ${kodeTransaksi}`]
      );
    }

    await client.query('COMMIT');

    const created = await getById(userId, idTransaksi);
    if (jumlah_bayar !== undefined) {
      created.jumlah_bayar = jumlah_bayar;
      created.kembalian = Number((jumlah_bayar - totalHarga).toFixed(2));
    }

    return created;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function update(userId, id, { metode_bayar, status }) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const txRes = await client.query(
      `SELECT id_transaksi, kode_transaksi, total_harga, metode_bayar, status
       FROM transaksi
       WHERE id_transaksi = $1 AND id_user = $2
       FOR UPDATE`,
      [id, userId]
    );

    if (txRes.rowCount === 0) {
      throw new NotFoundError('Transaksi tidak ditemukan');
    }

    const existing = txRes.rows[0];
    const nextMetode = metode_bayar !== undefined ? metode_bayar : existing.metode_bayar;
    const nextStatus = status !== undefined ? status : existing.status;

    if (existing.status === 'selesai' && nextStatus === 'dibatalkan') {
      const details = await client.query(
        'SELECT id_produk, jumlah FROM detail_transaksi WHERE id_transaksi = $1',
        [id]
      );

      for (const item of details.rows) {
        await client.query(
          'UPDATE produk SET stok = stok + $1 WHERE id_produk = $2 AND id_user = $3',
          [item.jumlah, item.id_produk, userId]
        );
      }

      await client.query(
        'DELETE FROM catatan_keuangan WHERE id_transaksi = $1 AND id_user = $2',
        [id, userId]
      );
    } else if (existing.status === 'dibatalkan' && nextStatus === 'selesai') {
      const details = await client.query(
        `SELECT dt.id_produk, dt.jumlah, p.nama_produk, p.stok
         FROM detail_transaksi dt
         JOIN produk p ON p.id_produk = dt.id_produk
         WHERE dt.id_transaksi = $1
         FOR UPDATE OF p`,
        [id]
      );

      for (const item of details.rows) {
        if (item.stok < item.jumlah) {
          throw new BadRequestError(
            `Stok produk "${item.nama_produk}" tidak mencukupi untuk mengaktifkan kembali transaksi`
          );
        }
        await client.query(
          'UPDATE produk SET stok = stok - $1 WHERE id_produk = $2 AND id_user = $3',
          [item.jumlah, item.id_produk, userId]
        );
      }

      if (Number(existing.total_harga) > 0) {
        await client.query(
          `INSERT INTO catatan_keuangan (id_user, id_transaksi, jenis, jumlah, keterangan, tanggal)
           VALUES ($1, $2, 'pemasukan', $3, $4, CURRENT_DATE)`,
          [userId, id, existing.total_harga, `Penjualan ${existing.kode_transaksi}`]
        );
      }
    }

    await client.query(
      'UPDATE transaksi SET metode_bayar = $1, status = $2 WHERE id_transaksi = $3 AND id_user = $4',
      [nextMetode, nextStatus, id, userId]
    );

    await client.query('COMMIT');
    return getById(userId, id);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function remove(userId, id) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const txRes = await client.query(
      'SELECT id_transaksi, status FROM transaksi WHERE id_transaksi = $1 AND id_user = $2 FOR UPDATE',
      [id, userId]
    );

    if (txRes.rowCount === 0) {
      throw new NotFoundError('Transaksi tidak ditemukan');
    }

    if (txRes.rows[0].status === 'selesai') {
      const details = await client.query(
        'SELECT id_produk, jumlah FROM detail_transaksi WHERE id_transaksi = $1',
        [id]
      );

      for (const item of details.rows) {
        await client.query(
          'UPDATE produk SET stok = stok + $1 WHERE id_produk = $2 AND id_user = $3',
          [item.jumlah, item.id_produk, userId]
        );
      }
    }

    await client.query(
      'DELETE FROM catatan_keuangan WHERE id_transaksi = $1 AND id_user = $2',
      [id, userId]
    );
    await client.query('DELETE FROM transaksi WHERE id_transaksi = $1 AND id_user = $2', [
      id,
      userId,
    ]);

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
