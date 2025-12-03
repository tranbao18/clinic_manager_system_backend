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
      const result = await dao.update(req.params.id, req.body);
      res.json(result);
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

      const result = await PayrollDAO.sendMonthlyPayrollEmail(employee_id);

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

      const results = await PayrollDAO.sendBulkMonthlyPayroll(employee_ids);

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