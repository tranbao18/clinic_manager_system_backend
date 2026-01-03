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

  async restore(req, res) {
    try {
      await dao.restore(req.params.id);
      res.json({ message: 'Restored' });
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
        skipped: 0, // ✅ các dòng bị bỏ qua (đã có bảng lương trong tháng đó)
        errors: []  // vẫn giữ để frontend hiển thị chi tiết (kể cả skipped/failed)
      };

      // Hàm escape regex để tránh ký tự đặc biệt trong email/tên
      const escapeRegex = (str = "") =>
        String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      // Hàm chuẩn hóa key header: bỏ dấu tiếng Việt, khoảng trắng, ký tự đặc biệt, về lowercase
      const normalizeKey = (key = "") =>
        String(key)
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "");

      // Tạo map { normalizedKey -> originalKey } cho từng dòng
      const buildKeyMap = (row) => {
        const map = {};
        Object.keys(row || {}).forEach((k) => {
          map[normalizeKey(k)] = k;
        });
        return map;
      };

      // Lấy giá trị theo danh sách alias header, không phụ thuộc hoa/thường, dấu, khoảng trắng
      const getValueByAliases = (row, keyMap, aliases = []) => {
        if (!row) return undefined;
        // 1. Thử khớp chính xác theo normalized key
        for (const alias of aliases) {
          const normAlias = normalizeKey(alias);
          if (keyMap[normAlias] !== undefined) {
            return row[keyMap[normAlias]];
          }
        }
        // 2. Thử khớp "chứa" (includes) để bắt các header variant
        const keys = Object.keys(keyMap);
        for (const alias of aliases) {
          const normAlias = normalizeKey(alias);
          const foundNormKey = keys.find((k) => k.includes(normAlias));
          if (foundNormKey) {
            return row[keyMap[foundNormKey]];
          }
        }
        return undefined;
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

        // Đọc dạng mảng 2D để tự xác định dòng header, bỏ qua dòng tiêu đề như "DỮ LIỆU IMPORT..."
        const rows = XLSX.utils.sheet_to_json(worksheet, {
          header: 1,
          defval: "",
        });

        if (rows.length === 0) {
          return res.status(400).json({ error: 'File không chứa dữ liệu hợp lệ' });
        }

        // Tìm dòng header: có ít nhất cột tên/email + lương
        let headerRowIndex = -1;
        let colIndex = {
          name: -1,
          email: -1,
          basic: -1,
          bonus: -1,
          deductions: -1,
          paydate: -1,
        };

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          if (!Array.isArray(row)) continue;

          row.forEach((cell, idx) => {
            const norm = normalizeKey(String(cell || ""));
            if (norm.includes("tennhanvien") || norm.includes("hoten")) {
              if (colIndex.name === -1) colIndex.name = idx;
            }
            if (norm.includes("email")) {
              if (colIndex.email === -1) colIndex.email = idx;
            }
            if (norm.includes("luongcoban") || norm === "luong" || norm.includes("salary")) {
              if (colIndex.basic === -1) colIndex.basic = idx;
            }
            if (norm.includes("thuong") || norm.includes("bonus")) {
              if (colIndex.bonus === -1) colIndex.bonus = idx;
            }
            if (norm.includes("khautru") || norm.includes("deduction")) {
              if (colIndex.deductions === -1) colIndex.deductions = idx;
            }
            if (
              norm.includes("ngaythanhtoan") ||
              (norm === "ngay" && colIndex.paydate === -1) ||
              norm.includes("paydate") ||
              norm === "date"
            ) {
              if (colIndex.paydate === -1) colIndex.paydate = idx;
            }
          });

          // Xác nhận header hợp lệ nếu có ít nhất name/email và basic_salary
          if (
            (colIndex.name !== -1 || colIndex.email !== -1) &&
            colIndex.basic !== -1
          ) {
            headerRowIndex = i;
            break;
          }
        }

        if (headerRowIndex === -1) {
          console.error("Không tìm thấy dòng header hợp lệ trong file Excel");
          return res.status(400).json({
            error:
              "Không tìm thấy dòng tiêu đề (header) hợp lệ. Vui lòng kiểm tra lại file Excel theo đúng cấu trúc mẫu.",
          });
        }

        console.log("📄 Payroll import header row index:", headerRowIndex);
        console.log("📄 Payroll column index:", colIndex);

        // Từ dòng sau header trở đi là data
        payrolls = [];
        for (let i = headerRowIndex + 1; i < rows.length; i++) {
          const row = rows[i];
          if (!Array.isArray(row)) continue;

          const employeeName =
            (colIndex.name !== -1 ? row[colIndex.name] : "") || "";
          const employeeEmail =
            (colIndex.email !== -1 ? row[colIndex.email] : "") || "";
          const basicSalaryRaw =
            (colIndex.basic !== -1 ? row[colIndex.basic] : "") || 0;
          const bonusRaw =
            (colIndex.bonus !== -1 ? row[colIndex.bonus] : "") || 0;
          const deductionsRaw =
            (colIndex.deductions !== -1 ? row[colIndex.deductions] : "") || 0;
          const paydateRaw =
            (colIndex.paydate !== -1 ? row[colIndex.paydate] : "") || "";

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

          // Bỏ qua các dòng trống hoàn toàn
          if (
            !employeeName &&
            !employeeEmail &&
            !basicSalary &&
            !bonus &&
            !deductions
          ) {
            continue;
          }

          payrolls.push({
            employeeName: String(employeeName).trim(),
            employeeEmail: String(employeeEmail).trim(),
            basic_salary: basicSalary,
            bonus: bonus,
            deductions: deductions,
            net_salary: netSalary,
            paydate: paydate,
            // i là index 0-based trong sheet, +1 để ra số dòng thực tế trong Excel
            rowNumber: i + 1
          });
        }
      }
      // Xử lý file CSV
      else if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
        const records = parse(file.buffer.toString('utf-8'), {
          columns: true,
          skip_empty_lines: true,
          trim: true
        });

        payrolls = records.map((row, index) => {
          const keyMap = buildKeyMap(row);

          const employeeName =
            getValueByAliases(row, keyMap, [
              "Tên nhân viên",
              "Ten nhan vien",
              "Tên",
              "Ten",
              "Họ tên",
              "Ho ten",
              "Employee Name",
              "employee_name",
              "name",
            ]) || "";

          const employeeEmail =
            getValueByAliases(row, keyMap, [
              "Email",
              "Email nhân viên",
              "Email nhan vien",
              "employee_email",
              "email",
            ]) || "";

          let basicSalaryRaw =
            getValueByAliases(row, keyMap, [
              "Lương cơ bản",
              "Luong co ban",
              "Lương",
              "Luong",
              "Basic Salary",
              "basic_salary",
              "Salary",
              "salary",
            ]) || 0;

          let bonusRaw =
            getValueByAliases(row, keyMap, [
              "Thưởng",
              "Thuong",
              "Bonus",
              "bonus",
            ]) || 0;

          let deductionsRaw =
            getValueByAliases(row, keyMap, [
              "Khấu trừ",
              "Khau tru",
              "Deductions",
              "deductions",
              "Deduction",
              "deduction",
            ]) || 0;

          const paydateRaw =
            getValueByAliases(row, keyMap, [
              "Ngày thanh toán",
              "Ngay thanh toan",
              "Ngày",
              "Ngay",
              "Paydate",
              "paydate",
              "Date",
              "date",
            ]) || "";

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
          // Tìm employee theo email (ưu tiên) hoặc tên - không phân biệt hoa/thường, trim khoảng trắng
          let employee = null;
          if (payroll.employeeEmail) {
            const email = String(payroll.employeeEmail).trim();
            employee = await Employee.findOne({
              email: {
                $regex: new RegExp(`^${escapeRegex(email)}$`, "i"),
              },
              disabled: false
            });
          }

          if (!employee && payroll.employeeName) {
            const name = String(payroll.employeeName).trim();
            employee = await Employee.findOne({
              fullname: { $regex: new RegExp(escapeRegex(name), 'i') },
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

          // ✅ Nếu đã có bảng lương tháng đó -> tính là "skipped" chứ không phải "failed"
          if (existingPayroll) {
            results.skipped++;
            results.errors.push({
              row: payroll.rowNumber,
              name: payroll.employeeName || payroll.employeeEmail || 'N/A',
              error: `Đã có bảng lương cho nhân viên ${employee.fullname} trong tháng ${month}/${year}`,
              type: 'skipped'
            });
            continue; // bỏ qua, không tạo mới, không tính failed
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
          // Các lỗi thực sự (không phải duplicate) được tính là "failed"
          results.failed++;
          results.errors.push({
            row: payroll.rowNumber,
            name: payroll.employeeName || payroll.employeeEmail || 'N/A',
            error: err.message,
            type: 'failed'
          });
        }
      }

      res.json({
        message: `Import hoàn tất: ${results.success} thành công, ${results.failed} thất bại, ${results.skipped} bỏ qua`,
        success: results.success,
        failed: results.failed,
        skipped: results.skipped,
        errors: results.errors
      });
    } catch (err) {
      console.error('Import error:', err);
      res.status(500).json({ error: err.message || 'Lỗi khi import file' });
    }
  }
}

export default new PayrollController();