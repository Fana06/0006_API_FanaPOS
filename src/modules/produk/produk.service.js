const { pool } = require('../../config/db');
const { BadRequestError, ConflictError, NotFoundError } = require('../../utils/errors');

async function verifyOwnedCategory(userId, categoryId) {
  const result = await pool.query(
    'SELECT id_kategori FROM kategori WHERE id_kategori = $1 AND id_user = $2',
    [categoryId, userId]
  );

  if (result.rowCount === 0) {
    throw new NotFoundError('Kategori produk tidak ditemukan');
  }
}

async function list(userId, { search = '', id_kategori, stok_rendah } = {}) {
  const params = [userId];
  let whereClause = 'WHERE p.id_user = $1';

  if (search) {
    params.push(`%${search}%`);
    whereClause += ` AND (p.nama_produk ILIKE $${params.length} OR p.kode_produk ILIKE $${params.length})`;
  }

  if (id_kategori) {
    params.push(id_kategori);
    whereClause += ` AND p.id_kategori = $${params.length}`;
  }

  if (stok_rendah) {
    whereClause += ' AND p.stok <= 5';
  }

  const result = await pool.query(
    `SELECT p.id_produk, p.id_user, p.id_kategori, k.nama_kategori,
            p.kode_produk, p.nama_produk, p.harga, p.stok, p.satuan, p.gambar_path
     FROM produk p
     JOIN kategori k ON k.id_kategori = p.id_kategori
     ${whereClause}
     ORDER BY p.nama_produk ASC`,
    params
  );

  return result.rows;
}

async function getById(userId, id) {
  const result = await pool.query(
    `SELECT p.id_produk, p.id_user, p.id_kategori, k.nama_kategori,
            p.kode_produk, p.nama_produk, p.harga, p.stok, p.satuan, p.gambar_path
     FROM produk p
     JOIN kategori k ON k.id_kategori = p.id_kategori
     WHERE p.id_produk = $1 AND p.id_user = $2`,
    [id, userId]
  );

  if (result.rowCount === 0) {
    throw new NotFoundError('Produk tidak ditemukan');
  }

  return result.rows[0];
}

async function create(userId, payload) {
  await verifyOwnedCategory(userId, payload.id_kategori);

  const duplicate = await pool.query(
    'SELECT id_produk FROM produk WHERE id_user = $1 AND LOWER(kode_produk) = LOWER($2)',
    [userId, payload.kode_produk]
  );

  if (duplicate.rowCount > 0) {
    throw new ConflictError('Kode produk sudah digunakan');
  }

  const result = await pool.query(
    `INSERT INTO produk (id_user, id_kategori, kode_produk, nama_produk, harga, stok, satuan, gambar_path)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id_produk`,
    [
      userId,
      payload.id_kategori,
      payload.kode_produk,
      payload.nama_produk,
      payload.harga,
      payload.stok,
      payload.satuan,
      payload.gambar_path || null,
    ]
  );

  return getById(userId, result.rows[0].id_produk);
}

async function update(userId, id, payload) {
  await getById(userId, id);
  await verifyOwnedCategory(userId, payload.id_kategori);

  const duplicate = await pool.query(
    `SELECT id_produk FROM produk
     WHERE id_user = $1 AND LOWER(kode_produk) = LOWER($2) AND id_produk <> $3`,
    [userId, payload.kode_produk, id]
  );

  if (duplicate.rowCount > 0) {
    throw new ConflictError('Kode produk sudah digunakan oleh produk lain');
  }

  await pool.query(
    `UPDATE produk
     SET id_kategori = $1, kode_produk = $2, nama_produk = $3,
         harga = $4, stok = $5, satuan = $6, gambar_path = $7
     WHERE id_produk = $8 AND id_user = $9`,
    [
      payload.id_kategori,
      payload.kode_produk,
      payload.nama_produk,
      payload.harga,
      payload.stok,
      payload.satuan,
      payload.gambar_path || null,
      id,
      userId,
    ]
  );

  return getById(userId, id);
}

async function updateStok(userId, id, { stok, perubahan }) {
  const existing = await getById(userId, id);
  const newStok = stok !== undefined ? stok : existing.stok + perubahan;

  if (newStok < 0) {
    throw new BadRequestError('Stok produk tidak boleh kurang dari 0');
  }

  await pool.query(
    'UPDATE produk SET stok = $1 WHERE id_produk = $2 AND id_user = $3',
    [newStok, id, userId]
  );

  return getById(userId, id);
}

async function remove(userId, id) {
  await getById(userId, id);

  const usedInTx = await pool.query(
    'SELECT id_detail FROM detail_transaksi WHERE id_produk = $1 LIMIT 1',
    [id]
  );

  if (usedInTx.rowCount > 0) {
    throw new ConflictError('Produk tidak dapat dihapus karena sudah tercatat pada transaksi');
  }

  await pool.query('DELETE FROM produk WHERE id_produk = $1 AND id_user = $2', [id, userId]);
}

module.exports = {
  list,
  getById,
  create,
  update,
  updateStok,
  remove,
};
