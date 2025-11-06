import express from 'express';
const router = express.Router();

import ctrl from '../controllers/schedule.controller.js';
import auth from '../../middleware/auth.middleware.js';

// GET /api/schedules - Admin: tất cả, Others: chỉ lịch trực của mình
router.get('/', auth(["Admin", "Doctor", "Nurse", "Receptionist"]), ctrl.findAll);

// GET /api/schedules/:employee_id - Admin: bất kỳ, Others: chỉ lịch trực của mình
router.get('/:employee_id', auth(["Admin", "Doctor", "Nurse", "Receptionist"]), ctrl.findByEmployeeId);

// POST /api/schedules - Tạo/cập nhật lịch trực (chỉ Admin)
router.post('/', auth("Admin"), ctrl.create);

// PUT /api/schedules/:employee_id - Cập nhật lịch trực (chỉ Admin)
router.put('/:employee_id', auth("Admin"), ctrl.update);

// DELETE /api/schedules/:employee_id - Xóa lịch trực (chỉ Admin)
router.delete('/:employee_id', auth("Admin"), ctrl.remove);

export default router;

