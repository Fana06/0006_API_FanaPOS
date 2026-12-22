const express = require('express');
const validate = require('../../middlewares/validate.middleware');
const { authenticate, authorizeRoles } = require('../../middlewares/auth.middleware');
const {
  idParamSchema,
  listKeuanganSchema,
  createKeuanganSchema,
  updateKeuanganSchema,
} = require('./keuangan.schema');
const keuanganController = require('./keuangan.controller');

const router = express.Router();

router.use(authenticate, authorizeRoles('Pemilik UMKM'));

router.get('/', validate(listKeuanganSchema), keuanganController.list);
router.get('/:id', validate(idParamSchema), keuanganController.getById);
router.post('/', validate(createKeuanganSchema), keuanganController.create);
router.put('/:id', validate(updateKeuanganSchema), keuanganController.update);
router.delete('/:id', validate(idParamSchema), keuanganController.remove);

module.exports = router;
