import express from 'express';
const router = express.Router();

import ctrl from '../controllers/payroll.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import validator from '../validators/payroll.validator.js';

// Gửi bảng lương 1 nhân viên
router.post("/send/:employee_id", ctrl.sendPayrollToEmployee);
// Gửi bảng lương hàng loạt
router.post("/send/bulk", ctrl.sendPayrollBulk);

router.post('/', auth(["Admin", "Accountant"]), validator.createPayroll(), validate, ctrl.create);
router.get('/', auth(["Admin", "Accountant"]) , ctrl.findAll);
router.get('/:id', auth(["Admin", "Accountant"]), ctrl.findById);
router.put('/:id', auth(["Admin", "Accountant"]), validator.updatePayroll(), validate, ctrl.update);
router.delete('/:id', auth(["Admin", "Accountant"]), ctrl.remove);

export default router;