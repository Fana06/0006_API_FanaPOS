const { z } = require('zod');

const idParamSchema = {
  params: z.object({
    id: z.coerce.number().int('ID transaksi harus berupa angka').positive('ID transaksi tidak valid'),
  }),
};

const listTransaksiSchema = {
  query: z.object({
    search: z.string().trim().optional(),
    status: z.string().trim().optional(),
    metode_bayar: z.string().trim().optional(),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format start_date harus YYYY-MM-DD').optional(),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format end_date harus YYYY-MM-DD').optional(),
  }),
};

const createTransaksiSchema = {
  body: z.object({
    metode_bayar: z
      .string({ required_error: 'Metode bayar wajib diisi' })
      .trim()
      .min(1, 'Metode bayar wajib diisi')
      .max(50, 'Metode bayar maksimal 50 karakter'),
    jumlah_bayar: z.coerce.number().min(0, 'Jumlah bayar tidak boleh negatif').optional(),
    items: z
      .array(
        z.object({
          id_produk: z.coerce
            .number({ required_error: 'ID produk wajib diisi' })
            .int('ID produk harus berupa angka')
            .positive('ID produk tidak valid'),
          jumlah: z.coerce
            .number({ required_error: 'Jumlah produk wajib diisi' })
            .int('Jumlah harus berupa bilangan bulat')
            .positive('Jumlah minimal 1'),
        })
      )
      .min(1, 'Minimal harus ada 1 item produk dalam transaksi'),
  }),
};

const updateTransaksiSchema = {
  ...idParamSchema,
  body: z
    .object({
      metode_bayar: z.string().trim().min(1).max(50).optional(),
      status: z.enum(['selesai', 'dibatalkan']).optional(),
    })
    .refine((data) => data.metode_bayar !== undefined || data.status !== undefined, {
      message: 'Minimal isi metode_bayar atau status yang ingin diperbarui',
    }),
};

module.exports = {
  idParamSchema,
  listTransaksiSchema,
  createTransaksiSchema,
  updateTransaksiSchema,
};
