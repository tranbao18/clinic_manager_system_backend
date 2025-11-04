import express from 'express';
const router = express.Router();

import ctrl from '../controllers/medicine.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import validator from '../validators/medicine.validator.js';

router.post('/', auth(["Admin", "Accountant"]), validator.createMedicine(), validate, ctrl.create);
router.get('/', auth(process.env.ALLROLE) , ctrl.findAll);
router.get('/:id', auth(process.env.ALLROLE), ctrl.findById);
router.put('/:id', auth(["Admin", "Accountant"]), validator.updateMedicine(), validate, ctrl.update);
router.delete('/:id', auth("Admin"), ctrl.remove);

export default router;