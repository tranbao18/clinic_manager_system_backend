import MedicalRecord from '../models/medicalRecord.model.js';
import BaseDAO from './base.dao.js';
class MedicalRecordDAO extends BaseDAO {
  async injectDB(conn) {
    // initialize DAO with DB connection if needed (Mongoose models are already imported)
    // kept for API compatibility: call this from src/config/db.js
    return;
  }

  constructor() {
    super(MedicalRecord);
  }
}

export default new MedicalRecordDAO()