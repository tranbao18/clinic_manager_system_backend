import express from 'express';
const router = express.Router();

import ctrl from '../controllers/payment.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import validator from '../validators/payment.validator.js';

router.post('/', auth("Accountant"), validator.createPayment(), validate, ctrl.create);
router.get('/', auth("Accountant") , ctrl.findAll);
router.get('/:id', auth("Accountant"), ctrl.findById);
router.put('/:id', auth("Accountant"), validator.updatePayment(), validate, ctrl.update);
router.delete('/:id', auth("Admin"), ctrl.remove);

export default router;