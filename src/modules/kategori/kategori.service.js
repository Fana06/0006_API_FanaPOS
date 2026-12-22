const { pool } = require('../../config/db');
const { ConflictError, NotFoundError } = require('../../utils/errors');

async function list(userId, search = '') {
  const params = [userId];
  let whereClause = 'WHERE k.id_user = $1';

  if (search) {
    params.push(`%${search}%`);
    whereClause += ` AND (k.nama_kategori ILIKE $2 OR COALESCE(k.deskripsi, '') ILIKE $2)`;
  }

  const result = await pool.query(
    `SELECT k.id_kategori, k.id_user, k.nama_kategori, k.deskripsi,
            COUNT(p.id_produk) AS jumlah_produk
     FROM kategori k
     LEFT JOIN produk p ON p.id_kategori = k.id_kategori
     ${whereClause}
     GROUP BY k.id_kategori
     ORDER BY k.nama_kategori ASC`,
    params
  );

  return result.rows;
}

async function getById(userId, id) {
  const result = await pool.query(
    `SELECT k.id_kategori, k.id_user, k.nama_kategori, k.deskripsi,
            COUNT(p.id_produk) AS jumlah_produk
     FROM kategori k
     LEFT JOIN produk p ON p.id_kategori = k.id_kategori
     WHERE k.id_kategori = $1 AND k.id_user = $2
     GROUP BY k.id_kategori`,
    [id, userId]
  );

  if (result.rowCount === 0) {
    throw new NotFoundError('Kategori tidak ditemukan');
  }

  return result.rows[0];
}

async function create(userId, { nama_kategori, deskripsi = null }) {
  const duplicate = await pool.query(
    `SELECT id_kategori FROM kategori
     WHERE id_user = $1 AND LOWER(nama_kategori) = LOWER($2)`,
    [userId, nama_kategori]
  );

  if (duplicate.rowCount > 0) {
    throw new ConflictError('Nama kategori sudah ada');
  }

  const result = await pool.query(
    `INSERT INTO kategori (id_user, nama_kategori, deskripsi)
     VALUES ($1, $2, $3)
     RETURNING id_kategori, id_user, nama_kategori, deskripsi`,
    [userId, nama_kategori, deskripsi]
  );

  return result.rows[0];
}

async function update(userId, id, { nama_kategori, deskripsi = null }) {
  await getById(userId, id);

  const duplicate = await pool.query(
    `SELECT id_kategori FROM kategori
     WHERE id_user = $1 AND LOWER(nama_kategori) = LOWER($2) AND id_kategori <> $3`,
    [userId, nama_kategori, id]
  );

  if (duplicate.rowCount > 0) {
    throw new ConflictError('Nama kategori sudah digunakan oleh kategori lain');
  }

  const result = await pool.query(
    `UPDATE kategori
     SET nama_kategori = $1, deskripsi = $2
     WHERE id_kategori = $3 AND id_user = $4
     RETURNING id_kategori, id_user, nama_kategori, deskripsi`,
    [nama_kategori, deskripsi, id, userId]
  );

  return result.rows[0];
}

async function remove(userId, id) {
  await getById(userId, id);

  const usedByProduct = await pool.query(
    'SELECT id_produk FROM produk WHERE id_kategori = $1 AND id_user = $2 LIMIT 1',
    [id, userId]
  );

  if (usedByProduct.rowCount > 0) {
    throw new ConflictError('Kategori tidak dapat dihapus karena masih digunakan oleh produk');
  }

  await pool.query('DELETE FROM kategori WHERE id_kategori = $1 AND id_user = $2', [id, userId]);
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
