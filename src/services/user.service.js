import UserDAO from '../dao/user.dao.js';
import EmployeeDAO from '../dao/employee.dao.js';
import PatientDAO from '../dao/patient.dao.js';

class UserService {
  async deleteCascade(userId) {
    await EmployeeDAO.model.updateMany(
      { user_id: userId },
      { disabled: true }
    );

    await PatientDAO.model.updateMany(
      { user_id: userId },
      { disabled: true }
    );

    return UserDAO.delete(userId);
  }
}

export default new UserService();