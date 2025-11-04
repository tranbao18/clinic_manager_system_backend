import Appointment from '../models/appointment.model.js';
import BaseDAO from './base.dao.js';

class AppointmentDAO extends BaseDAO {
  async injectDB(conn) {
    // initialize DAO with DB connection if needed (Mongoose models are already imported)
    // kept for API compatibility: call this from src/config/db.js
    return;
  }

  constructor() {
    super(Appointment);
  }

  async findDoctorAppoint(doctor_id) {
    if (!usersModel) throw new Error('Users DAO has not been initialized. Call injectDB(conn) first.');
    return usersModel.find({ doctor_id }).exec();
  }

  async findPatientAppoint(patient_id) {
    if (!usersModel) throw new Error('Users DAO has not been initialized. Call injectDB(conn) first.');
    return usersModel.find({ patient_id }).exec();
  }
}

export default new AppointmentDAO()