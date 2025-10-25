import express from 'express';
const router = express.Router();

import ctrl from '../controllers/payroll.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import validator from '../validators/payroll.validator.js';

router.post('/', auth("Accountant"), validator.createPayroll(), validate, ctrl.create);
router.get('/', auth("Accountant") , ctrl.findAll);
router.get('/:id', auth("Accountant"), ctrl.findById);
router.put('/:id', auth("Accountant"), validator.updatePayroll(), validate, ctrl.update);
router.delete('/:id', auth("Accountant"), ctrl.remove);

export default router;