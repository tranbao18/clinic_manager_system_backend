import Medicine from '../models/medicine.model.js';
import BaseDAO from './base.dao.js';

class MedicineDAO extends BaseDAO {
  async injectDB(conn) {
    return;
  }

  constructor() {
    super(Medicine);
  }

  async findAll(filter = {}) {
    if (filter.disabled === undefined) {
      filter.disabled = false;
    }
    return await this.model.find(filter).lean();
  }

  async deleteMany(ids = []) {
    if (!Array.isArray(ids) || ids.length === 0) return null;
    return await this.model.updateMany({ _id: { $in: ids } }, { disabled: true });
  }

  async hardDeleteMany(ids = []) {
    if (!Array.isArray(ids) || ids.length === 0) return null;
    return await this.model.deleteMany({ _id: { $in: ids } });
  }
}

export default new MedicineDAO()