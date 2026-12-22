const { z } = require('zod');

const idParamSchema = {
  params: z.object({
    id: z.coerce.number().int('ID catatan harus berupa angka').positive('ID catatan tidak valid'),
  }),
};

const listKeuanganSchema = {
  query: z.object({
    search: z.string().trim().optional(),
    jenis: z.enum(['pemasukan', 'pengeluaran']).optional(),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format start_date harus YYYY-MM-DD').optional(),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format end_date harus YYYY-MM-DD').optional(),
  }),
};

const createKeuanganSchema = {
  body: z.object({
    id_transaksi: z.coerce.number().int().positive().optional().nullable(),
    jenis: z.enum(['pemasukan', 'pengeluaran'], {
      required_error: 'Jenis catatan wajib dipilih (pemasukan/pengeluaran)',
    }),
    jumlah: z.coerce
      .number({ required_error: 'Jumlah nominal wajib diisi' })
      .positive('Jumlah nominal harus lebih besar dari 0'),
    keterangan: z
      .string({ required_error: 'Keterangan wajib diisi' })
      .trim()
      .min(1, 'Keterangan wajib diisi')
      .max(255, 'Keterangan maksimal 255 karakter'),
    tanggal: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
      .optional(),
  }),
};

const updateKeuanganSchema = {
  ...idParamSchema,
  ...createKeuanganSchema,
};

module.exports = {
  idParamSchema,
  listKeuanganSchema,
  createKeuanganSchema,
  updateKeuanganSchema,
};
