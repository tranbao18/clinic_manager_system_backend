import Employee from "../models/employee.model.js";
import BaseDAO from './base.dao.js';

let employeeModel = null;

export default class EmployeeDAO extends BaseDAO {
  static async injectDB(conn) {
    if (employeeModel) return;
    employeeModel = Employee;
    return;
  }
  constructor() {
    super(Employee);
  }

  // Tạo employee từ front-end input (tạm chưa có shift_schedule)
  static async createEmployee(data) {
    try {
      if (!employeeModel) throw new Error('Employee DAO has not been initialized. Call injectDB(conn) first.');
      // bỏ shift_schedule nếu bị dính data
      const { shift_schedule, ...payload } = data || {};
      const doc = await employeeModel.create(payload);
      return doc.toObject();
    } catch (e) {
      console.error('EmployeeDAO.createEmployee error:', e);
      throw e;
    }
  }

  static async findById(id) {
    if (!employeeModel) throw new Error('Employee DAO has not been initialized. Call injectDB(conn) first.');
    return employeeModel.findById(id).exec();
  }
}