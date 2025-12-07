import dao from '../dao/invoice.dao.js';
import medicalRecordDao from '../dao/medicalRecord.dao.js';

class InvoiceController {
  async create(req, res) {
    try {
      const result = await dao.create(req.body);
      res.status(201).json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async createFromMedicalRecord(req, res) {
    try {
      const { medicalRecordId } = req.params;
      
      // Lấy medical record với đầy đủ thông tin
      const medicalRecord = await medicalRecordDao.model
        .findOne({ _id: medicalRecordId, disabled: false })
        .populate('patient_id')
        .populate('appointment_id')
        .populate('prescriptions.medicine_id', 'name unit price')
        .exec();

      if (!medicalRecord) {
        return res.status(404).json({ error: 'Hồ sơ y tế không tồn tại' });
      }

      // Kiểm tra có appointment_id không
      if (!medicalRecord.appointment_id) {
        return res.status(400).json({ 
          error: 'Hồ sơ y tế phải có lịch hẹn để tạo hóa đơn. Vui lòng liên kết hồ sơ với lịch hẹn trước.' 
        });
      }

      // Kiểm tra có prescriptions không
      if (!medicalRecord.prescriptions || medicalRecord.prescriptions.length === 0) {
        return res.status(400).json({ 
          error: 'Hồ sơ y tế phải có toa thuốc để tạo hóa đơn' 
        });
      }

      // Tính tổng tiền từ prescriptions
      let totalAmount = 0;
      for (const prescription of medicalRecord.prescriptions) {
        const medicine = prescription.medicine_id;
        if (medicine && medicine.price && prescription.quantity) {
          totalAmount += Number(medicine.price) * Number(prescription.quantity);
        }
      }

      if (totalAmount === 0) {
        return res.status(400).json({ 
          error: 'Tổng tiền bằng 0. Vui lòng kiểm tra giá thuốc và số lượng.' 
        });
      }

      // Kiểm tra xem đã có invoice cho appointment này chưa
      const appointmentId = medicalRecord.appointment_id._id || medicalRecord.appointment_id;
      const existingInvoice = await dao.model.findOne({ 
        appointment_id: appointmentId, 
        disabled: false 
      });

      if (existingInvoice) {
        return res.status(400).json({ 
          error: 'Hóa đơn đã tồn tại cho lịch hẹn này',
          invoice_id: existingInvoice._id
        });
      }

      // Lấy patient_id
      const patientId = medicalRecord.patient_id._id || medicalRecord.patient_id;

      // Tạo invoice mới
      const invoiceData = {
        patient_id: patientId,
        appointment_id: appointmentId,
        total_amount: totalAmount,
        status: 'Unpaid'
      };

      const result = await dao.create(invoiceData);
      
      // Populate để trả về đầy đủ thông tin
      const populatedInvoice = await dao.model
        .findById(result._id)
        .populate('patient_id')
        .populate('appointment_id')
        .exec();

      res.status(201).json(populatedInvoice);
    } catch (err) {
      console.error('Error creating invoice from medical record:', err);
      res.status(500).json({ error: err.message });
    }
  };

  async findAll(req, res) {
    try {
      const result = await dao.findAll();
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async findById(req, res) {
    try {
      const result = await dao.findById(req.params.id);
      if (!result) return res.status(404).json({ message: 'Not found' });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async update(req, res) {
    try {
      const result = await dao.update(req.params.id, req.body);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async remove(req, res) {
    try {
      await dao.delete(req.params.id);
      res.json({ message: 'Deleted' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };
  
  async findByPatientId(req, res) {
    try {
      const result = await dao.findByPatientId(req.params.id);
      if (!result) return res.status(404).json({ message: 'Not found' });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };
}

export default new InvoiceController();