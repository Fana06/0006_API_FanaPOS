const { pool } = require('../../config/db');

async function fetchDashboardAggregates(userId) {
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

  return {
    todaySales: todaySalesRes.rows[0],
    productCount: productCountRes.rows[0],
    lowStockRows: lowStockRes.rows,
    lowStockCount: lowStockRes.rowCount,
    monthFinance: monthFinanceRes.rows[0],
    recentTransactions: recentTxRes.rows,
  };
}

async function fetchSalesReportAggregates(userId, { start_date, end_date } = {}) {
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

  return {
    txSummary: summaryRes.rows[0],
    byMethod: byMethodRes.rows,
    daily: dailyRes.rows,
    topProducts: topProductsRes.rows,
    financeSummary: financeRes.rows[0],
  };
}

module.exports = {
  fetchDashboardAggregates,
  fetchSalesReportAggregates,
};
