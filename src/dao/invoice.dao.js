import Invoice from '../models/invoice.model.js';
import BaseDAO from './base.dao.js';

class InvoiceDAO extends BaseDAO {
  async injectDB(conn) {
    // initialize DAO with DB connection if needed (Mongoose models are already imported)
    // kept for API compatibility: call this from src/config/db.js
    return;
  }

  constructor() {
    super(Invoice);
  }
}

export default new InvoiceDAO()