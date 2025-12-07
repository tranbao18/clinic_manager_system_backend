import vnpay from '../utils/vnpay.js';
import paymentDao from '../dao/payment.dao.js';
import invoiceDao from '../dao/invoice.dao.js';
import Payment from '../models/payment.model.js';

class VNPayController {
    /**
     * Tạo payment URL từ VNPay
     * POST /api/payments/vnpay/create
     */
    async createPaymentUrl(req, res) {
        try {
            const { invoice_id, bankCode } = req.body;
            console.log('📥 Nhận request tạo VNPay URL:', { invoice_id, bankCode });

            if (!invoice_id) {
                return res.status(400).json({ error: 'Thiếu invoice_id' });
            }

            // 1. Kiểm tra invoice tồn tại
            const invoice = await invoiceDao.findById(invoice_id);
            if (!invoice) {
                console.error('❌ Invoice không tồn tại:', invoice_id);
                return res.status(404).json({ error: 'Hóa đơn không tồn tại' });
            }

            // 2. Tính tổng payment hiện tại
            const existingPayments = await Payment.find({
                invoice_id: invoice_id,
                disabled: false
            });
            const totalPaid = existingPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
            const remaining = invoice.total_amount - totalPaid;

            if (remaining <= 0) {
                return res.status(400).json({ error: 'Hóa đơn đã được thanh toán đầy đủ' });
            }

            // 3. Tạo payment URL từ VNPay
            console.log('🔄 Tạo VNPay URL cho invoice:', invoice_id, 'amount:', remaining);
            try {
                const paymentUrl = vnpay.createPaymentUrl({
                    orderId: invoice_id.toString(),
                    amount: remaining, // Chỉ cho phép thanh toán số tiền còn lại
                    orderDescription: `Thanh toan hoa don ${invoice_id}`,
                    orderType: 'other',
                    locale: 'vn',
                    bankCode: bankCode || undefined, // Nếu có chọn bank cụ thể
                });
                console.log('✅ VNPay URL đã được tạo thành công');

                res.json({
                    paymentUrl,
                    invoice_id,
                    amount: remaining,
                });
            } catch (vnpayError) {
                console.error('❌ Lỗi khi tạo VNPay URL:', vnpayError);
                // Nếu là lỗi config, trả về 500 với message rõ ràng
                if (vnpayError.message.includes('chưa được cấu hình')) {
                    return res.status(500).json({
                        error: vnpayError.message,
                        detail: 'Vui lòng kiểm tra file .env và đảm bảo VNPAY_TMN_CODE và VNPAY_HASH_SECRET đã được cấu hình'
                    });
                }
                throw vnpayError;
            }
        } catch (err) {
            console.error('❌ VNPay createPaymentUrl error:', err);
            res.status(500).json({
                error: err.message || 'Lỗi không xác định khi tạo VNPay URL',
                detail: err.stack
            });
        }
    }

    /**
     * Xử lý callback từ VNPay (Return URL)
     * GET /api/payments/vnpay-return
     */
    async returnUrl(req, res) {
        try {
            console.log('🔔 VNPay Return URL - Request received!');
            console.log('📋 Request method:', req.method);
            console.log('📋 Request URL:', req.url);
            console.log('📋 Request query:', req.query);
            console.log('📋 Request headers:', JSON.stringify(req.headers, null, 2));

            const vnp_Params = req.query;
            console.log('📥 VNPay Return URL - Nhận params:', JSON.stringify(vnp_Params, null, 2));
            const result = vnpay.verifyReturnUrl(vnp_Params);
            console.log('✅ VNPay Return URL - Verify result:', {
                isValid: result.isValid,
                orderId: result.orderId,
                responseCode: result.responseCode,
                amount: result.amount,
                transactionStatus: result.transactionStatus
            });

            const invoice_id = result.orderId;
            const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

            if (!result.isValid) {
                return res.redirect(`${frontendUrl}/dashboard/invoices/${invoice_id}?payment=failed&message=Invalid signature`);
            }

            // Kiểm tra response code
            if (result.responseCode !== '00') {
                return res.redirect(
                    `${frontendUrl}/dashboard/invoices/${invoice_id}?payment=failed&message=${encodeURIComponent(result.message)}&code=${result.responseCode}`
                );
            }

            // Kiểm tra transaction status
            if (result.transactionStatus !== '00') {
                return res.redirect(
                    `${frontendUrl}/dashboard/invoices/${invoice_id}?payment=failed&message=Giao dịch không thành công`
                );
            }

            // Kiểm tra xem đã tạo payment chưa (tránh duplicate)
            const existingPayment = await Payment.findOne({
                invoice_id: invoice_id,
                method: 'VNPay',
                disabled: false,
                // Có thể thêm transactionId để check duplicate chính xác hơn
            });

            if (!existingPayment) {
                console.log('💳 Tạo payment record cho invoice:', invoice_id, 'amount:', result.amount);
                // Tạo payment record
                const invoice = await invoiceDao.findById(invoice_id);
                if (invoice) {
                    // Tính tổng payment hiện tại
                    const existingPayments = await Payment.find({
                        invoice_id: invoice_id,
                        disabled: false
                    });
                    const totalPaid = existingPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
                    const remaining = invoice.total_amount - totalPaid;

                    console.log('💰 Payment summary:', {
                        invoiceTotal: invoice.total_amount,
                        totalPaid,
                        remaining,
                        paymentAmount: result.amount
                    });

                    // Chỉ tạo payment nếu amount hợp lệ
                    if (result.amount <= remaining) {
                        const paymentData = {
                            invoice_id: invoice_id,
                            method: 'VNPay',
                            amount: result.amount,
                            date: new Date(),
                        };

                        const createdPayment = await paymentDao.create(paymentData);
                        console.log('✅ Payment created:', createdPayment._id);

                        // Cập nhật invoice status
                        const newTotalPaid = totalPaid + result.amount;
                        let newStatus = 'Unpaid';
                        if (newTotalPaid >= invoice.total_amount) {
                            newStatus = 'Paid';
                        } else if (newTotalPaid > 0) {
                            newStatus = 'Partial';
                        }
                        await invoiceDao.update(invoice_id, { status: newStatus });
                        console.log('✅ Invoice status updated to:', newStatus);
                    } else {
                        console.warn('⚠️ Payment amount exceeds remaining:', result.amount, '>', remaining);
                    }
                } else {
                    console.error('❌ Invoice not found:', invoice_id);
                }
            } else {
                console.log('ℹ️ Payment already exists, skipping creation');
            }

            // Redirect về frontend với success
            res.redirect(
                `${frontendUrl}/dashboard/invoices/${invoice_id}?payment=success`
            );
        } catch (err) {
            console.error('VNPay returnUrl error:', err);
            const invoice_id = req.query.vnp_TxnRef || 'unknown';
            res.redirect(
                `${process.env.FRONTEND_URL || 'http://localhost:3000'}/dashboard/invoices/${invoice_id}?payment=failed&message=${encodeURIComponent(err.message)}`
            );
        }
    }

    /**
     * Xử lý IPN (Instant Payment Notification) từ VNPay
     * POST /api/payments/vnpay-ipn
     */
    async ipnUrl(req, res) {
        try {
            const vnp_Params = req.query;
            const result = vnpay.verifyReturnUrl(vnp_Params);

            if (!result.isValid) {
                return res.status(400).json({ RspCode: '97', Message: 'Invalid signature' });
            }

            const invoice_id = result.orderId;

            // Kiểm tra invoice
            const invoice = await invoiceDao.findById(invoice_id);
            if (!invoice) {
                return res.status(400).json({ RspCode: '01', Message: 'Order not found' });
            }

            // Kiểm tra amount
            if (result.amount !== invoice.total_amount) {
                return res.status(400).json({ RspCode: '04', Message: 'Invalid amount' });
            }

            // Kiểm tra transaction status
            if (result.transactionStatus === '00' && result.responseCode === '00') {
                // Kiểm tra xem đã tạo payment chưa
                const existingPayment = await Payment.findOne({
                    invoice_id: invoice_id,
                    method: 'VNPay',
                    disabled: false,
                });

                if (!existingPayment) {
                    // Tạo payment
                    await paymentDao.create({
                        invoice_id: invoice_id,
                        method: 'VNPay',
                        amount: result.amount,
                        date: new Date(),
                    });

                    // Cập nhật invoice status
                    const existingPayments = await Payment.find({
                        invoice_id: invoice_id,
                        disabled: false
                    });
                    const totalPaid = existingPayments.reduce((sum, p) => sum + (p.amount || 0), 0);

                    let newStatus = 'Unpaid';
                    if (totalPaid >= invoice.total_amount) {
                        newStatus = 'Paid';
                    } else if (totalPaid > 0) {
                        newStatus = 'Partial';
                    }
                    await invoiceDao.update(invoice_id, { status: newStatus });
                }

                return res.status(200).json({ RspCode: '00', Message: 'Success' });
            } else {
                return res.status(200).json({ RspCode: '99', Message: 'Transaction failed' });
            }
        } catch (err) {
            console.error('VNPay ipnUrl error:', err);
            return res.status(500).json({ RspCode: '99', Message: err.message });
        }
    }
}

export default new VNPayController();

