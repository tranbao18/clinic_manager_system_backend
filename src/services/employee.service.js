import EmployeeDAO from '../dao/employee.dao.js';
import UserDAO from '../dao/user.dao.js';
import AppointmentDAO from '../dao/appointment.dao.js';
import PayrollDAO from '../dao/payroll.dao.js';
import MedicalRecordDAO from '../dao/medicalRecord.dao.js';

class EmployeeService {
  async deleteCascade(employeeId, hard = false) {
    if (hard) {
        await AppointmentDAO.model.deleteMany({ doctor_id: employeeId });
        await UserDAO.model.deleteMany({ employee_id: employeeId });
        // await PayrollDAO.model.deleteMany({ employee_id: employeeId });
        await MedicalRecordDAO.model.deleteMany({ doctor_id: employeeId });
        return EmployeeDAO.hardDelete(employeeId);
    }
    await AppointmentDAO.model.updateMany(
      { doctor_id: employeeId, disabled: false },
      { disabled: true }
    );

    await UserDAO.model.updateMany(
      { employee_id: employeeId, disabled: false },
      { disabled: true }
    );

    await PayrollDAO.model.updateMany(
      { employee_id: employeeId, disabled: false },
      { disabled: true }
    );

    await MedicalRecordDAO.model.updateMany(
      { doctor_id: employeeId, disabled: false },
      { disabled: true }
    );

    return EmployeeDAO.delete(employeeId);
  }

  async restoreCascade(employeeId) {
    await AppointmentDAO.model.updateMany(
      { doctor_id: employeeId, disabled: true },
      { disabled: false }
    );

    await UserDAO.model.updateMany(
      { employee_id: employeeId, disabled: true },
      { disabled: false }
    );

    await PayrollDAO.model.updateMany(
      { employee_id: employeeId, disabled: true },
      { disabled: false }
    );

    await MedicalRecordDAO.model.updateMany(
      { doctor_id: employeeId, disabled: true },
      { disabled: false }
    );

    return EmployeeDAO.restore(employeeId);
  }
}

export default new EmployeeService();