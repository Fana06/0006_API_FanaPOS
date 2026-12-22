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

router.use(authenticate, authorizeRoles('Pemilik UMKM'));

router.get('/', validate(listTransaksiSchema), transaksiController.list);
router.get('/:id', validate(idParamSchema), transaksiController.getById);
router.post('/', validate(createTransaksiSchema), transaksiController.create);
router.put('/:id', validate(updateTransaksiSchema), transaksiController.update);
router.delete('/:id', validate(idParamSchema), transaksiController.remove);

module.exports = router;
