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

  // Override findAll to populate referenced fields for medical records
  async findAll(filter = {}) {
    if (filter.disabled === undefined) {
      filter.disabled = false;
    }
    return await this.model.find(filter)
      .populate('doctor_id', 'fullname')
      .populate('appointment_id')
      .populate('patient_id')
      .populate('prescriptions.medicine_id', 'name unit price')
      .sort({ created_at: -1 })
      .exec();
  }

  // Hard delete (permanent) - actually removes document from DB
  async hardDelete(id) {
    return await this.model.findByIdAndDelete(id);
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