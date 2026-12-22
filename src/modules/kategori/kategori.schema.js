const { z } = require('zod');

const idParamSchema = {
  params: z.object({
    id: z.coerce.number().int('ID kategori harus berupa angka').positive('ID kategori tidak valid'),
  }),
};

const listKategoriSchema = {
  query: z.object({
    search: z.string().trim().optional(),
  }),
};

const createKategoriSchema = {
  body: z.object({
    nama_kategori: z
      .string({ required_error: 'Nama kategori wajib diisi' })
      .trim()
      .min(1, 'Nama kategori wajib diisi')
      .max(100, 'Nama kategori maksimal 100 karakter'),
    deskripsi: z.string().trim().optional().nullable(),
  }),
};

const updateKategoriSchema = {
  ...idParamSchema,
  ...createKategoriSchema,
};

module.exports = {
  idParamSchema,
  listKategoriSchema,
  createKategoriSchema,
  updateKategoriSchema,
};
