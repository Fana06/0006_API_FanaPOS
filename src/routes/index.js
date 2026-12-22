const express = require('express');
const authRoutes = require('../modules/auth/auth.routes');
const kategoriRoutes = require('../modules/kategori/kategori.routes');
const produkRoutes = require('../modules/produk/produk.routes');
const transaksiRoutes = require('../modules/transaksi/transaksi.routes');
const keuanganRoutes = require('../modules/keuangan/keuangan.routes');
const laporanRoutes = require('../modules/laporan/laporan.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/kategori', kategoriRoutes);
router.use('/produk', produkRoutes);
router.use('/transaksi', transaksiRoutes);
router.use('/keuangan', keuanganRoutes);
router.use('/laporan', laporanRoutes);

module.exports = router;
