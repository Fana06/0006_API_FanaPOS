const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'FanaPOS REST API (PWS & PAM Final Project)',
    version: '1.0.0',
    description:
      'Dokumentasi resmi RESTful API FanaPOS (Node.js, Express.js, PostgreSQL) dengan autentikasi JWT Access/Refresh Token, RBAC (Pemilik UMKM & Kasir), dan layered architecture.',
  },
  servers: [
    { url: 'http://localhost:3001', description: 'Local Development Server' },
    { url: 'https://fana.tail1072f2.ts.net:8443', description: 'VPS Tailscale Serve' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Masukkan JWT Access Token dari endpoint /api/auth/login',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validasi gagal' },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string' },
                message: { type: 'string' },
              },
            },
          },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['nama_lengkap', 'nama_usaha', 'email', 'password'],
        properties: {
          nama_lengkap: { type: 'string', example: 'Aquilla Faza' },
          nama_usaha: { type: 'string', example: 'Warung FanaPOS' },
          email: { type: 'string', format: 'email', example: 'owner@fanapos.local' },
          password: { type: 'string', minLength: 6, example: 'password123' },
          role: {
            type: 'string',
            enum: ['Pemilik UMKM', 'Kasir'],
            default: 'Pemilik UMKM',
          },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'owner@fanapos.local' },
          password: { type: 'string', example: 'password123' },
        },
      },
      RefreshRequest: {
        type: 'object',
        required: ['refresh_token'],
        properties: {
          refresh_token: { type: 'string' },
        },
      },
      KategoriRequest: {
        type: 'object',
        required: ['nama_kategori'],
        properties: {
          nama_kategori: { type: 'string', example: 'Minuman' },
          deskripsi: { type: 'string', example: 'Aneka minuman dingin dan hangat' },
        },
      },
      ProdukRequest: {
        type: 'object',
        required: ['id_kategori', 'kode_produk', 'nama_produk', 'harga', 'stok'],
        properties: {
          id_kategori: { type: 'integer', example: 1 },
          kode_produk: { type: 'string', example: 'MNM-001' },
          nama_produk: { type: 'string', example: 'Es Teh Manis' },
          harga: { type: 'number', example: 5000 },
          stok: { type: 'integer', example: 20 },
          satuan: { type: 'string', example: 'cup' },
          gambar_path: { type: 'string', nullable: true },
        },
      },
      UpdateStokRequest: {
        type: 'object',
        properties: {
          stok: { type: 'integer', example: 30 },
          perubahan: { type: 'integer', example: 5 },
        },
      },
      TransaksiRequest: {
        type: 'object',
        required: ['metode_bayar', 'items'],
        properties: {
          metode_bayar: { type: 'string', example: 'QRIS' },
          jumlah_bayar: { type: 'number', example: 50000 },
          items: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id_produk', 'jumlah'],
              properties: {
                id_produk: { type: 'integer', example: 1 },
                jumlah: { type: 'integer', example: 2 },
              },
            },
          },
        },
      },
      KeuanganRequest: {
        type: 'object',
        required: ['jenis', 'jumlah', 'keterangan'],
        properties: {
          id_transaksi: { type: 'integer', nullable: true },
          jenis: { type: 'string', enum: ['pemasukan', 'pengeluaran'], example: 'pengeluaran' },
          jumlah: { type: 'number', example: 25000 },
          keterangan: { type: 'string', example: 'Beli bahan baku gula' },
          tanggal: { type: 'string', format: 'date', example: '2026-12-25' },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Cek status API & koneksi PostgreSQL',
        responses: {
          200: { description: 'Layanan dan database terhubung' },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Registrasi akun Pemilik UMKM atau Kasir',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } },
          },
        },
        responses: {
          201: { description: 'Registrasi berhasil' },
          400: { description: 'Validasi gagal', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          409: { description: 'Email sudah terdaftar' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login & terbitkan JWT Access + Refresh Token',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } },
          },
        },
        responses: {
          200: { description: 'Login berhasil' },
          401: { description: 'Kredensial salah' },
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotasi Refresh Token untuk Access Token baru',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/RefreshRequest' } },
          },
        },
        responses: { 200: { description: 'Token diperbarui' }, 401: { description: 'Refresh token tidak valid/dicabut' } },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke Refresh Token',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/RefreshRequest' } },
          },
        },
        responses: { 200: { description: 'Logout berhasil' } },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Profil user yang sedang login',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Profil ditemukan' }, 401: { description: 'Unauthorized' } },
      },
    },
    '/api/kategori': {
      get: {
        tags: ['Kategori'],
        summary: 'Daftar kategori (Pemilik UMKM & Kasir)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'search', in: 'query', schema: { type: 'string' } }],
        responses: { 200: { description: 'Daftar kategori' }, 401: { description: 'Unauthorized' } },
      },
      post: {
        tags: ['Kategori'],
        summary: 'Tambah kategori (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/KategoriRequest' } } },
        },
        responses: { 201: { description: 'Kategori dibuat' }, 403: { description: 'Forbidden untuk Kasir' }, 409: { description: 'Duplikat kategori' } },
      },
    },
    '/api/kategori/{id}': {
      get: {
        tags: ['Kategori'],
        summary: 'Detail kategori berdasarkan ID',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail kategori' }, 404: { description: 'Tidak ditemukan' } },
      },
      put: {
        tags: ['Kategori'],
        summary: 'Ubah kategori (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/KategoriRequest' } } },
        },
        responses: { 200: { description: 'Kategori diperbarui' }, 403: { description: 'Forbidden' } },
      },
      delete: {
        tags: ['Kategori'],
        summary: 'Hapus kategori (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Kategori dihapus' }, 403: { description: 'Forbidden' }, 409: { description: 'Masih dipakai produk' } },
      },
    },
    '/api/produk': {
      get: {
        tags: ['Produk'],
        summary: 'Daftar produk (Pemilik UMKM & Kasir)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'id_kategori', in: 'query', schema: { type: 'integer' } },
          { name: 'stok_rendah', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: { 200: { description: 'Daftar produk' } },
      },
      post: {
        tags: ['Produk'],
        summary: 'Tambah produk baru (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProdukRequest' } } },
        },
        responses: { 201: { description: 'Produk dibuat' }, 403: { description: 'Forbidden untuk Kasir' } },
      },
    },
    '/api/produk/{id}': {
      get: {
        tags: ['Produk'],
        summary: 'Detail produk',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail produk' }, 404: { description: 'Tidak ditemukan' } },
      },
      put: {
        tags: ['Produk'],
        summary: 'Ubah produk (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProdukRequest' } } },
        },
        responses: { 200: { description: 'Produk diperbarui' }, 403: { description: 'Forbidden' } },
      },
      delete: {
        tags: ['Produk'],
        summary: 'Hapus produk (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Produk dihapus' }, 403: { description: 'Forbidden' } },
      },
    },
    '/api/produk/{id}/stok': {
      patch: {
        tags: ['Produk'],
        summary: 'Penyesuaian stok produk (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateStokRequest' } } },
        },
        responses: { 200: { description: 'Stok diperbarui' }, 400: { description: 'Stok negatif' }, 403: { description: 'Forbidden' } },
      },
    },
    '/api/transaksi': {
      get: {
        tags: ['Transaksi'],
        summary: 'Riwayat transaksi (Pemilik UMKM & Kasir)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Daftar transaksi' } },
      },
      post: {
        tags: ['Transaksi'],
        summary: 'Buat transaksi kasir atomik (Pemilik UMKM & Kasir)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/TransaksiRequest' } } },
        },
        responses: { 201: { description: 'Transaksi dibuat & stok berkurang' }, 400: { description: 'Stok/bayar kurang' } },
      },
    },
    '/api/transaksi/{id}': {
      get: {
        tags: ['Transaksi'],
        summary: 'Detail transaksi & item nota',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail transaksi' } },
      },
      put: {
        tags: ['Transaksi'],
        summary: 'Ubah status/metode bayar transaksi (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Transaksi diperbarui' }, 403: { description: 'Forbidden' } },
      },
      delete: {
        tags: ['Transaksi'],
        summary: 'Hapus transaksi & pulihkan stok (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Transaksi dihapus' }, 403: { description: 'Forbidden' } },
      },
    },
    '/api/keuangan': {
      get: {
        tags: ['Keuangan'],
        summary: 'Daftar & ringkasan catatan keuangan (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Daftar catatan keuangan' }, 403: { description: 'Forbidden untuk Kasir' } },
      },
      post: {
        tags: ['Keuangan'],
        summary: 'Catat pemasukan atau pengeluaran (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/KeuanganRequest' } } },
        },
        responses: { 201: { description: 'Catatan keuangan tersimpan' }, 403: { description: 'Forbidden' } },
      },
    },
    '/api/keuangan/{id}': {
      get: {
        tags: ['Keuangan'],
        summary: 'Detail catatan keuangan',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail catatan' }, 403: { description: 'Forbidden' } },
      },
      put: {
        tags: ['Keuangan'],
        summary: 'Ubah catatan keuangan',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Catatan diperbarui' } },
      },
      delete: {
        tags: ['Keuangan'],
        summary: 'Hapus catatan keuangan',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Catatan dihapus' } },
      },
    },
    '/api/laporan/dashboard': {
      get: {
        tags: ['Laporan'],
        summary: 'Ringkasan dashboard UMKM (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Ringkasan operasional' }, 403: { description: 'Forbidden untuk Kasir' } },
      },
    },
    '/api/laporan/penjualan': {
      get: {
        tags: ['Laporan'],
        summary: 'Laporan penjualan, metode bayar, dan produk terlaris (Khusus Pemilik UMKM)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'start_date', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'end_date', in: 'query', schema: { type: 'string', format: 'date' } },
        ],
        responses: { 200: { description: 'Laporan penjualan' }, 403: { description: 'Forbidden untuk Kasir' } },
      },
    },
  },
};

module.exports = openApiSpec;
