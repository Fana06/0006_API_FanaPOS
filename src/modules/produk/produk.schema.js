const { z } = require('zod');

const idParamSchema = {
  params: z.object({
    id: z.coerce.number().int('ID produk harus berupa angka').positive('ID produk tidak valid'),
  }),
};

const listProdukSchema = {
  query: z.object({
    search: z.string().trim().optional(),
    id_kategori: z.coerce.number().int().positive().optional(),
    stok_rendah: z
      .enum(['true', 'false'])
      .transform((val) => val === 'true')
      .optional(),
  }),
};

const createProdukSchema = {
  body: z.object({
    id_kategori: z.coerce
      .number({ required_error: 'Kategori wajib dipilih' })
      .int('ID kategori harus berupa angka')
      .positive('ID kategori tidak valid'),
    kode_produk: z
      .string({ required_error: 'Kode produk wajib diisi' })
      .trim()
      .min(1, 'Kode produk wajib diisi')
      .max(50, 'Kode produk maksimal 50 karakter'),
    nama_produk: z
      .string({ required_error: 'Nama produk wajib diisi' })
      .trim()
      .min(1, 'Nama produk wajib diisi')
      .max(150, 'Nama produk maksimal 150 karakter'),
    harga: z.coerce
      .number({ required_error: 'Harga wajib diisi' })
      .min(0, 'Harga tidak boleh negatif'),
    stok: z.coerce
      .number({ required_error: 'Stok wajib diisi' })
      .int('Stok harus berupa bilangan bulat')
      .min(0, 'Stok tidak boleh negatif'),
    satuan: z
      .string({ required_error: 'Satuan wajib diisi' })
      .trim()
      .min(1, 'Satuan wajib diisi')
      .max(30, 'Satuan maksimal 30 karakter'),
    gambar_path: z.string().trim().max(255).optional().nullable(),
  }),
};

const updateProdukSchema = {
  ...idParamSchema,
  ...createProdukSchema,
};

const updateStokSchema = {
  ...idParamSchema,
  body: z
    .object({
      stok: z.coerce.number().int('Stok harus berupa bilangan bulat').min(0, 'Stok tidak boleh negatif').optional(),
      perubahan: z.coerce.number().int('Perubahan stok harus berupa bilangan bulat').optional(),
    })
    .refine((data) => data.stok !== undefined || data.perubahan !== undefined, {
      message: 'Isi field stok atau perubahan untuk memperbarui stok',
    }),
};

module.exports = {
  idParamSchema,
  listProdukSchema,
  createProdukSchema,
  updateProdukSchema,
  updateStokSchema,
};
