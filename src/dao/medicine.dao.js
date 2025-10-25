import Medicine from '../models/medicine.model.js';
import BaseDAO from './base.dao.js';
class MedicineDAO extends BaseDAO {
  async injectDB(conn) {
    // initialize DAO with DB connection if needed (Mongoose models are already imported)
    // kept for API compatibility: call this from src/config/db.js
    return;
  }

  constructor() {
    super(Medicine);
  }
}

export default new MedicineDAO()