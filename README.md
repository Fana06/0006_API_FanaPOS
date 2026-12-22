# FanaPOS REST API (`0006_API_FanaPOS`)

Backend REST API untuk aplikasi kasir digital **FanaPOS** (Pengelolaan UMKM Berbasis Android), dibangun menggunakan **Node.js**, **Express.js**, dan **PostgreSQL Cloud** sesuai dokumen *Software Requirement Specification (SRS) v0.2*.

## Arsitektur & Teknologi
- **Runtime & Framework**: Node.js + Express.js (REST API JSON)
- **Database**: PostgreSQL Cloud (`pg` / node-postgres)
- **Autentikasi**: JWT Access Token & Refresh Token (`jsonwebtoken`, `bcryptjs`)
- **Validasi**: `zod`
- **Keamanan**: `helmet`, `cors`

## Struktur Project (Tahap Awal)
```text
src/
├── config/
│   ├── db.js       # Konfigurasi pg.Pool untuk PostgreSQL Cloud
│   └── env.js      # Loader variabel lingkungan
├── app.js          # Konfigurasi Express, middleware, dan healthcheck
└── server.js       # Entry point HTTP server
```

## Cara Menjalankan Secara Lokal
1. Salin file `.env.example` menjadi `.env`, lalu isi kredensial `DATABASE_URL` dan JWT secrets:
   ```bash
   cp .env.example .env
   ```
2. Install dependensi:
   ```bash
   npm install
   ```
3. Jalankan server development:
   ```bash
   npm run dev
   ```
4. Uji endpoint healthcheck:
   - `GET http://localhost:3000/api/health`
