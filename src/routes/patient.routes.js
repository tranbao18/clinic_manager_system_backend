import express from 'express';
const router = express.Router();

import ctrl from '../controllers/patient.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import validator from '../validators/patient.validator.js';

router.post('/', auth("Receptionist"), validator.createPatient(), validate, ctrl.create);
router.get('/', auth(null) , ctrl.findAll);
router.get('/:id', auth(null), ctrl.findById);
router.put('/:id', auth("Receptionist"), validator.updatePatient(), validate, ctrl.update);
router.delete('/:id', auth("Admin"), ctrl.remove);

export default router;