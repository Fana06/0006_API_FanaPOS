const request = require('supertest');
const app = require('../../src/app');
const { pool } = require('../../src/config/db');

describe('FanaPOS REST API Integration Tests (Jest + Supertest)', () => {
  const suffix = Date.now();
  const ownerEmail = `owner_jest_${suffix}@fanapos.test`;
  const kasirEmail = `kasir_jest_${suffix}@fanapos.test`;
  const createdUserIds = [];

  let ownerToken;
  let ownerRefreshToken;
  let kasirToken;
  let kategoriId;
  let produkId;
  let transaksiId;

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await pool.query('DELETE FROM users WHERE id_user = ANY($1::int[])', [createdUserIds]);
    }
    await pool.end();
  });

  it('GET /api/health returns connected PostgreSQL database status', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database.connected).toBe(true);
  });

  it('GET /api-docs.json and /api-docs serve OpenAPI Swagger documentation', async () => {
    const jsonRes = await request(app).get('/api-docs.json');
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.openapi).toBe('3.0.3');
    expect(jsonRes.body.components.securitySchemes.bearerAuth).toBeDefined();

    const uiRes = await request(app).get('/api-docs/');
    expect(uiRes.status).toBe(200);
    expect(uiRes.text).toContain('Swagger UI');
  });

  it('POST /api/auth/register & login work with bcrypt & JWT', async () => {
    const invalidRes = await request(app).post('/api/auth/register').send({
      email: 'not-an-email',
      password: '123',
    });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.success).toBe(false);

    const ownerReg = await request(app).post('/api/auth/register').send({
      nama_lengkap: 'Owner Jest',
      nama_usaha: 'Toko Jest',
      email: ownerEmail,
      password: 'password123',
    });
    expect(ownerReg.status).toBe(201);
    expect(ownerReg.body.data.role).toBe('Pemilik UMKM');
    createdUserIds.push(ownerReg.body.data.id_user);

    const kasirReg = await request(app).post('/api/auth/register').send({
      nama_lengkap: 'Kasir Jest',
      nama_usaha: 'Toko Jest',
      email: kasirEmail,
      password: 'password123',
      role: 'Kasir',
      owner_email: ownerEmail,
    });
    expect(kasirReg.status).toBe(201);
    expect(kasirReg.body.data.role).toBe('Kasir');
    expect(kasirReg.body.data.owner_id).toBe(ownerReg.body.data.id_user);
    createdUserIds.push(kasirReg.body.data.id_user);

    const ownerLogin = await request(app).post('/api/auth/login').send({
      email: ownerEmail,
      password: 'password123',
    });
    expect(ownerLogin.status).toBe(200);
    ownerToken = ownerLogin.body.data.access_token;
    ownerRefreshToken = ownerLogin.body.data.refresh_token;

    const kasirLogin = await request(app).post('/api/auth/login').send({
      email: kasirEmail,
      password: 'password123',
    });
    expect(kasirLogin.status).toBe(200);
    kasirToken = kasirLogin.body.data.access_token;
  });

  it('RBAC: blocks unauthenticated (401) and restricts Kasir from owner-only endpoints (403)', async () => {
    const unauth = await request(app).get('/api/produk');
    expect(unauth.status).toBe(401);

    const kasirReadProduk = await request(app)
      .get('/api/produk')
      .set('Authorization', `Bearer ${kasirToken}`);
    expect(kasirReadProduk.status).toBe(200);

    const kasirCreateProduk = await request(app)
      .post('/api/produk')
      .set('Authorization', `Bearer ${kasirToken}`)
      .send({ id_kategori: 1, kode_produk: 'X', nama_produk: 'X', harga: 1000, stok: 1 });
    expect(kasirCreateProduk.status).toBe(403);

    const kasirReport = await request(app)
      .get('/api/laporan/dashboard')
      .set('Authorization', `Bearer ${kasirToken}`);
    expect(kasirReport.status).toBe(403);

    const kasirFinance = await request(app)
      .get('/api/keuangan')
      .set('Authorization', `Bearer ${kasirToken}`);
    expect(kasirFinance.status).toBe(403);
  });

  it('CRUDS Kategori, Produk, Transaksi, Keuangan, and Laporan work end-to-end', async () => {
    const katRes = await request(app)
      .post('/api/kategori')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ nama_kategori: 'Makanan', deskripsi: 'Menu makanan' });
    expect(katRes.status).toBe(201);
    kategoriId = katRes.body.data.id_kategori;

    const prodRes = await request(app)
      .post('/api/produk')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        id_kategori: kategoriId,
        kode_produk: 'JST-001',
        nama_produk: 'Roti Bakar',
        harga: 12000,
        stok: 8,
        satuan: 'porsi',
      });
    expect(prodRes.status).toBe(201);
    produkId = prodRes.body.data.id_produk;

    const txRes = await request(app)
      .post('/api/transaksi')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        metode_bayar: 'QRIS',
        jumlah_bayar: 25000,
        items: [{ id_produk: produkId, jumlah: 2 }],
      });
    expect(txRes.status).toBe(201);
    expect(txRes.body.data.total_harga).toBe(24000);
    transaksiId = txRes.body.data.id_transaksi;

    const dashRes = await request(app)
      .get('/api/laporan/dashboard')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.transaksi_hari_ini).toBe(1);

    const searchByProdRes = await request(app)
      .get('/api/transaksi?search=Roti')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(searchByProdRes.status).toBe(200);
    expect(searchByProdRes.body.data.some((t) => t.id_transaksi === transaksiId)).toBe(true);

    const kasirProdList = await request(app)
      .get('/api/produk')
      .set('Authorization', `Bearer ${kasirToken}`);
    expect(kasirProdList.status).toBe(200);
    expect(kasirProdList.body.data.some((p) => p.id_produk === produkId)).toBe(true);

    const kasirTx = await request(app)
      .post('/api/transaksi')
      .set('Authorization', `Bearer ${kasirToken}`)
      .send({
        metode_bayar: 'Tunai',
        jumlah_bayar: 15000,
        items: [{ id_produk: produkId, jumlah: 1 }],
      });
    expect(kasirTx.status).toBe(201);

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refresh_token: ownerRefreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.access_token).toBeTruthy();

    await request(app)
      .delete(`/api/transaksi/${kasirTx.body.data.id_transaksi}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    await request(app)
      .delete(`/api/transaksi/${transaksiId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
  });
});
