import express from 'express';
const router = express.Router();

import ctrl from '../controllers/medicineImport.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import validator from '../validators/medicineImport.validator.js';

router.post('/', auth(["Admin", "Accountant"]), validator.createMedicineImport(), validate, ctrl.create);
router.get('/', auth(["Admin", "Accountant"]) , ctrl.findAll);
router.get('/:id', auth(["Admin", "Accountant"]), ctrl.findById);
router.put('/:id', auth(["Admin", "Accountant"]), validator.updateMedicineImport(), validate, ctrl.update);
router.delete('/:id', auth("Admin"), ctrl.remove);

export default router;