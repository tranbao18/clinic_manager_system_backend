import express from 'express';
const router = express.Router();

import ctrl from '../controllers/purchaseTransaction.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import validator from '../validators/purchaseTransaction.validator.js';

router.post('/', auth("Accountant"), validator.createPurchaseTransaction(), validate, ctrl.create);
router.get('/', auth("Accountant") , ctrl.findAll);
router.get('/:id', auth("Accountant"), ctrl.findById);
router.put('/:id', auth("Accountant"), validator.updatePurchaseTransaction(), validate, ctrl.update);
router.delete('/:id', auth("Admin"), ctrl.remove);

export default router;