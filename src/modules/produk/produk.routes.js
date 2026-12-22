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

router.use(authenticate, authorizeRoles('Pemilik UMKM'));

router.get('/', validate(listProdukSchema), produkController.list);
router.get('/:id', validate(idParamSchema), produkController.getById);
router.post('/', validate(createProdukSchema), produkController.create);
router.put('/:id', validate(updateProdukSchema), produkController.update);
router.patch('/:id/stok', validate(updateStokSchema), produkController.updateStok);
router.delete('/:id', validate(idParamSchema), produkController.remove);

module.exports = router;
