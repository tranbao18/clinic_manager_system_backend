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
}

export default new AppointmentDAO()