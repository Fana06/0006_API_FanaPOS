-- FanaPOS Database Schema (PostgreSQL)
-- Mengacu pada SRS v0.2 Bab 6 & Appendix C (Kamus Data)

CREATE TABLE IF NOT EXISTS users (
  id_user SERIAL PRIMARY KEY,
  nama_lengkap VARCHAR(100) NOT NULL,
  nama_usaha VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'Pemilik UMKM',
  owner_id INTEGER NULL REFERENCES users(id_user) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS owner_id INTEGER NULL REFERENCES users(id_user) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id_token SERIAL PRIMARY KEY,
  id_user INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS kategori (
  id_kategori SERIAL PRIMARY KEY,
  id_user INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  nama_kategori VARCHAR(100) NOT NULL,
  deskripsi TEXT
);

CREATE TABLE IF NOT EXISTS produk (
  id_produk SERIAL PRIMARY KEY,
  id_user INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  id_kategori INTEGER NOT NULL REFERENCES kategori(id_kategori) ON DELETE RESTRICT,
  kode_produk VARCHAR(50) NOT NULL,
  nama_produk VARCHAR(150) NOT NULL,
  harga NUMERIC(12, 2) NOT NULL CHECK (harga >= 0),
  stok INTEGER NOT NULL DEFAULT 0 CHECK (stok >= 0),
  satuan VARCHAR(30) NOT NULL DEFAULT 'pcs',
  gambar_path VARCHAR(255),
  CONSTRAINT uq_produk_user_kode UNIQUE (id_user, kode_produk)
);

CREATE TABLE IF NOT EXISTS transaksi (
  id_transaksi SERIAL PRIMARY KEY,
  id_user INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  kode_transaksi VARCHAR(50) NOT NULL UNIQUE,
  tanggal TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  total_harga NUMERIC(12, 2) NOT NULL CHECK (total_harga >= 0),
  metode_bayar VARCHAR(50) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'selesai'
);

CREATE TABLE IF NOT EXISTS detail_transaksi (
  id_detail SERIAL PRIMARY KEY,
  id_transaksi INTEGER NOT NULL REFERENCES transaksi(id_transaksi) ON DELETE CASCADE,
  id_produk INTEGER NOT NULL REFERENCES produk(id_produk) ON DELETE RESTRICT,
  jumlah INTEGER NOT NULL CHECK (jumlah > 0),
  harga_satuan NUMERIC(12, 2) NOT NULL CHECK (harga_satuan >= 0),
  subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0)
);

CREATE TABLE IF NOT EXISTS catatan_keuangan (
  id_catatan SERIAL PRIMARY KEY,
  id_user INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  id_transaksi INTEGER NULL REFERENCES transaksi(id_transaksi) ON DELETE SET NULL,
  jenis VARCHAR(20) NOT NULL CHECK (jenis IN ('pemasukan', 'pengeluaran')),
  jumlah NUMERIC(12, 2) NOT NULL CHECK (jumlah > 0),
  keterangan VARCHAR(255) NOT NULL,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE
);

-- Indexes untuk performa pencarian & filter CRUDS/Laporan
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(id_user);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_hash ON refresh_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_kategori_user ON kategori(id_user);
CREATE UNIQUE INDEX IF NOT EXISTS uq_kategori_user_nama ON kategori(id_user, LOWER(nama_kategori));
CREATE INDEX IF NOT EXISTS idx_produk_user_kategori ON produk(id_user, id_kategori);
CREATE INDEX IF NOT EXISTS idx_transaksi_user_tanggal ON transaksi(id_user, tanggal DESC);
CREATE INDEX IF NOT EXISTS idx_detail_transaksi_trx ON detail_transaksi(id_transaksi);
CREATE INDEX IF NOT EXISTS idx_catatan_keuangan_user_tanggal ON catatan_keuangan(id_user, tanggal DESC);
