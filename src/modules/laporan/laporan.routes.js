const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { authenticate, authorizeRoles } = require('../../middlewares/auth.middleware');
const { reportRangeSchema } = require('./laporan.schema');
const laporanController = require('./laporan.controller');

const router = express.Router();

router.use(authenticate, authorizeRoles('Pemilik UMKM'));

router.get('/dashboard', laporanController.dashboard);
router.get('/penjualan', validate(reportRangeSchema), laporanController.penjualan);

module.exports = router;
