import express from 'express';
const router = express.Router();

import ctrl from '../controllers/payroll.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import validator from '../validators/payroll.validator.js';

// Gửi bảng lương theo employee_id
router.post("/send/:employee_id", ctrl.sendPayrollToEmployee);
// Gửi bảng lương hàng loạt theo employee_id
router.post("/send/bulk", ctrl.sendPayrollBulk);

// Gửi bảng lương theo payroll_id
router.post("/send/payroll/:payroll_id", ctrl.sendPayrollById);
// Gửi bảng lương hàng loạt theo payroll_id
router.post("/send/payroll/bulk", ctrl.sendPayrollBulkById);

router.post('/', auth(["Admin", "Accountant"]), validator.createPayroll(), validate, ctrl.create);
router.get('/', auth(["Admin", "Accountant"]) , ctrl.findAll);
router.get('/:id', auth(["Admin", "Accountant"]), ctrl.findById);
router.put('/:id', auth(["Admin", "Accountant"]), validator.updatePayroll(), validate, ctrl.update);
router.delete('/:id', auth(["Admin", "Accountant"]), ctrl.remove);

export default router;