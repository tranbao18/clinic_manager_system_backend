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
  
  async findByPatientId(id) {
    return await this.model.findOne({ patient_id: id, disabled: false })
                           .populate('appointment_id')
                           .populate('patient_id');
  }
}

export default new InvoiceDAO()