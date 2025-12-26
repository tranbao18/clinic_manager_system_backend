import express from 'express';
const router = express.Router();

import authCtrl from '../controllers/auth.controller.js';
import auth from '../../middleware/auth.middleware.js';

router.post('/register', authCtrl.register);
router.post('/register-patient', authCtrl.registerPatient);
router.post('/login', authCtrl.login);
router.post('/login-patient', authCtrl.loginPatient);
router.post('/logout', authCtrl.logout);
router.get('/account/:id', auth(process.env.ALLROLE), authCtrl.getAccount);
router.get('/employee/:id', auth("Admin"), authCtrl.getEmployee);
router.patch('/resetpass/:id', auth("Admin"), authCtrl.resetpass);

export default router;