const laporanRepository = require('./laporan.repository');

/**
 * Retrieves dashboard operational summary for the authenticated UMKM owner (REQ-9).
 */
async function getDashboard(userId) {
  const {
    todaySales,
    productCount,
    lowStockRows,
    lowStockCount,
    monthFinance,
    recentTransactions,
  } = await laporanRepository.fetchDashboardAggregates(userId);

  const pemasukan = Number(monthFinance.pemasukan_bulan_ini || 0);
  const pengeluaran = Number(monthFinance.pengeluaran_bulan_ini || 0);

  return {
    transaksi_hari_ini: todaySales.transaksi_hari_ini,
    penjualan_hari_ini: todaySales.penjualan_hari_ini,
    total_produk: productCount.total_produk,
    jumlah_stok_menipis: lowStockCount,
    produk_stok_menipis: lowStockRows,
    pemasukan_bulan_ini: pemasukan,
    pengeluaran_bulan_ini: pengeluaran,
    laba_bulan_ini: Number((pemasukan - pengeluaran).toFixed(2)),
    transaksi_terbaru: recentTransactions,
  };
}

/**
 * Generates sales and financial summary report by optional date range (REQ-9).
 */
async function getSalesReport(userId, { start_date, end_date } = {}) {
  const { txSummary, byMethod, daily, topProducts, financeSummary } =
    await laporanRepository.fetchSalesReportAggregates(userId, { start_date, end_date });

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
    metode_bayar: byMethod,
    penjualan_harian: daily,
    produk_terlaris: topProducts,
  };
}

module.exports = {
  getDashboard,
  getSalesReport,
};
