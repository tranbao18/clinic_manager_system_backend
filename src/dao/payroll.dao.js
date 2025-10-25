import Payroll from '../models/payroll.model.js';
import BaseDAO from './base.dao.js';
class PayrollDAO extends BaseDAO {
  async injectDB(conn) {
    // initialize DAO with DB connection if needed (Mongoose models are already imported)
    // kept for API compatibility: call this from src/config/db.js
    return;
  }

  constructor() {
    super(Payroll);
  }
}

export default new PayrollDAO()