const bcrypt = require('bcryptjs');
const { pool } = require('../src/config/db');

async function seed() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const ownerPasswordHash = await bcrypt.hash('password123', 10);
    const kasirPasswordHash = await bcrypt.hash('password123', 10);

    const ownerRes = await client.query(
      `INSERT INTO users (nama_lengkap, nama_usaha, email, password_hash, role)
       VALUES ($1, $2, $3, $4, 'Pemilik UMKM')
       ON CONFLICT (email) DO UPDATE SET nama_usaha = EXCLUDED.nama_usaha
       RETURNING id_user, email, role`,
      ['Aquilla Owner', 'Warung FanaPOS', 'owner@fanapos.local', ownerPasswordHash]
    );
    const ownerId = ownerRes.rows[0].id_user;

    await client.query(
      `INSERT INTO users (nama_lengkap, nama_usaha, email, password_hash, role, owner_id)
       VALUES ($1, $2, $3, $4, 'Kasir', $5)
       ON CONFLICT (email) DO UPDATE SET role = 'Kasir', owner_id = EXCLUDED.owner_id
       RETURNING id_user, email, role`,
      ['Budi Kasir', 'Warung FanaPOS', 'kasir@fanapos.local', kasirPasswordHash, ownerId]
    );

    const categories = [
      { nama: 'Minuman', deskripsi: 'Minuman dingin dan hangat' },
      { nama: 'Makanan', deskripsi: 'Makanan berat dan cemilan' },
      { nama: 'Sembako', deskripsi: 'Kebutuhan pokok harian' },
    ];

    const categoryMap = new Map();
    for (const cat of categories) {
      const existing = await client.query(
        'SELECT id_kategori FROM kategori WHERE id_user = $1 AND LOWER(nama_kategori) = LOWER($2)',
        [ownerId, cat.nama]
      );
      if (existing.rowCount > 0) {
        categoryMap.set(cat.nama, existing.rows[0].id_kategori);
      } else {
        const inserted = await client.query(
          'INSERT INTO kategori (id_user, nama_kategori, deskripsi) VALUES ($1, $2, $3) RETURNING id_kategori',
          [ownerId, cat.nama, cat.deskripsi]
        );
        categoryMap.set(cat.nama, inserted.rows[0].id_kategori);
      }
    }

    const products = [
      {
        kode: 'MNM-001',
        nama: 'Es Teh Manis',
        kategori: 'Minuman',
        harga: 5000,
        stok: 25,
        satuan: 'cup',
      },
      {
        kode: 'MNM-002',
        nama: 'Kopi Susu Gula Aren',
        kategori: 'Minuman',
        harga: 15000,
        stok: 4,
        satuan: 'cup',
      },
      {
        kode: 'MKN-001',
        nama: 'Nasi Goreng Spesial',
        kategori: 'Makanan',
        harga: 22000,
        stok: 18,
        satuan: 'porsi',
      },
      {
        kode: 'SMB-001',
        nama: 'Beras Premium 5kg',
        kategori: 'Sembako',
        harga: 72000,
        stok: 3,
        satuan: 'karung',
      },
    ];

    for (const p of products) {
      await client.query(
        `INSERT INTO produk (id_user, id_kategori, kode_produk, nama_produk, harga, stok, satuan)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id_user, kode_produk) DO NOTHING`,
        [ownerId, categoryMap.get(p.kategori), p.kode, p.nama, p.harga, p.stok, p.satuan]
      );
    }

    await client.query('COMMIT');
    console.log('Seed FanaPOS selesai (owner@fanapos.local & kasir@fanapos.local / password123).');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Gagal menjalankan seed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
