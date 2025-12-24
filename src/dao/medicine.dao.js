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

  // Soft-delete many (set disabled: true)
  async deleteMany(ids = []) {
    if (!Array.isArray(ids) || ids.length === 0) return null;
    return await this.model.updateMany({ _id: { $in: ids } }, { disabled: true });
  }

  // Hard-delete many (permanent removal)
  async hardDeleteMany(ids = []) {
    if (!Array.isArray(ids) || ids.length === 0) return null;
    return await this.model.deleteMany({ _id: { $in: ids } });
  }
}

export default new MedicineDAO()