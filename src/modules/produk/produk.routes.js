const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { authenticate, authorizeRoles } = require('../../middlewares/auth.middleware');
const {
  idParamSchema,
  listProdukSchema,
  createProdukSchema,
  updateProdukSchema,
  updateStokSchema,
} = require('./produk.schema');
const produkController = require('./produk.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', authorizeRoles('Pemilik UMKM', 'Kasir'), validate(listProdukSchema), produkController.list);
router.get('/:id', authorizeRoles('Pemilik UMKM', 'Kasir'), validate(idParamSchema), produkController.getById);
router.post('/', authorizeRoles('Pemilik UMKM'), validate(createProdukSchema), produkController.create);
router.put('/:id', authorizeRoles('Pemilik UMKM'), validate(updateProdukSchema), produkController.update);
router.patch('/:id/stok', authorizeRoles('Pemilik UMKM'), validate(updateStokSchema), produkController.updateStok);
router.delete('/:id', authorizeRoles('Pemilik UMKM'), validate(idParamSchema), produkController.remove);

module.exports = router;
