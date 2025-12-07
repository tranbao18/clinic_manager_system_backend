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

  async findByPatientId(patient_id) {
    return await this.model.find({ patient_id, disabled: false })
      .populate('doctor_id', 'fullname')
      .populate('appointment_id')
      .populate('patient_id')
      .populate('prescriptions.medicine_id', 'name unit price')
      .sort({ created_at: -1 })
      .exec();
  }
}

export default new MedicalRecordDAO()