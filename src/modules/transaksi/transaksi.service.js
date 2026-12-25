const crypto = require('crypto');
const transaksiRepository = require('./transaksi.repository');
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

async function list(userId, filters = {}) {
  return transaksiRepository.findAllByUser(userId, filters);
}

async function getById(userId, id) {
  const transaction = await transaksiRepository.findByIdAndUser(userId, id);
  if (!transaction) {
    throw new NotFoundError('Transaksi tidak ditemukan');
  }

  return transaction;
}

/**
 * Creates a sales transaction, records detail_transaksi, deducts product stock,
 * and logs income in catatan_keuangan atomically (REQ-6, REQ-7).
 */
async function create(userId, { metode_bayar, jumlah_bayar, items }) {
  const mergedItems = consolidateItems(items);
  const productIds = mergedItems.map((i) => i.id_produk);

  const { idTransaksi, totalHarga } = await transaksiRepository.withTransaction(async (tx) => {
    const products = await tx.lockProductsByIds(userId, productIds);
    const productMap = new Map(products.map((p) => [p.id_produk, p]));

    let calculatedTotal = 0;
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
      calculatedTotal = Number((calculatedTotal + subtotal).toFixed(2));

      preparedDetails.push({
        id_produk: item.id_produk,
        jumlah: item.jumlah,
        harga_satuan: hargaSatuan,
        subtotal,
      });
    }

    if (jumlah_bayar !== undefined && jumlah_bayar < calculatedTotal) {
      throw new BadRequestError(
        `Jumlah pembayaran (${jumlah_bayar}) kurang dari total belanja (${calculatedTotal})`
      );
    }

    const kodeTransaksi = generateKodeTransaksi();
    const createdId = await tx.insertTransaksi(userId, {
      kode_transaksi: kodeTransaksi,
      total_harga: calculatedTotal,
      metode_bayar,
      status: 'selesai',
    });

    for (const detail of preparedDetails) {
      await tx.insertDetailTransaksi(createdId, detail);
      await tx.adjustProductStock(userId, detail.id_produk, -detail.jumlah);
    }

    if (calculatedTotal > 0) {
      await tx.insertFinanceIncome(
        userId,
        createdId,
        calculatedTotal,
        `Penjualan ${kodeTransaksi}`
      );
    }

    return { idTransaksi: createdId, totalHarga: calculatedTotal };
  });

  const created = await getById(userId, idTransaksi);
  if (jumlah_bayar !== undefined) {
    created.jumlah_bayar = jumlah_bayar;
    created.kembalian = Number((jumlah_bayar - totalHarga).toFixed(2));
  }

  return created;
}

async function update(userId, id, { metode_bayar, status }) {
  await transaksiRepository.withTransaction(async (tx) => {
    const existing = await tx.lockTransaksiByIdAndUser(userId, id);
    if (!existing) {
      throw new NotFoundError('Transaksi tidak ditemukan');
    }

    const nextMetode = metode_bayar !== undefined ? metode_bayar : existing.metode_bayar;
    const nextStatus = status !== undefined ? status : existing.status;

    if (existing.status === 'selesai' && nextStatus === 'dibatalkan') {
      const details = await tx.findDetailsByTransaksiId(id);
      for (const item of details) {
        await tx.adjustProductStock(userId, item.id_produk, item.jumlah);
      }
      await tx.deleteFinanceByTransaksiId(userId, id);
    } else if (existing.status === 'dibatalkan' && nextStatus === 'selesai') {
      const details = await tx.lockDetailsWithProductByTransaksiId(id);
      for (const item of details) {
        if (item.stok < item.jumlah) {
          throw new BadRequestError(
            `Stok produk "${item.nama_produk}" tidak mencukupi untuk mengaktifkan kembali transaksi`
          );
        }
        await tx.adjustProductStock(userId, item.id_produk, -item.jumlah);
      }

      if (Number(existing.total_harga) > 0) {
        await tx.insertFinanceIncome(
          userId,
          id,
          existing.total_harga,
          `Penjualan ${existing.kode_transaksi}`
        );
      }
    }

    await tx.updateTransaksi(userId, id, { metode_bayar: nextMetode, status: nextStatus });
  });

  return getById(userId, id);
}

async function remove(userId, id) {
  await transaksiRepository.withTransaction(async (tx) => {
    const existing = await tx.lockTransaksiByIdAndUser(userId, id);
    if (!existing) {
      throw new NotFoundError('Transaksi tidak ditemukan');
    }

    if (existing.status === 'selesai') {
      const details = await tx.findDetailsByTransaksiId(id);
      for (const item of details) {
        await tx.adjustProductStock(userId, item.id_produk, item.jumlah);
      }
    }

    await tx.deleteFinanceByTransaksiId(userId, id);
    await tx.deleteTransaksi(userId, id);
  });
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
