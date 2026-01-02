import MedicineDAO from '../dao/medicine.dao.js';
import MedicineImportDAO from '../dao/medicineImport.dao.js';
import PurchaseTransactionDAO from '../dao/purchaseTransaction.dao.js';

class MedicineService {
  async deleteCascade(medicineId) {
    await MedicineImportDAO.model.updateMany(
      { medicine_id: medicineId, disabled: false },
      { disabled: true }
    );

    await PurchaseTransactionDAO.model.updateMany(
      { medicine_id: medicineId, disabled: false },
      { disabled: true }
    );

    return MedicineDAO.delete(medicineId);
  }

  async restoreCascade(medicineId) {
    await MedicineImportDAO.model.updateMany(
      { medicine_id: medicineId, disabled: true },
      { disabled: false }
    );

    await PurchaseTransactionDAO.model.updateMany(
      { medicine_id: medicineId, disabled: true },
      { disabled: false }
    );

    return MedicineDAO.restore(medicineId);
  }
}

export default new MedicineService();