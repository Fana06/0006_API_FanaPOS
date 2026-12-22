# FanaPOS REST API (`0006_API_FanaPOS`)

Backend REST API untuk aplikasi kasir digital **FanaPOS** (Pengelolaan UMKM Berbasis Android), dibangun menggunakan **Node.js**, **Express.js**, dan **PostgreSQL** sesuai dokumen *Software Requirement Specification (SRS) v0.2*.

## Arsitektur & Teknologi
- **Runtime & Framework**: Node.js + Express.js (REST API JSON)
- **Database**: PostgreSQL (`pg` / node-postgres, skema 7 tabel SRS)
- **Autentikasi**: JWT Access Token & Refresh Token (`jsonwebtoken`, `bcryptjs`)
- **Validasi**: `zod`
- **Keamanan**: `helmet`, `cors`

## Struktur Project
```text
├── database/
│   ├── schema.sql          # DDL 7 tabel SRS (users, refresh_tokens, kategori, produk, transaksi, detail_transaksi, catatan_keuangan)
│   └── migrate.js          # Script migrasi skema ke PostgreSQL
├── src/
│   ├── config/             # Konfigurasi environment & PostgreSQL Pool
│   ├── middlewares/        # JWT auth, role guard, dan validasi Zod
│   ├── modules/            # auth, kategori, produk, transaksi, keuangan, laporan
│   ├── routes/             # Registrasi seluruh router /api
│   ├── utils/              # Standardized response, error classes, asyncHandler
│   ├── app.js              # Konfigurasi Express & global error handler
│   └── server.js           # Entry point HTTP server
└── tests/
    └── api.integration.test.js
```

## Cara Menjalankan Secara Lokal
1. Salin `.env.example` menjadi `.env` dan sesuaikan `DATABASE_URL` serta JWT secrets:
   ```bash
   cp .env.example .env
   ```
2. Install dependensi:
   ```bash
   npm install
   ```
3. Jalankan migrasi tabel ke database PostgreSQL:
   ```bash
   npm run db:migrate
   ```
4. Jalankan server:
   ```bash
   npm run dev
   ```
5. Jalankan integration test:
   ```bash
   npm test
   ```

## Daftar Endpoint Utama
| Modul | Method & Path | Keterangan |
|---|---|---|
| Health | `GET /api/health` | Cek status API & koneksi PostgreSQL |
| Auth | `POST /api/auth/register` | Registrasi akun Pemilik UMKM (`REQ-1`) |
| Auth | `POST /api/auth/login` | Login & terbitkan Access + Refresh Token (`REQ-2`) |
| Auth | `POST /api/auth/refresh` | Rotasi Refresh Token (`REQ-2`) |
| Auth | `POST /api/auth/logout` | Cabut Refresh Token |
| Auth | `GET /api/auth/me` | Profil pengguna terautentikasi |
| Kategori | `GET/POST /api/kategori` | List (search) & tambah kategori (`REQ-5`) |
| Kategori | `GET/PUT/DELETE /api/kategori/:id` | Detail, ubah, hapus kategori |
| Produk | `GET/POST /api/produk` | List (search, filter kategori, stok rendah) & tambah produk (`REQ-4`) |
| Produk | `GET/PUT/DELETE /api/produk/:id` | Detail, ubah, hapus produk |
| Produk | `PATCH /api/produk/:id/stok` | Penyesuaian stok produk |
| Transaksi | `GET/POST /api/transaksi` | Riwayat (search/filter) & buat transaksi atomik (`REQ-6`, `REQ-7`, `REQ-10`) |
| Transaksi | `GET/PUT/DELETE /api/transaksi/:id` | Detail (untuk nota PDF), ubah status, hapus transaksi |
| Keuangan | `GET/POST /api/keuangan` | List (search/filter + ringkasan) & catat pemasukan/pengeluaran (`REQ-8`) |
| Keuangan | `GET/PUT/DELETE /api/keuangan/:id` | Detail, ubah, hapus catatan keuangan |
| Laporan | `GET /api/laporan/dashboard` | Ringkasan dashboard UMKM (`REQ-9`) |
| Laporan | `GET /api/laporan/penjualan` | Laporan penjualan, metode bayar, harian, & produk terlaris (`REQ-9`) |
