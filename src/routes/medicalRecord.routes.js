import express from 'express';
const router = express.Router();

import ctrl from '../controllers/medicalRecord.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import validator from '../validators/medicalRecord.validator.js';

router.post('/', auth("Doctor"), validator.createMedicalRecord(), validate, ctrl.create);
router.get('/', auth("Doctor") , ctrl.findAll);
router.get('/:id', auth("Doctor"), ctrl.findById);
router.put('/:id', auth("Doctor"), validator.updateMedicalRecord(), validate, ctrl.update);
router.delete('/:id', auth("Admin"), ctrl.remove);

export default router;