import nodemailer from "nodemailer";
import Payroll from "../models/payroll.model.js";
import Employee from "../models/employee.model.js";
import BaseDAO from './base.dao.js';

function getEnvValue(key, defaultValue = null) {
  const value = process.env[key];
  if (!value) return defaultValue;
  return value.replace(/^["']|["']$/g, '').trim();
}

function isSMTPConfigured() {
  const host = getEnvValue('SMTP_HOST');
  const user = getEnvValue('SMTP_USER');
  const pass = getEnvValue('SMTP_PASS');
  return !!(host && user && pass);
}

function createTransporter() {
  if (!isSMTPConfigured()) {
    throw new Error("SMTP chưa được cấu hình.");
  }

  const host = getEnvValue('SMTP_HOST');
  const port = Number(getEnvValue('SMTP_PORT')) || 587;
  const secure = getEnvValue('SMTP_SECURE') === "true";
  const user = getEnvValue('SMTP_USER');
  const pass = getEnvValue('SMTP_PASS');

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    tls: { rejectUnauthorized: false },
  });
}

class PayrollDAO extends BaseDAO {
  async injectDB(conn) {
    // initialize DAO with DB connection if needed (Mongoose models are already imported)
    // kept for API compatibility: call this from src/config/db.js
    return;
  }

  constructor() {
    super(Payroll);
  }

  async sendMonthlyPayrollEmail(employeeId) {
    try {
      if (!isSMTPConfigured()) {
        throw new Error("SMTP chưa cấu hình.");
      }

      // Lấy tháng hiện tại
      const now = new Date();
      const month = now.getMonth() + 1;
      const year = now.getFullYear();

      // Lấy payroll tháng hiện tại
      const payroll = await Payroll.findOne({
        employee_id: employeeId,
        paydate: {
          $gte: new Date(year, month - 1, 1),
          $lte: new Date(year, month, 0),
        },
      }).populate("employee_id");

      if (!payroll) {
        throw new Error("Không tìm thấy bảng lương tháng này.");
      }

      const employee = payroll.employee_id;
      if (!employee.email) {
        throw new Error("Nhân viên không có email.");
      }

      const email = employee.email;
      const name = employee.fullname || "Nhân viên";

      const html = `
        <h3>Bảng lương tháng ${month}/${year}</h3>
        <p>Xin chào <b>${name}</b>,</p>
        <p>Dưới đây là thông tin bảng lương của bạn:</p>
        <ul>
          <li><strong>Lương cơ bản:</strong> ${payroll.basic_salary} VND</li>
          <li><strong>Thưởng:</strong> ${payroll.bonus} VND</li>
          <li><strong>Khấu trừ:</strong> ${payroll.deductions} VND</li>
          <li><strong>Lương thực nhận:</strong> ${payroll.net_salary} VND</li>
        </ul>
        <p>Trân trọng,</p>
        <p>Phòng Kế Toán</p>
      `;

      const transporter = createTransporter();
      const fromEmail = getEnvValue('FROM_EMAIL') || getEnvValue('SMTP_USER');

      await transporter.sendMail({
        from: fromEmail,
        to: email,
        subject: `Bảng lương tháng ${month}/${year}`,
        html,
      });

      return { success: true, message: `Đã gửi email cho ${name}` };
    } catch (err) {
      console.error("❌ Lỗi sendMonthlyPayrollEmail:", err);
      throw err;
    }
  }

  // Gửi hàng loạt
  async sendBulkMonthlyPayroll(employees = []) {
    const results = [];

    for (const employeeId of employees) {
      try {
        const result = await this.sendMonthlyPayrollEmail(employeeId);
        results.push({ employeeId, status: "success", message: result.message });
      } catch (err) {
        results.push({
          employeeId,
          status: "failed",
          message: err.message,
        });
      }
    }

    return results;
  }

  // Gửi email cho payroll cụ thể (theo payroll_id)
  async sendPayrollEmailByPayrollId(payrollId) {
    try {
      if (!isSMTPConfigured()) {
        throw new Error("SMTP chưa cấu hình.");
      }

      // Lấy payroll với thông tin employee
      const payroll = await Payroll.findById(payrollId).populate("employee_id");

      if (!payroll) {
        throw new Error("Không tìm thấy bảng lương.");
      }

      const employee = payroll.employee_id;
      if (!employee) {
        throw new Error("Không tìm thấy thông tin nhân viên.");
      }

      if (!employee.email) {
        throw new Error("Nhân viên không có email.");
      }

      const email = employee.email;
      const name = employee.fullname || "Nhân viên";

      // Lấy thông tin tháng/năm từ paydate
      const paydate = payroll.paydate ? new Date(payroll.paydate) : new Date();
      const month = paydate.getMonth() + 1;
      const year = paydate.getFullYear();

      // Format số tiền với dấu phẩy
      const formatCurrency = (amount) => {
        return amount ? amount.toLocaleString('vi-VN') : '0';
      };

      const html = `
        <h3>Bảng lương tháng ${month}/${year}</h3>
        <p>Xin chào <b>${name}</b>,</p>
        <p>Bảng lương của bạn đã được cập nhật. Dưới đây là thông tin chi tiết:</p>
        <ul>
          <li><strong>Lương cơ bản:</strong> ${formatCurrency(payroll.basic_salary)} VND</li>
          <li><strong>Thưởng:</strong> ${formatCurrency(payroll.bonus || 0)} VND</li>
          <li><strong>Khấu trừ:</strong> ${formatCurrency(payroll.deductions || 0)} VND</li>
          <li><strong>Lương thực nhận:</strong> <strong style="color: #2563eb;">${formatCurrency(payroll.net_salary)} VND</strong></li>
        </ul>
        <p>Ngày thanh toán: ${paydate.toLocaleDateString('vi-VN')}</p>
        <p>Trân trọng,<br/>Phòng Kế Toán</p>
      `;

      const transporter = createTransporter();
      const fromEmail = getEnvValue('FROM_EMAIL') || getEnvValue('SMTP_USER');

      await transporter.sendMail({
        from: fromEmail,
        to: email,
        subject: `Bảng lương tháng ${month}/${year} - Đã cập nhật`,
        html,
      });

      return { success: true, message: `Đã gửi email cho ${name}` };
    } catch (err) {
      console.error("❌ Lỗi sendPayrollEmailByPayrollId:", err);
      throw err;
    }
  }
}

export default new PayrollDAO()