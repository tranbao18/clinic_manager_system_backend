import express from 'express';
const router = express.Router();

import ctrl from '../controllers/invoice.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import validator from '../validators/invoice.validator.js';

router.post('/', auth("Accountant"), validator.createInvoice(), validate, ctrl.create);
router.get('/', auth("Accountant") , ctrl.findAll);
router.get('/:id', auth("Accountant"), ctrl.findById);
router.put('/:id', auth("Accountant"), validator.updateInvoice(), validate, ctrl.update);
router.delete('/:id', auth("Admin"), ctrl.remove);

export default router;