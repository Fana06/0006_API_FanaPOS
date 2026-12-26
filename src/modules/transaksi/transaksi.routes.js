const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { authenticate, authorizeRoles } = require('../../middlewares/auth.middleware');
const {
  idParamSchema,
  listTransaksiSchema,
  createTransaksiSchema,
  updateTransaksiSchema,
} = require('./transaksi.schema');
const transaksiController = require('./transaksi.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', authorizeRoles('Pemilik UMKM', 'Kasir'), validate(listTransaksiSchema), transaksiController.list);
router.get('/:id', authorizeRoles('Pemilik UMKM', 'Kasir'), validate(idParamSchema), transaksiController.getById);
router.post('/', authorizeRoles('Pemilik UMKM', 'Kasir'), validate(createTransaksiSchema), transaksiController.create);
router.put('/:id', authorizeRoles('Pemilik UMKM'), validate(updateTransaksiSchema), transaksiController.update);
router.delete('/:id', authorizeRoles('Pemilik UMKM'), validate(idParamSchema), transaksiController.remove);

module.exports = router;
