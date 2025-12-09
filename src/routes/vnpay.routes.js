import express from 'express';
const router = express.Router();

import ctrl from '../controllers/vnpay.controller.js';
import auth from '../../middleware/auth.middleware.js';
import validate from '../utils/validate.js';
import { body } from 'express-validator';

// Tạo payment URL (cần auth)
router.post(
    '/vnpay/create',
    auth(['Admin', 'Accountant']),
    [
        body('invoice_id').isMongoId().withMessage('Invoice ID không hợp lệ'),
        body('bankCode').optional().isString(),
    ],
    validate,
    ctrl.createPaymentUrl
);

// Return URL từ VNPay (không cần auth, VNPay sẽ redirect về đây)
router.get('/vnpay-return', ctrl.returnUrl);

// IPN URL từ VNPay (không cần auth, VNPay sẽ gọi webhook)
router.get('/vnpay-ipn', ctrl.ipnUrl);
router.post('/vnpay-ipn', ctrl.ipnUrl);

export default router;

