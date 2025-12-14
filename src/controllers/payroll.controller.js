import dao from '../dao/payroll.dao.js';
import Payroll from '../models/payroll.model.js';
import Employee from '../models/employee.model.js';
import XLSX from 'xlsx';
import { parse } from 'csv-parse/sync';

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

          // Lấy lại payroll với emailSent đã cập nhật
          const updatedPayroll = await dao.findById(id);
          const resultObj = updatedPayroll.toObject ? updatedPayroll.toObject() : (updatedPayroll._doc || updatedPayroll);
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

  //------------------------------------------------
  // 1) Gửi bảng lương theo employee_id (tháng hiện tại)
  //------------------------------------------------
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
  }

  //------------------------------------------------
  // 2) Gửi bảng lương hàng loạt theo employee_id
  //------------------------------------------------
  async sendPayrollBulk(req, res) {
    try {
      const { employee_ids } = req.body;

      if (!Array.isArray(employee_ids) || employee_ids.length === 0)
        return res.status(400).json({ message: "Danh sách employee_ids không hợp lệ" });

      const results = await dao.sendBulkMonthlyPayroll(employee_ids);

      res.json({
        message: "Hoàn tất gửi mail bảng lương",
        results,
      });
    } catch (err) {
      res.status(400).json({ message: err.message });
    }
  }

  //------------------------------------------------
  // 3) Gửi bảng lương theo payroll_id
  //------------------------------------------------
  async sendPayrollById(req, res) {
    try {
      const { payroll_id } = req.params;
      const result = await dao.sendPayrollByPayrollId(payroll_id);

      res.json({
        message: "Gửi mail bảng lương thành công",
        detail: result,
      });
    } catch (err) {
      res.status(400).json({ message: err.message });
    }
  }

  //------------------------------------------------
  // 4) Gửi hàng loạt theo payroll_id
  //------------------------------------------------
  async sendPayrollBulkById(req, res) {
    try {
      const { payroll_ids } = req.body;

      if (!Array.isArray(payroll_ids) || payroll_ids.length === 0)
        return res.status(400).json({ message: "Danh sách payroll_ids không hợp lệ" });

      const results = await dao.sendBulkPayrollByIds(payroll_ids);

      res.json({
        message: "Hoàn tất gửi email bảng lương",
        results,
      });
    } catch (err) {
      res.status(400).json({ message: err.message });
    }
  }

  //------------------------------------------------
  // 5) Import bảng lương từ file Excel/CSV
  //------------------------------------------------
  async import(req, res) {
    try {
      console.log('📥 Payroll import endpoint called');
      console.log('Request file:', req.file ? { name: req.file.originalname, size: req.file.size } : 'No file');

      if (!req.file) {
        return res.status(400).json({ error: 'Không có file được upload' });
      }

      const file = req.file;
      let payrolls = [];
      const results = {
        success: 0,
        failed: 0,
        errors: []
      };

      // Hàm parse ngày tháng
      const parseDate = (dateValue) => {
        if (!dateValue) return null;

        // Nếu đã là Date object
        if (dateValue instanceof Date) {
          return dateValue;
        }

        // Nếu là số (Excel date serial number)
        if (typeof dateValue === 'number') {
          // Excel date bắt đầu từ 1900-01-01, nhưng có bug nên cần +1
          const excelEpoch = new Date(1899, 11, 30);
          const date = new Date(excelEpoch.getTime() + dateValue * 24 * 60 * 60 * 1000);
          return date;
        }

        // Nếu là string, thử parse
        if (typeof dateValue === 'string') {
          const trimmed = dateValue.trim();
          // Thử các format phổ biến
          const formats = [
            /^\d{4}-\d{2}-\d{2}$/, // YYYY-MM-DD
            /^\d{2}\/\d{2}\/\d{4}$/, // DD/MM/YYYY
            /^\d{2}-\d{2}-\d{4}$/, // DD-MM-YYYY
          ];

          for (const format of formats) {
            if (format.test(trimmed)) {
              const date = new Date(trimmed);
              if (!isNaN(date.getTime())) {
                return date;
              }
            }
          }
        }

        return null;
      };

      // Xử lý file Excel (.xlsx, .xls)
      if (file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
        file.mimetype === 'application/vnd.ms-excel') {
        const workbook = XLSX.read(file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(worksheet);

        if (data.length > 0) {
          console.log('Sample row keys:', Object.keys(data[0]));
          console.log('Sample row data:', data[0]);
        }

        payrolls = data.map((row, index) => {
          // Tìm tên nhân viên hoặc email
          const employeeName = row['Tên nhân viên'] || row['Tên'] || row['Họ tên'] ||
            row['Employee Name'] || row['employee_name'] || row['name'] || '';
          const employeeEmail = row['Email'] || row['Email nhân viên'] ||
            row['employee_email'] || row['email'] || '';

          // Tìm lương cơ bản
          let basicSalaryRaw = 0;
          const salaryKeys = ['Lương cơ bản', 'Lương', 'Basic Salary', 'basic_salary', 'Salary', 'salary'];
          for (const key of salaryKeys) {
            if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
              basicSalaryRaw = row[key];
              break;
            }
          }

          // Nếu không tìm thấy, tìm trong tất cả keys có chứa "lương" hoặc "salary"
          if (!basicSalaryRaw || basicSalaryRaw === 0) {
            const allKeys = Object.keys(row);
            const salaryKey = allKeys.find(key =>
              key.toLowerCase().includes('lương') ||
              key.toLowerCase().includes('salary')
            );
            if (salaryKey) {
              basicSalaryRaw = row[salaryKey];
            }
          }

          // Tìm thưởng
          let bonusRaw = row['Thưởng'] || row['Bonus'] || row['bonus'] || 0;
          if (!bonusRaw) {
            const allKeys = Object.keys(row);
            const bonusKey = allKeys.find(key =>
              key.toLowerCase().includes('thưởng') ||
              key.toLowerCase().includes('bonus')
            );
            if (bonusKey) {
              bonusRaw = row[bonusKey];
            }
          }

          // Tìm khấu trừ
          let deductionsRaw = row['Khấu trừ'] || row['Deductions'] || row['deductions'] || 0;
          if (!deductionsRaw) {
            const allKeys = Object.keys(row);
            const deductionsKey = allKeys.find(key =>
              key.toLowerCase().includes('khấu') ||
              key.toLowerCase().includes('deduction')
            );
            if (deductionsKey) {
              deductionsRaw = row[deductionsKey];
            }
          }

          // Parse ngày thanh toán
          const paydateRaw = row['Ngày thanh toán'] || row['Ngày'] || row['Paydate'] ||
            row['paydate'] || row['Date'] || row['date'] || '';
          const paydate = parseDate(paydateRaw) || new Date();

          // Xử lý số tiền: loại bỏ dấu phẩy/phẩy chấm phân cách hàng nghìn
          const parseAmount = (value) => {
            if (!value && value !== 0) return 0;
            if (typeof value === 'number') return value;
            const cleaned = String(value).replace(/,/g, '').replace(/\s/g, '').replace(/[^\d.]/g, '');
            return parseFloat(cleaned) || 0;
          };

          const basicSalary = parseAmount(basicSalaryRaw);
          const bonus = parseAmount(bonusRaw);
          const deductions = parseAmount(deductionsRaw);
          const netSalary = basicSalary + bonus - deductions;

          return {
            employeeName: String(employeeName).trim(),
            employeeEmail: String(employeeEmail).trim(),
            basic_salary: basicSalary,
            bonus: bonus,
            deductions: deductions,
            net_salary: netSalary,
            paydate: paydate,
            rowNumber: index + 2
          };
        });
      }
      // Xử lý file CSV
      else if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
        const records = parse(file.buffer.toString('utf-8'), {
          columns: true,
          skip_empty_lines: true,
          trim: true
        });

        payrolls = records.map((row, index) => {
          const employeeName = row['Tên nhân viên'] || row['Tên'] || row['Họ tên'] ||
            row['Employee Name'] || row['employee_name'] || row['name'] || '';
          const employeeEmail = row['Email'] || row['Email nhân viên'] ||
            row['employee_email'] || row['email'] || '';

          let basicSalaryRaw = row['Lương cơ bản'] || row['Lương'] ||
            row['Basic Salary'] || row['basic_salary'] || row['Salary'] || row['salary'] || 0;
          let bonusRaw = row['Thưởng'] || row['Bonus'] || row['bonus'] || 0;
          let deductionsRaw = row['Khấu trừ'] || row['Deductions'] || row['deductions'] || 0;
          const paydateRaw = row['Ngày thanh toán'] || row['Ngày'] || row['Paydate'] ||
            row['paydate'] || row['Date'] || row['date'] || '';

          const parseAmount = (value) => {
            if (!value && value !== 0) return 0;
            if (typeof value === 'number') return value;
            const cleaned = String(value).replace(/,/g, '').replace(/\s/g, '').replace(/[^\d.]/g, '');
            return parseFloat(cleaned) || 0;
          };

          const basicSalary = parseAmount(basicSalaryRaw);
          const bonus = parseAmount(bonusRaw);
          const deductions = parseAmount(deductionsRaw);
          const netSalary = basicSalary + bonus - deductions;
          const paydate = parseDate(paydateRaw) || new Date();

          return {
            employeeName: String(employeeName).trim(),
            employeeEmail: String(employeeEmail).trim(),
            basic_salary: basicSalary,
            bonus: bonus,
            deductions: deductions,
            net_salary: netSalary,
            paydate: paydate,
            rowNumber: index + 2
          };
        });
      } else {
        return res.status(400).json({ error: 'Định dạng file không được hỗ trợ' });
      }

      if (payrolls.length === 0) {
        return res.status(400).json({ error: 'File không chứa dữ liệu hợp lệ' });
      }

      // Validate và import từng payroll
      for (const payroll of payrolls) {
        try {
          // Tìm employee theo tên hoặc email
          let employee = null;
          if (payroll.employeeEmail) {
            employee = await Employee.findOne({
              email: payroll.employeeEmail,
              disabled: false
            });
          }

          if (!employee && payroll.employeeName) {
            employee = await Employee.findOne({
              fullname: { $regex: new RegExp(payroll.employeeName, 'i') },
              disabled: false
            });
          }

          if (!employee) {
            throw new Error(`Không tìm thấy nhân viên: ${payroll.employeeName || payroll.employeeEmail} (dòng ${payroll.rowNumber})`);
          }

          if (!payroll.basic_salary || payroll.basic_salary <= 0) {
            throw new Error(`Lương cơ bản phải lớn hơn 0 (dòng ${payroll.rowNumber})`);
          }

          if (payroll.net_salary < 0) {
            throw new Error(`Lương thực nhận không được âm (dòng ${payroll.rowNumber})`);
          }

          // Kiểm tra xem đã có payroll cho nhân viên này trong tháng này chưa
          const paydate = new Date(payroll.paydate);
          const month = paydate.getMonth() + 1;
          const year = paydate.getFullYear();

          const existingPayroll = await Payroll.findOne({
            employee_id: employee._id,
            paydate: {
              $gte: new Date(year, month - 1, 1),
              $lte: new Date(year, month, 0),
            },
            disabled: false
          });

          if (existingPayroll) {
            throw new Error(`Đã có bảng lương cho nhân viên ${employee.fullname} trong tháng ${month}/${year} (dòng ${payroll.rowNumber})`);
          }

          // Tạo payroll mới
          await dao.create({
            employee_id: employee._id,
            basic_salary: payroll.basic_salary,
            bonus: payroll.bonus || 0,
            deductions: payroll.deductions || 0,
            net_salary: payroll.net_salary,
            paydate: payroll.paydate,
          });

          results.success++;
        } catch (err) {
          results.failed++;
          results.errors.push({
            row: payroll.rowNumber,
            name: payroll.employeeName || payroll.employeeEmail || 'N/A',
            error: err.message
          });
        }
      }

      res.json({
        message: `Import hoàn tất: ${results.success} thành công, ${results.failed} thất bại`,
        success: results.success,
        failed: results.failed,
        errors: results.errors
      });
    } catch (err) {
      console.error('Import error:', err);
      res.status(500).json({ error: err.message || 'Lỗi khi import file' });
    }
  }
}

export default new PayrollController();