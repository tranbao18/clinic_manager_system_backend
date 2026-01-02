import express from 'express';
const router = express.Router();

import ctrl from '../controllers/notification.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import validator from '../validators/notification.validator.js';

// Tất cả các route đều yêu cầu authentication
router.get('/unread-count', auth([]), ctrl.getUnreadCount);
router.get('/', auth([]), validator.getNotifications(), validate, ctrl.findAll);
router.post('/', auth(["Admin"]), validator.createNotification(), validate, ctrl.create);
router.get('/:id', auth([]), ctrl.findById);
router.put('/:id/read', auth([]), validator.markAsRead(), validate, ctrl.markAsRead);
router.put('/read-all', auth([]), ctrl.markAllAsRead);
router.delete('/:id', auth([]), ctrl.remove);
router.put('/:id/restore', auth("Admin"), ctrl.restore);

export default router;
