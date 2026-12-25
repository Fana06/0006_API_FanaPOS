const produkRepository = require('./produk.repository');
const { BadRequestError, ConflictError, NotFoundError } = require('../../utils/errors');

async function verifyOwnedCategory(userId, categoryId) {
  const category = await produkRepository.findCategoryByIdAndUser(userId, categoryId);
  if (!category) {
    throw new NotFoundError('Kategori produk tidak ditemukan');
  }
}

async function list(userId, filters = {}) {
  return produkRepository.findAllByUser(userId, filters);
}

async function getById(userId, id) {
  const product = await produkRepository.findByIdAndUser(userId, id);
  if (!product) {
    throw new NotFoundError('Produk tidak ditemukan');
  }

  return product;
}

async function create(userId, payload) {
  await verifyOwnedCategory(userId, payload.id_kategori);

  const duplicate = await produkRepository.findDuplicateByCode(userId, payload.kode_produk);
  if (duplicate) {
    throw new ConflictError('Kode produk sudah digunakan');
  }

  const createdId = await produkRepository.create(userId, payload);
  return getById(userId, createdId);
}

async function update(userId, id, payload) {
  await getById(userId, id);
  await verifyOwnedCategory(userId, payload.id_kategori);

  const duplicate = await produkRepository.findDuplicateByCode(userId, payload.kode_produk, id);
  if (duplicate) {
    throw new ConflictError('Kode produk sudah digunakan oleh produk lain');
  }

  await produkRepository.updateByIdAndUser(userId, id, payload);
  return getById(userId, id);
}

async function updateStok(userId, id, { stok, perubahan }) {
  const existing = await getById(userId, id);
  const newStok = stok !== undefined ? stok : existing.stok + perubahan;

  if (newStok < 0) {
    throw new BadRequestError('Stok produk tidak boleh kurang dari 0');
  }

  await produkRepository.updateStokByIdAndUser(userId, id, newStok);
  return getById(userId, id);
}

async function remove(userId, id) {
  await getById(userId, id);

  const usedInTx = await produkRepository.isUsedInTransaction(id);
  if (usedInTx) {
    throw new ConflictError('Produk tidak dapat dihapus karena sudah tercatat pada transaksi');
  }

  await produkRepository.deleteByIdAndUser(userId, id);
}

module.exports = {
  list,
  getById,
  create,
  update,
  updateStok,
  remove,
};
