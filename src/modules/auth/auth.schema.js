const { z } = require('zod');

const registerSchema = {
  body: z.object({
    nama_lengkap: z
      .string({ required_error: 'Nama lengkap wajib diisi' })
      .trim()
      .min(2, 'Nama lengkap minimal 2 karakter')
      .max(100, 'Nama lengkap maksimal 100 karakter'),
    nama_usaha: z
      .string({ required_error: 'Nama usaha wajib diisi' })
      .trim()
      .min(2, 'Nama usaha minimal 2 karakter')
      .max(100, 'Nama usaha maksimal 100 karakter'),
    email: z
      .string({ required_error: 'Email wajib diisi' })
      .trim()
      .toLowerCase()
      .email('Format email tidak valid')
      .max(150, 'Email maksimal 150 karakter'),
    password: z
      .string({ required_error: 'Password wajib diisi' })
      .min(6, 'Password minimal 6 karakter')
      .max(100, 'Password maksimal 100 karakter'),
    role: z.enum(['Pemilik UMKM', 'Kasir']).optional().default('Pemilik UMKM'),
    owner_email: z.string().trim().toLowerCase().email('Format email pemilik tidak valid').optional(),
  }),
};

const loginSchema = {
  body: z.object({
    email: z
      .string({ required_error: 'Email wajib diisi' })
      .trim()
      .toLowerCase()
      .email('Format email tidak valid'),
    password: z
      .string({ required_error: 'Password wajib diisi' })
      .min(1, 'Password wajib diisi'),
  }),
};

const refreshTokenSchema = {
  body: z.object({
    refresh_token: z
      .string({ required_error: 'Refresh token wajib diisi' })
      .min(1, 'Refresh token wajib diisi'),
  }),
};

module.exports = {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
};
