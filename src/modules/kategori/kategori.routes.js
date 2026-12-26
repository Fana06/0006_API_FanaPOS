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

router.use(authenticate);

router.get('/', authorizeRoles('Pemilik UMKM', 'Kasir'), validate(listKategoriSchema), kategoriController.list);
router.get('/:id', authorizeRoles('Pemilik UMKM', 'Kasir'), validate(idParamSchema), kategoriController.getById);
router.post('/', authorizeRoles('Pemilik UMKM'), validate(createKategoriSchema), kategoriController.create);
router.put('/:id', authorizeRoles('Pemilik UMKM'), validate(updateKategoriSchema), kategoriController.update);
router.delete('/:id', authorizeRoles('Pemilik UMKM'), validate(idParamSchema), kategoriController.remove);

module.exports = router;
