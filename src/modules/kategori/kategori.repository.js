const { pool } = require('../../config/db');

async function findAllByUser(userId, search = '') {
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

async function findByIdAndUser(userId, id) {
  const result = await pool.query(
    `SELECT k.id_kategori, k.id_user, k.nama_kategori, k.deskripsi,
            COUNT(p.id_produk) AS jumlah_produk
     FROM kategori k
     LEFT JOIN produk p ON p.id_kategori = k.id_kategori
     WHERE k.id_kategori = $1 AND k.id_user = $2
     GROUP BY k.id_kategori`,
    [id, userId]
  );

  return result.rows[0] || null;
}

async function findDuplicateByName(userId, namaKategori, excludeId = null) {
  const params = [userId, namaKategori];
  let query = `SELECT id_kategori FROM kategori
     WHERE id_user = $1 AND LOWER(nama_kategori) = LOWER($2)`;

  if (excludeId !== null) {
    params.push(excludeId);
    query += ' AND id_kategori <> $3';
  }

  const result = await pool.query(query, params);
  return result.rows[0] || null;
}

async function create(userId, { nama_kategori, deskripsi = null }) {
  const result = await pool.query(
    `INSERT INTO kategori (id_user, nama_kategori, deskripsi)
     VALUES ($1, $2, $3)
     RETURNING id_kategori, id_user, nama_kategori, deskripsi`,
    [userId, nama_kategori, deskripsi]
  );

  return result.rows[0];
}

async function updateByIdAndUser(userId, id, { nama_kategori, deskripsi = null }) {
  const result = await pool.query(
    `UPDATE kategori
     SET nama_kategori = $1, deskripsi = $2
     WHERE id_kategori = $3 AND id_user = $4
     RETURNING id_kategori, id_user, nama_kategori, deskripsi`,
    [nama_kategori, deskripsi, id, userId]
  );

  return result.rows[0] || null;
}

async function hasProducts(userId, kategoriId) {
  const result = await pool.query(
    'SELECT id_produk FROM produk WHERE id_kategori = $1 AND id_user = $2 LIMIT 1',
    [kategoriId, userId]
  );

  return result.rowCount > 0;
}

async function deleteByIdAndUser(userId, id) {
  await pool.query('DELETE FROM kategori WHERE id_kategori = $1 AND id_user = $2', [id, userId]);
}

module.exports = {
  findAllByUser,
  findByIdAndUser,
  findDuplicateByName,
  create,
  updateByIdAndUser,
  hasProducts,
  deleteByIdAndUser,
};
