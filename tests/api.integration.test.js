const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');

process.env.NODE_ENV = 'test';

const app = require('../src/app');
const { pool } = require('../src/config/db');

let server;
let baseUrl;
const createdUserIds = [];

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const json = await res.json();
  return { status: res.status, json };
}

describe('FanaPOS API Integration Tests (SRS v0.2)', () => {
  const suffix = Date.now();
  const user1Email = `owner1_${suffix}@fanapos.test`;
  const user2Email = `owner2_${suffix}@fanapos.test`;
  let accessToken;
  let refreshToken;
  let user2Token;
  let kategoriId;
  let produkId;
  let transaksiId;
  let catatanId;

  before(async () => {
    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (createdUserIds.length > 0) {
      await pool.query('DELETE FROM users WHERE id_user = ANY($1::int[])', [createdUserIds]);
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await pool.end();
  });

  it('GET /api/health returns connected PostgreSQL status', async () => {
    const { status, json } = await api('/api/health');
    assert.equal(status, 200);
    assert.equal(json.success, true);
    assert.equal(json.data.database.connected, true);
  });

  it('REQ-1 & REQ-13: register validates input and prevents duplicate email', async () => {
    const invalid = await api('/api/auth/register', {
      method: 'POST',
      body: { email: 'bukan-email', password: '123' },
    });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.json.success, false);
    assert.ok(Array.isArray(invalid.json.errors));

    const valid = await api('/api/auth/register', {
      method: 'POST',
      body: {
        nama_lengkap: 'Aquilla Test',
        nama_usaha: 'Warung Fana',
        email: user1Email,
        password: 'password123',
      },
    });
    assert.equal(valid.status, 201);
    assert.equal(valid.json.data.role, 'Pemilik UMKM');
    assert.equal(valid.json.data.password_hash, undefined);
    createdUserIds.push(valid.json.data.id_user);

    const dup = await api('/api/auth/register', {
      method: 'POST',
      body: {
        nama_lengkap: 'Aquilla Dup',
        nama_usaha: 'Warung Dup',
        email: user1Email,
        password: 'password123',
      },
    });
    assert.equal(dup.status, 409);
  });

  it('REQ-2 & REQ-3: login, access /me, and refresh token rotation work', async () => {
    const unauth = await api('/api/auth/me');
    assert.equal(unauth.status, 401);

    const login = await api('/api/auth/login', {
      method: 'POST',
      body: { email: user1Email, password: 'password123' },
    });
    assert.equal(login.status, 200);
    assert.ok(login.json.data.access_token);
    assert.ok(login.json.data.refresh_token);

    accessToken = login.json.data.access_token;
    refreshToken = login.json.data.refresh_token;

    const me = await api('/api/auth/me', { token: accessToken });
    assert.equal(me.status, 200);
    assert.equal(me.json.data.email, user1Email);

    const refreshed = await api('/api/auth/refresh', {
      method: 'POST',
      body: { refresh_token: refreshToken },
    });
    assert.equal(refreshed.status, 200);
    assert.ok(refreshed.json.data.access_token);
    assert.notEqual(refreshed.json.data.refresh_token, refreshToken);

    const reuseOld = await api('/api/auth/refresh', {
      method: 'POST',
      body: { refresh_token: refreshToken },
    });
    assert.equal(reuseOld.status, 401);

    accessToken = refreshed.json.data.access_token;
    refreshToken = refreshed.json.data.refresh_token;
  });

  it('REQ-5: kategori CRUDS works and enforces search & uniqueness', async () => {
    const created = await api('/api/kategori', {
      method: 'POST',
      token: accessToken,
      body: { nama_kategori: 'Minuman', deskripsi: 'Aneka minuman dingin' },
    });
    assert.equal(created.status, 201);
    kategoriId = created.json.data.id_kategori;

    const list = await api('/api/kategori?search=Minum', { token: accessToken });
    assert.equal(list.status, 200);
    assert.equal(list.json.data.length, 1);

    const updated = await api(`/api/kategori/${kategoriId}`, {
      method: 'PUT',
      token: accessToken,
      body: { nama_kategori: 'Minuman Segar', deskripsi: 'Updated' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.data.nama_kategori, 'Minuman Segar');
  });

  it('REQ-4: produk CRUDS and stock adjustment work', async () => {
    const created = await api('/api/produk', {
      method: 'POST',
      token: accessToken,
      body: {
        id_kategori: kategoriId,
        kode_produk: 'MNM-001',
        nama_produk: 'Es Teh Manis',
        harga: 5000,
        stok: 10,
        satuan: 'cup',
        gambar_path: '/storage/emulated/0/FanaPOS/es_teh.jpg',
      },
    });
    assert.equal(created.status, 201);
    produkId = created.json.data.id_produk;
    assert.equal(created.json.data.harga, 5000);

    const stokUpd = await api(`/api/produk/${produkId}/stok`, {
      method: 'PATCH',
      token: accessToken,
      body: { perubahan: 5 },
    });
    assert.equal(stokUpd.status, 200);
    assert.equal(stokUpd.json.data.stok, 15);

    const stokNeg = await api(`/api/produk/${produkId}/stok`, {
      method: 'PATCH',
      token: accessToken,
      body: { perubahan: -99 },
    });
    assert.equal(stokNeg.status, 400);

    const delKatConflict = await api(`/api/kategori/${kategoriId}`, {
      method: 'DELETE',
      token: accessToken,
    });
    assert.equal(delKatConflict.status, 409);

    const searched = await api('/api/produk?search=Es%20Teh', { token: accessToken });
    assert.equal(searched.status, 200);
    assert.equal(searched.json.data.length, 1);
  });

  it('REQ-6, REQ-7, REQ-10: atomic transaction validates stock/payment, deducts stock, and logs finance', async () => {
    const overStock = await api('/api/transaksi', {
      method: 'POST',
      token: accessToken,
      body: {
        metode_bayar: 'Tunai',
        jumlah_bayar: 500000,
        items: [{ id_produk: produkId, jumlah: 99 }],
      },
    });
    assert.equal(overStock.status, 400);

    const underPay = await api('/api/transaksi', {
      method: 'POST',
      token: accessToken,
      body: {
        metode_bayar: 'Tunai',
        jumlah_bayar: 5000,
        items: [{ id_produk: produkId, jumlah: 3 }],
      },
    });
    assert.equal(underPay.status, 400);

    const tx = await api('/api/transaksi', {
      method: 'POST',
      token: accessToken,
      body: {
        metode_bayar: 'Tunai',
        jumlah_bayar: 20000,
        items: [{ id_produk: produkId, jumlah: 3 }],
      },
    });
    assert.equal(tx.status, 201);
    assert.equal(tx.json.data.total_harga, 15000);
    assert.equal(tx.json.data.kembalian, 5000);
    assert.equal(tx.json.data.items.length, 1);
    assert.equal(tx.json.data.nama_usaha, 'Warung Fana');
    transaksiId = tx.json.data.id_transaksi;

    const prodAfter = await api(`/api/produk/${produkId}`, { token: accessToken });
    assert.equal(prodAfter.json.data.stok, 12);

    const history = await api(`/api/transaksi?search=${tx.json.data.kode_transaksi}`, {
      token: accessToken,
    });
    assert.equal(history.status, 200);
    assert.equal(history.json.data.length, 1);
  });

  it('REQ-8 & REQ-9: catatan keuangan CRUDS, dashboard, and sales report work', async () => {
    const expense = await api('/api/keuangan', {
      method: 'POST',
      token: accessToken,
      body: {
        jenis: 'pengeluaran',
        jumlah: 4000,
        keterangan: 'Beli es batu',
      },
    });
    assert.equal(expense.status, 201);
    catatanId = expense.json.data.id_catatan;

    const financeList = await api('/api/keuangan', { token: accessToken });
    assert.equal(financeList.status, 200);
    assert.equal(financeList.json.meta.total_pemasukan, 15000);
    assert.equal(financeList.json.meta.total_pengeluaran, 4000);
    assert.equal(financeList.json.meta.saldo_bersih, 11000);

    const dashboard = await api('/api/laporan/dashboard', { token: accessToken });
    assert.equal(dashboard.status, 200);
    assert.equal(dashboard.json.data.transaksi_hari_ini, 1);
    assert.equal(dashboard.json.data.penjualan_hari_ini, 15000);

    const report = await api('/api/laporan/penjualan', { token: accessToken });
    assert.equal(report.status, 200);
    assert.equal(report.json.data.ringkasan.total_penjualan, 15000);
    assert.equal(report.json.data.ringkasan.laba_bersih, 11000);
    assert.equal(report.json.data.produk_terlaris[0].id_produk, produkId);
  });

  it('Bab 5.3: isolates data across different users and handles cancel/delete + logout', async () => {
    const reg2 = await api('/api/auth/register', {
      method: 'POST',
      body: {
        nama_lengkap: 'User Dua',
        nama_usaha: 'Toko Dua',
        email: user2Email,
        password: 'password123',
      },
    });
    createdUserIds.push(reg2.json.data.id_user);

    const login2 = await api('/api/auth/login', {
      method: 'POST',
      body: { email: user2Email, password: 'password123' },
    });
    user2Token = login2.json.data.access_token;

    const forbiddenRead = await api(`/api/produk/${produkId}`, { token: user2Token });
    assert.equal(forbiddenRead.status, 404);

    // Cancel transaction restores stock back to 15
    const canceled = await api(`/api/transaksi/${transaksiId}`, {
      method: 'PUT',
      token: accessToken,
      body: { status: 'dibatalkan' },
    });
    assert.equal(canceled.status, 200);
    assert.equal(canceled.json.data.status, 'dibatalkan');

    const prodRestored = await api(`/api/produk/${produkId}`, { token: accessToken });
    assert.equal(prodRestored.json.data.stok, 15);

    const delTx = await api(`/api/transaksi/${transaksiId}`, {
      method: 'DELETE',
      token: accessToken,
    });
    assert.equal(delTx.status, 200);

    const delNote = await api(`/api/keuangan/${catatanId}`, {
      method: 'DELETE',
      token: accessToken,
    });
    assert.equal(delNote.status, 200);

    const delProd = await api(`/api/produk/${produkId}`, {
      method: 'DELETE',
      token: accessToken,
    });
    assert.equal(delProd.status, 200);

    const delKat = await api(`/api/kategori/${kategoriId}`, {
      method: 'DELETE',
      token: accessToken,
    });
    assert.equal(delKat.status, 200);

    const logoutRes = await api('/api/auth/logout', {
      method: 'POST',
      body: { refresh_token: refreshToken },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutRefresh = await api('/api/auth/refresh', {
      method: 'POST',
      body: { refresh_token: refreshToken },
    });
    assert.equal(afterLogoutRefresh.status, 401);
  });
});
