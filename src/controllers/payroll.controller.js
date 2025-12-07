import dao from '../dao/payroll.dao.js';

class PayrollController {
  async create(req, res) {
    try {
      const result = await dao.create(req.body);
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

  async update(req, res) {
    try {
      const { id } = req.params;
      const { sendEmail } = req.query; // Query param để bật/tắt gửi email

      // Cập nhật payroll
      const result = await dao.update(id, req.body);

      // Tự động gửi email nếu sendEmail=true (mặc định là true)
      const shouldSendEmail = sendEmail !== 'false';

      if (shouldSendEmail && result) {
        try {
          // Gửi email với payroll đã cập nhật
          await dao.sendPayrollEmailByPayrollId(id);

          const resultObj = result.toObject ? result.toObject() : (result._doc || result);
          return res.json({
            ...resultObj,
            emailSent: true,
            message: "Cập nhật lương thành công và đã gửi email cho nhân viên"
          });
        } catch (emailError) {
          // Nếu gửi email thất bại, vẫn trả về kết quả cập nhật nhưng có cảnh báo
          console.error("❌ Lỗi gửi email sau khi cập nhật lương:", emailError);
          const resultObj = result.toObject ? result.toObject() : (result._doc || result);
          return res.json({
            ...resultObj,
            emailSent: false,
            emailError: emailError.message,
            message: "Cập nhật lương thành công nhưng không thể gửi email"
          });
        }
      }

      const resultObj = result.toObject ? result.toObject() : (result._doc || result);
      res.json({
        ...resultObj,
        emailSent: false,
        message: "Cập nhật lương thành công"
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async remove(req, res) {
    try {
      await dao.delete(req.params.id);
      res.json({ message: 'Deleted' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  // Method 1: gửi bảng lương nhân viên đơn lẻ
  async sendPayrollToEmployee(req, res) {
    try {
      const { employee_id } = req.params;

      const result = await dao.sendMonthlyPayrollEmail(employee_id);

      res.json({
        message: "Gửi mail thành công",
        detail: result,
      });
    } catch (err) {
      res.status(400).json({ message: err.message });
    }
  };

  // Method 2: gửi bảng lương hàng loạt
  async sendPayrollBulk(req, res) {
    try {
      const { employee_ids } = req.body; // dạng array

      if (!Array.isArray(employee_ids) || employee_ids.length === 0) {
        return res.status(400).json({ message: "Danh sách employee_ids không hợp lệ" });
      }

      const results = await dao.sendBulkMonthlyPayroll(employee_ids);

      res.json({
        message: "Hoàn tất gửi mail bảng lương",
        results,
      });
    } catch (err) {
      res.status(400).json({ message: err.message });
    }
  };
}

export default new PayrollController();