const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { authenticate, authorizeRoles } = require('../../middlewares/auth.middleware');
const {
  idParamSchema,
  listKategoriSchema,
  createKategoriSchema,
  updateKategoriSchema,
} = require('./kategori.schema');
const kategoriController = require('./kategori.controller');

const router = express.Router();

router.use(authenticate, authorizeRoles('Pemilik UMKM'));

router.get('/', validate(listKategoriSchema), kategoriController.list);
router.get('/:id', validate(idParamSchema), kategoriController.getById);
router.post('/', validate(createKategoriSchema), kategoriController.create);
router.put('/:id', validate(updateKategoriSchema), kategoriController.update);
router.delete('/:id', validate(idParamSchema), kategoriController.remove);

module.exports = router;
