const kategoriRepository = require('./kategori.repository');
const { ConflictError, NotFoundError } = require('../../utils/errors');

async function list(userId, search = '') {
  return kategoriRepository.findAllByUser(userId, search);
}

async function getById(userId, id) {
  const kategori = await kategoriRepository.findByIdAndUser(userId, id);
  if (!kategori) {
    throw new NotFoundError('Kategori tidak ditemukan');
  }

  return kategori;
}

async function create(userId, { nama_kategori, deskripsi = null }) {
  const duplicate = await kategoriRepository.findDuplicateByName(userId, nama_kategori);
  if (duplicate) {
    throw new ConflictError('Nama kategori sudah ada');
  }

  return kategoriRepository.create(userId, { nama_kategori, deskripsi });
}

async function update(userId, id, { nama_kategori, deskripsi = null }) {
  await getById(userId, id);

  const duplicate = await kategoriRepository.findDuplicateByName(userId, nama_kategori, id);
  if (duplicate) {
    throw new ConflictError('Nama kategori sudah digunakan oleh kategori lain');
  }

  return kategoriRepository.updateByIdAndUser(userId, id, { nama_kategori, deskripsi });
}

async function remove(userId, id) {
  await getById(userId, id);

  const usedByProduct = await kategoriRepository.hasProducts(userId, id);
  if (usedByProduct) {
    throw new ConflictError('Kategori tidak dapat dihapus karena masih digunakan oleh produk');
  }

  await kategoriRepository.deleteByIdAndUser(userId, id);
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
