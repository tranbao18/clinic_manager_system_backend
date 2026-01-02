import AppointmentDAO from '../dao/appointment.dao.js';
import MedicalRecordDAO from '../dao/medicalRecord.dao.js';
import InvoiceDAO from '../dao/invoice.dao.js';

class AppointmentService {
  async deleteCascade(appointmentId) {
    const appointment = await AppointmentDAO.findById(appointmentId);

    if (!appointment) {
      throw new Error('Appointment not found');
    }

    if (appointment.status === 'Completed') {
      throw new Error('Completed appointment cannot be deleted');
    }

    await MedicalRecordDAO.model.updateMany(
      { appointment_id: appointmentId, disabled: false },
      { disabled: true }
    );

    await InvoiceDAO.model.updateMany(
      { appointment_id: appointmentId, disabled: false },
      { disabled: true }
    );

    return AppointmentDAO.delete(appointmentId);
  }

  async restoreCascade(appointmentId) {
    const appointment = await AppointmentDAO.findById(appointmentId);

    if (!appointment) {
      throw new Error('Appointment not found');
    }

    if (appointment.status === 'Completed') {
      throw new Error('Completed appointment cannot be deleted');
    }

    await MedicalRecordDAO.model.updateMany(
      { appointment_id: appointmentId, disabled: true },
      { disabled: false }
    );

    await InvoiceDAO.model.updateMany(
      { appointment_id: appointmentId, disabled: true },
      { disabled: false }
    );

    return AppointmentDAO.restore(appointmentId);
  }
}

export default new AppointmentService();