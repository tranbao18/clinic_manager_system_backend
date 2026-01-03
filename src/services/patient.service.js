import PatientDAO from '../dao/patient.dao.js';
import AppointmentDAO from '../dao/appointment.dao.js';
import MedicalRecordDAO from '../dao/medicalRecord.dao.js';
import UserDAO from '../dao/user.dao.js';
import InvoiceDAO from '../dao/invoice.dao.js';

class PatientService {
  async deleteCascade(patientId, hard = false) {
    if (hard) {
      await AppointmentDAO.model.deleteMany({ patient_id: patientId });
      await MedicalRecordDAO.model.deleteMany({ patient_id: patientId });
      await UserDAO.model.deleteMany({ patient_id: patientId });
    //   await InvoiceDAO.model.deleteMany({ patient_id: patientId });
      return PatientDAO.hardDelete(patientId);
    }

    await AppointmentDAO.model.updateMany(
      { patient_id: patientId, disabled: false },
      { disabled: true }
    );

    await MedicalRecordDAO.model.updateMany(
      { patient_id: patientId, disabled: false },
      { disabled: true }
    );

    await UserDAO.model.updateMany(
      { patient_id: patientId, disabled: false },
      { disabled: true }
    );

    await InvoiceDAO.model.updateMany(
      { patient_id: patientId, disabled: false },
      { disabled: true }
    );

    return PatientDAO.delete(patientId);
  }

  async restoreCascade(patientId) {
    await AppointmentDAO.model.updateMany(
      { patient_id: patientId, disabled: true },
      { disabled: false }
    );

    await MedicalRecordDAO.model.updateMany(
      { patient_id: patientId, disabled: true },
      { disabled: false }
    );

    await UserDAO.model.updateMany(
      { patient_id: patientId, disabled: true },
      { disabled: false }
    );

    await InvoiceDAO.model.updateMany(
      { patient_id: patientId, disabled: true },
      { disabled: false }
    );

    return PatientDAO.restore(patientId);
  }
}

export default new PatientService();