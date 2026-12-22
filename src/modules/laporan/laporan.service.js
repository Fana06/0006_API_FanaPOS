const { pool } = require('../../config/db');

/**
 * Retrieves dashboard operational summary for the authenticated UMKM owner (REQ-9).
 */
async function getDashboard(userId) {
  const [todaySalesRes, productCountRes, lowStockRes, monthFinanceRes, recentTxRes] =
    await Promise.all([
      pool.query(
        `SELECT COUNT(*) AS transaksi_hari_ini,
                COALESCE(SUM(total_harga), 0) AS penjualan_hari_ini
         FROM transaksi
         WHERE id_user = $1 AND status = 'selesai' AND tanggal::date = CURRENT_DATE`,
        [userId]
      ),
      pool.query('SELECT COUNT(*) AS total_produk FROM produk WHERE id_user = $1', [userId]),
      pool.query(
        `SELECT id_produk, kode_produk, nama_produk, stok, satuan
         FROM produk
         WHERE id_user = $1 AND stok <= 5
         ORDER BY stok ASC, nama_produk ASC
         LIMIT 10`,
        [userId]
      ),
      pool.query(
        `SELECT
           COALESCE(SUM(CASE WHEN jenis = 'pemasukan' THEN jumlah ELSE 0 END), 0) AS pemasukan_bulan_ini,
           COALESCE(SUM(CASE WHEN jenis = 'pengeluaran' THEN jumlah ELSE 0 END), 0) AS pengeluaran_bulan_ini
         FROM catatan_keuangan
         WHERE id_user = $1 AND DATE_TRUNC('month', tanggal) = DATE_TRUNC('month', CURRENT_DATE)`,
        [userId]
      ),
      pool.query(
        `SELECT id_transaksi, kode_transaksi, tanggal, total_harga, metode_bayar, status
         FROM transaksi
         WHERE id_user = $1
         ORDER BY tanggal DESC, id_transaksi DESC
         LIMIT 5`,
        [userId]
      ),
    ]);

  const finance = monthFinanceRes.rows[0];
  const pemasukan = Number(finance.pemasukan_bulan_ini || 0);
  const pengeluaran = Number(finance.pengeluaran_bulan_ini || 0);

  return {
    transaksi_hari_ini: todaySalesRes.rows[0].transaksi_hari_ini,
    penjualan_hari_ini: todaySalesRes.rows[0].penjualan_hari_ini,
    total_produk: productCountRes.rows[0].total_produk,
    jumlah_stok_menipis: lowStockRes.rowCount,
    produk_stok_menipis: lowStockRes.rows,
    pemasukan_bulan_ini: pemasukan,
    pengeluaran_bulan_ini: pengeluaran,
    laba_bulan_ini: Number((pemasukan - pengeluaran).toFixed(2)),
    transaksi_terbaru: recentTxRes.rows,
  };
}

/**
 * Generates sales and financial summary report by optional date range (REQ-9).
 */
async function getSalesReport(userId, { start_date, end_date } = {}) {
  const txParams = [userId];
  let txDateFilter = '';

  const financeParams = [userId];
  let financeDateFilter = '';

  if (start_date) {
    txParams.push(start_date);
    txDateFilter += ` AND t.tanggal::date >= $${txParams.length}::date`;
    financeParams.push(start_date);
    financeDateFilter += ` AND tanggal >= $${financeParams.length}::date`;
  }

  if (end_date) {
    txParams.push(end_date);
    txDateFilter += ` AND t.tanggal::date <= $${txParams.length}::date`;
    financeParams.push(end_date);
    financeDateFilter += ` AND tanggal <= $${financeParams.length}::date`;
  }

  const [summaryRes, byMethodRes, dailyRes, topProductsRes, financeRes] = await Promise.all([
    pool.query(
      `SELECT COUNT(*) AS jumlah_transaksi,
              COALESCE(SUM(t.total_harga), 0) AS total_penjualan,
              COALESCE(AVG(t.total_harga), 0) AS rata_rata_transaksi
       FROM transaksi t
       WHERE t.id_user = $1 AND t.status = 'selesai' ${txDateFilter}`,
      txParams
    ),
    pool.query(
      `SELECT t.metode_bayar,
              COUNT(*) AS jumlah_transaksi,
              COALESCE(SUM(t.total_harga), 0) AS total_penjualan
       FROM transaksi t
       WHERE t.id_user = $1 AND t.status = 'selesai' ${txDateFilter}
       GROUP BY t.metode_bayar
       ORDER BY total_penjualan DESC`,
      txParams
    ),
    pool.query(
      `SELECT TO_CHAR(t.tanggal::date, 'YYYY-MM-DD') AS tanggal,
              COUNT(*) AS jumlah_transaksi,
              COALESCE(SUM(t.total_harga), 0) AS total_penjualan
       FROM transaksi t
       WHERE t.id_user = $1 AND t.status = 'selesai' ${txDateFilter}
       GROUP BY t.tanggal::date
       ORDER BY t.tanggal::date DESC`,
      txParams
    ),
    pool.query(
      `SELECT p.id_produk, p.kode_produk, p.nama_produk, p.satuan,
              SUM(dt.jumlah) AS total_terjual,
              SUM(dt.subtotal) AS total_pendapatan
       FROM detail_transaksi dt
       JOIN transaksi t ON t.id_transaksi = dt.id_transaksi
       JOIN produk p ON p.id_produk = dt.id_produk
       WHERE t.id_user = $1 AND t.status = 'selesai' ${txDateFilter}
       GROUP BY p.id_produk, p.kode_produk, p.nama_produk, p.satuan
       ORDER BY total_terjual DESC, total_pendapatan DESC
       LIMIT 10`,
      txParams
    ),
    pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN jenis = 'pemasukan' THEN jumlah ELSE 0 END), 0) AS total_pemasukan,
         COALESCE(SUM(CASE WHEN jenis = 'pengeluaran' THEN jumlah ELSE 0 END), 0) AS total_pengeluaran
       FROM catatan_keuangan
       WHERE id_user = $1 ${financeDateFilter}`,
      financeParams
    ),
  ]);

  const txSummary = summaryRes.rows[0];
  const financeSummary = financeRes.rows[0];
  const totalPemasukan = Number(financeSummary.total_pemasukan || 0);
  const totalPengeluaran = Number(financeSummary.total_pengeluaran || 0);

  return {
    periode: {
      start_date: start_date || null,
      end_date: end_date || null,
    },
    ringkasan: {
      jumlah_transaksi: txSummary.jumlah_transaksi,
      total_penjualan: Number(txSummary.total_penjualan || 0),
      rata_rata_transaksi: Number(Number(txSummary.rata_rata_transaksi || 0).toFixed(2)),
      total_pemasukan: totalPemasukan,
      total_pengeluaran: totalPengeluaran,
      laba_bersih: Number((totalPemasukan - totalPengeluaran).toFixed(2)),
    },
    metode_bayar: byMethodRes.rows,
    penjualan_harian: dailyRes.rows,
    produk_terlaris: topProductsRes.rows,
  };
}

module.exports = {
  getDashboard,
  getSalesReport,
};
