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
    return;
  }

  constructor() {
    super(Payroll);
  }

  //---------------------------------------------
  // 1) GỬI THEO EMPLOYEE ID (tháng hiện tại)
  //---------------------------------------------
  async sendMonthlyPayrollEmail(employeeId) {
    try {
      if (!isSMTPConfigured()) {
        throw new Error("SMTP chưa cấu hình.");
      }

      const now = new Date();
      const month = now.getMonth() + 1;
      const year = now.getFullYear();

      const payroll = await Payroll.findOne({
        employee_id: employeeId,
        paydate: {
          $gte: new Date(year, month - 1, 1),
          $lte: new Date(year, month, 0),
        },
      }).populate("employee_id");

      if (!payroll) throw new Error("Không tìm thấy bảng lương tháng này.");

      return await this._sendEmailForPayroll(payroll);
    } catch (err) {
      throw err;
    }
  }

  //---------------------------------------------
  // 2) GỬI THEO PAYROLL ID
  //---------------------------------------------
  async sendPayrollByPayrollId(payrollId) {
    try {
      if (!isSMTPConfigured()) {
        throw new Error("SMTP chưa cấu hình.");
      }

      const payroll = await Payroll.findById(payrollId).populate("employee_id");
      if (!payroll) throw new Error("Không tìm thấy bảng lương.");

      return await this._sendEmailForPayroll(payroll);
    } catch (err) {
      throw err;
    }
  }

  //---------------------------------------------
  // 3) HÀM DÙNG CHUNG ĐỂ GỬI EMAIL
  //---------------------------------------------
  async _sendEmailForPayroll(payroll) {
    const employee = payroll.employee_id;
    if (!employee.email) throw new Error("Nhân viên không có email.");

    const email = employee.email;
    const name = employee.fullname || "Nhân viên";

    const date = new Date(payroll.paydate);
    const month = date.getMonth() + 1;
    const year = date.getFullYear();

    const html = `
      <h3>Bảng lương tháng ${month}/${year}</h3>
      <p>Xin chào <b>${name}</b>,</p>
      <ul>
        <li><strong>Lương cơ bản:</strong> ${payroll.basic_salary} VND</li>
        <li><strong>Thưởng:</strong> ${payroll.bonus} VND</li>
        <li><strong>Khấu trừ:</strong> ${payroll.deductions} VND</li>
        <li><strong>Lương thực nhận:</strong> ${payroll.net_salary} VND</li>
      </ul>
      <p>Trân trọng,<br>Phòng Kế Toán</p>
    `;

    const transporter = createTransporter();
    const fromEmail = getEnvValue("FROM_EMAIL") || getEnvValue("SMTP_USER");

    await transporter.sendMail({
      from: fromEmail,
      to: email,
      subject: `Bảng lương tháng ${month}/${year}`,
      html,
    });

    return { success: true, message: `Đã gửi email cho ${name}` };
  }

  //---------------------------------------------
  // 4) Gửi hàng loạt theo employee_id
  //---------------------------------------------
  async sendBulkMonthlyPayroll(employees = []) {
    const results = [];

    for (const employeeId of employees) {
      try {
        const result = await this.sendMonthlyPayrollEmail(employeeId);
        results.push({ employeeId, status: "success", message: result.message });
      } catch (err) {
        results.push({ employeeId, status: "failed", message: err.message });
      }
    }

    return results;
  }

  //---------------------------------------------
  // 5) Gửi hàng loạt theo payroll_id
  //---------------------------------------------
  async sendBulkPayrollByIds(payrollIds = []) {
    const results = [];

    for (const id of payrollIds) {
      try {
        const result = await this.sendPayrollByPayrollId(id);
        results.push({ payrollId: id, status: "success", message: result.message });
      } catch (err) {
        results.push({ payrollId: id, status: "failed", message: err.message });
      }
    }

    return results;
  }
}

export default new PayrollDAO();