import Payroll from '../models/payroll.model.js';
import BaseDAO from './base.dao.js';
export default class PayrollDAO extends BaseDAO {
  static async injectDB(conn) {
    // initialize DAO with DB connection if needed (Mongoose models are already imported)
    // kept for API compatibility: call this from src/config/db.js
    return;
  }

  constructor() {
    super(Payroll);
  }
}