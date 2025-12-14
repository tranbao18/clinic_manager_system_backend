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

  async findAll(filter = {}) {
    if (filter.disabled === undefined) {
      filter.disabled = false;
    }
    // Sử dụng lean() để trả về plain objects thay vì Mongoose documents
    return await this.model.find(filter).lean();
  }
}

export default new MedicineDAO()