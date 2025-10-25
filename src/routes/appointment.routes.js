import express from 'express';
const router = express.Router();

import ctrl from '../controllers/appointment.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import validator from '../validators/appointment.validator.js';

router.post('/', auth("Receptionist"), validator.createAppointment(), validate, ctrl.create);
router.get('/', auth("Doctor") , ctrl.findAll);
router.get('/:id', auth("Doctor"), ctrl.findById);
router.put('/:id', auth("Receptionist"), validator.updateAppointment(), validate, ctrl.update);
router.delete('/:id', auth("Admin"), ctrl.remove);

export default router;