import dao from '../dao/payment.dao.js';
import invoiceDao from '../dao/invoice.dao.js';
import Payment from '../models/payment.model.js';

class PaymentController {
  async create(req, res) {
    try {
      const { invoice_id, amount } = req.body;

      // 1. Kiểm tra invoice tồn tại
      const invoice = await invoiceDao.findById(invoice_id);
      if (!invoice) {
        return res.status(404).json({ error: 'Hóa đơn không tồn tại' });
      }

      // 2. Tính tổng payment hiện tại cho invoice này
      const existingPayments = await Payment.find({
        invoice_id: invoice_id,
        disabled: false
      });
      const totalPaid = existingPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
      const remaining = invoice.total_amount - totalPaid;

      // 3. Validate amount không vượt quá số tiền còn lại
      if (amount > remaining) {
        return res.status(400).json({
          error: `Số tiền thanh toán (${amount.toLocaleString('vi-VN')} đ) vượt quá số tiền còn lại (${remaining.toLocaleString('vi-VN')} đ)`
        });
      }

      // 4. Tạo payment
      const result = await dao.create(req.body);

      // 5. Tự động cập nhật invoice status
      const newTotalPaid = totalPaid + amount;
      let newStatus = 'Unpaid';
      if (newTotalPaid >= invoice.total_amount) {
        newStatus = 'Paid';
      } else if (newTotalPaid > 0) {
        newStatus = 'Partial';
      }
      await invoiceDao.update(invoice_id, { status: newStatus });

      res.status(201).json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async findAll(req, res) {
    try {
      const result = await dao.findAll();
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async findById(req, res) {
    try {
      const result = await dao.findById(req.params.id);
      if (!result) return res.status(404).json({ message: 'Not found' });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async findByInvoiceId(req, res) {
    try {
      const { invoiceId } = req.params;
      const payments = await Payment.find({
        invoice_id: invoiceId,
        disabled: false
      }).sort({ date: -1 });
      res.json(payments);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async update(req, res) {
    try {
      const { id } = req.params;
      const { amount } = req.body;

      // Lấy payment hiện tại
      const currentPayment = await dao.findById(id);
      if (!currentPayment) {
        return res.status(404).json({ error: 'Thanh toán không tồn tại' });
      }

      // Nếu có thay đổi amount, cần validate
      if (amount !== undefined && amount !== currentPayment.amount) {
        const invoice = await invoiceDao.findById(currentPayment.invoice_id);
        if (!invoice) {
          return res.status(404).json({ error: 'Hóa đơn không tồn tại' });
        }

        // Tính tổng payment (trừ payment hiện tại đang sửa)
        const existingPayments = await Payment.find({
          invoice_id: invoice._id,
          disabled: false,
          _id: { $ne: id } // Loại trừ payment đang sửa
        });
        const totalPaid = existingPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
        const remaining = invoice.total_amount - totalPaid;

        // Validate amount mới
        if (amount > remaining) {
          return res.status(400).json({
            error: `Số tiền thanh toán (${amount.toLocaleString('vi-VN')} đ) vượt quá số tiền còn lại (${remaining.toLocaleString('vi-VN')} đ)`
          });
        }

        // Cập nhật payment
        const result = await dao.update(id, req.body);

        // Cập nhật invoice status
        const newTotalPaid = totalPaid + amount;
        let newStatus = 'Unpaid';
        if (newTotalPaid >= invoice.total_amount) {
          newStatus = 'Paid';
        } else if (newTotalPaid > 0) {
          newStatus = 'Partial';
        }
        await invoiceDao.update(invoice._id, { status: newStatus });

        return res.json(result);
      }

      // Nếu không có thay đổi amount, update bình thường
      const result = await dao.update(id, req.body);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async remove(req, res) {
    try {
      const { id } = req.params;

      // Lấy payment trước khi xóa để cập nhật invoice status
      const payment = await dao.findById(id);
      if (!payment) {
        return res.status(404).json({ error: 'Thanh toán không tồn tại' });
      }

      // Xóa payment (soft delete)
      await dao.delete(id);

      // Cập nhật invoice status sau khi xóa payment
      const invoice = await invoiceDao.findById(payment.invoice_id);
      if (invoice) {
        const existingPayments = await Payment.find({
          invoice_id: invoice._id,
          disabled: false
        });
        const totalPaid = existingPayments.reduce((sum, p) => sum + (p.amount || 0), 0);

        let newStatus = 'Unpaid';
        if (totalPaid >= invoice.total_amount) {
          newStatus = 'Paid';
        } else if (totalPaid > 0) {
          newStatus = 'Partial';
        }
        await invoiceDao.update(invoice._id, { status: newStatus });
      }

      res.json({ message: 'Deleted' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async restore(req, res) {
    try {
      await dao.restore(req.params.id);
      res.json({ message: 'Restored' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };
}

export default new PaymentController();