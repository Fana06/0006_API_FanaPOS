jest.mock('../../src/modules/produk/produk.repository');

const produkRepository = require('../../src/modules/produk/produk.repository');
const produkService = require('../../src/modules/produk/produk.service');
const { BadRequestError, ConflictError, NotFoundError } = require('../../src/utils/errors');

describe('Produk Service Unit Tests', () => {
  it('getById throws NotFoundError when product does not exist', async () => {
    produkRepository.findByIdAndUser.mockResolvedValue(null);

    await expect(produkService.getById(1, 999)).rejects.toThrow(NotFoundError);
  });

  it('create throws ConflictError when kode_produk already exists', async () => {
    produkRepository.findCategoryByIdAndUser.mockResolvedValue({ id_kategori: 1 });
    produkRepository.findDuplicateByCode.mockResolvedValue({ id_produk: 5 });

    await expect(
      produkService.create(1, {
        id_kategori: 1,
        kode_produk: 'MNM-001',
        nama_produk: 'Es Teh',
        harga: 5000,
        stok: 10,
        satuan: 'cup',
      })
    ).rejects.toThrow(ConflictError);
  });

  it('updateStok throws BadRequestError when resulting stock is negative', async () => {
    produkRepository.findByIdAndUser.mockResolvedValue({
      id_produk: 2,
      stok: 3,
      nama_produk: 'Kopi Susu',
    });

    await expect(produkService.updateStok(1, 2, { perubahan: -5 })).rejects.toThrow(
      BadRequestError
    );
  });

  it('remove throws ConflictError when product is referenced by a transaction', async () => {
    produkRepository.findByIdAndUser.mockResolvedValue({ id_produk: 2, stok: 10 });
    produkRepository.isUsedInTransaction.mockResolvedValue(true);

    await expect(produkService.remove(1, 2)).rejects.toThrow(ConflictError);
  });
});
