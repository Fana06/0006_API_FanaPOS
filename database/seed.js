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
       ON CONFLICT (email) DO UPDATE
       SET nama_lengkap = EXCLUDED.nama_lengkap,
           nama_usaha = EXCLUDED.nama_usaha
       RETURNING id_user, email, role`,
      ['Faza Pemilik', 'Toko Faza', 'owner@fanapos.local', ownerPasswordHash]
    );
    const ownerId = ownerRes.rows[0].id_user;

    await client.query(
      `INSERT INTO users (nama_lengkap, nama_usaha, email, password_hash, role, owner_id)
       VALUES ($1, $2, $3, $4, 'Kasir', $5)
       ON CONFLICT (email) DO UPDATE
       SET nama_lengkap = EXCLUDED.nama_lengkap,
           nama_usaha = EXCLUDED.nama_usaha,
           role = 'Kasir',
           owner_id = EXCLUDED.owner_id
       RETURNING id_user, email, role`,
      ['Budi Kasir', 'Toko Faza', 'kasir@fanapos.local', kasirPasswordHash, ownerId]
    );

    const categories = [
      { nama: 'Minuman', deskripsi: 'Minuman dingin dan hangat' },
      { nama: 'Makanan', deskripsi: 'Makanan berat dan cemilan' },
      { nama: 'Sembako', deskripsi: 'Kebutuhan pokok harian' },
      { nama: 'Kebutuhan Harian', deskripsi: 'Perlengkapan mandi dan rumah tangga' },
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
      { kode: 'MNM-001', nama: 'Es Teh Manis', kategori: 'Minuman', harga: 5000, stok: 28, satuan: 'cup' },
      { kode: 'MNM-002', nama: 'Kopi Susu Gula Aren', kategori: 'Minuman', harga: 15000, stok: 4, satuan: 'cup' },
      { kode: 'MKN-001', nama: 'Nasi Goreng Spesial', kategori: 'Makanan', harga: 22000, stok: 18, satuan: 'porsi' },
      { kode: 'MKN-002', nama: 'Roti Bakar Cokelat', kategori: 'Makanan', harga: 14000, stok: 15, satuan: 'porsi' },
      { kode: 'SMB-001', nama: 'Beras Premium 5kg', kategori: 'Sembako', harga: 72000, stok: 3, satuan: 'karung' },
      { kode: 'SMB-002', nama: 'Minyak Goreng 2L', kategori: 'Sembako', harga: 36000, stok: 14, satuan: 'botol' },
      { kode: 'SMB-003', nama: 'Gula Pasir 1kg', kategori: 'Sembako', harga: 17500, stok: 24, satuan: 'bungkus' },
      { kode: 'KBT-001', nama: 'Sabun Mandi Cair', kategori: 'Kebutuhan Harian', harga: 24000, stok: 12, satuan: 'botol' },
      { kode: 'KBT-002', nama: 'Tisu Wajah 250s', kategori: 'Kebutuhan Harian', harga: 12000, stok: 4, satuan: 'pack' },
    ];

    const productMap = new Map();
    for (const p of products) {
      const res = await client.query(
        `INSERT INTO produk (id_user, id_kategori, kode_produk, nama_produk, harga, stok, satuan)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id_user, kode_produk) DO UPDATE
         SET nama_produk = EXCLUDED.nama_produk,
             harga = EXCLUDED.harga
         RETURNING id_produk`,
        [ownerId, categoryMap.get(p.kategori), p.kode, p.nama, p.harga, p.stok, p.satuan]
      );
      productMap.set(p.kode, { idProduk: res.rows[0].id_produk, harga: p.harga });
    }

    // Data dummy transaksi Toko Faza (idempoten berdasarkan kode_transaksi)
    const sampleTransactions = [
      {
        kode: 'TRX-FAZA-001',
        metode: 'Tunai',
        offsetHours: 5,
        items: [
          { kode: 'SMB-001', jumlah: 1 },
          { kode: 'MNM-001', jumlah: 2 },
        ],
      },
      {
        kode: 'TRX-FAZA-002',
        metode: 'QRIS',
        offsetHours: 4,
        items: [
          { kode: 'SMB-002', jumlah: 1 },
          { kode: 'MNM-002', jumlah: 1 },
        ],
      },
      {
        kode: 'TRX-FAZA-003',
        metode: 'Tunai',
        offsetHours: 2,
        items: [
          { kode: 'MKN-001', jumlah: 2 },
        ],
      },
      {
        kode: 'TRX-FAZA-004',
        metode: 'Transfer',
        offsetHours: 1,
        items: [
          { kode: 'SMB-003', jumlah: 2 },
          { kode: 'KBT-001', jumlah: 1 },
          { kode: 'MKN-002', jumlah: 1 },
          { kode: 'MNM-001', jumlah: 2 },
        ],
      },
    ];

    for (const trx of sampleTransactions) {
      const existingTrx = await client.query(
        'SELECT id_transaksi FROM transaksi WHERE kode_transaksi = $1',
        [trx.kode]
      );
      if (existingTrx.rowCount > 0) continue;

      let totalHarga = 0;
      const lineItems = trx.items.map((item) => {
        const prod = productMap.get(item.kode);
        const subtotal = prod.harga * item.jumlah;
        totalHarga += subtotal;
        return { idProduk: prod.idProduk, jumlah: item.jumlah, hargaSatuan: prod.harga, subtotal };
      });

      const trxRes = await client.query(
        `INSERT INTO transaksi (id_user, kode_transaksi, tanggal, total_harga, metode_bayar, status)
         VALUES ($1, $2, CURRENT_TIMESTAMP - ($3 || ' hours')::interval, $4, $5, 'selesai')
         RETURNING id_transaksi`,
        [ownerId, trx.kode, String(trx.offsetHours), totalHarga, trx.metode]
      );
      const idTransaksi = trxRes.rows[0].id_transaksi;

      for (const li of lineItems) {
        await client.query(
          `INSERT INTO detail_transaksi (id_transaksi, id_produk, jumlah, harga_satuan, subtotal)
           VALUES ($1, $2, $3, $4, $5)`,
          [idTransaksi, li.idProduk, li.jumlah, li.hargaSatuan, li.subtotal]
        );
      }

      await client.query(
        `INSERT INTO catatan_keuangan (id_user, id_transaksi, jenis, jumlah, keterangan, tanggal)
         VALUES ($1, $2, 'pemasukan', $3, $4, CURRENT_DATE)`,
        [ownerId, idTransaksi, totalHarga, `Penjualan ${trx.kode} (${trx.metode})`]
      );
    }

    // Data dummy pengeluaran operasional Toko Faza (idempoten berdasarkan keterangan)
    const sampleExpenses = [
      { jumlah: 35000, keterangan: 'Belanja kantong plastik & kemasan Toko Faza' },
      { jumlah: 75000, keterangan: 'Bayar listrik & air Toko Faza' },
      { jumlah: 25000, keterangan: 'Isi ulang galon & es batu Toko Faza' },
    ];

    for (const exp of sampleExpenses) {
      const existingExp = await client.query(
        `SELECT id_catatan FROM catatan_keuangan
         WHERE id_user = $1 AND jenis = 'pengeluaran' AND keterangan = $2`,
        [ownerId, exp.keterangan]
      );
      if (existingExp.rowCount === 0) {
        await client.query(
          `INSERT INTO catatan_keuangan (id_user, jenis, jumlah, keterangan, tanggal)
           VALUES ($1, 'pengeluaran', $2, $3, CURRENT_DATE)`,
          [ownerId, exp.jumlah, exp.keterangan]
        );
      }
    }

    await client.query('COMMIT');
    console.log('Seed Toko Faza selesai (owner@fanapos.local & kasir@fanapos.local / password123).');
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
