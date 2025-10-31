import express from 'express';
const router = express.Router();

import authCtrl from '../controllers/auth.controller.js';

router.post('/register', authCtrl.register);
router.post('/login', authCtrl.login);
router.post('/logout', authCtrl.logout);
router.get('/account/:id', authCtrl.getAccount);
router.get('/employee/:id', authCtrl.getEmployee);

export default router;