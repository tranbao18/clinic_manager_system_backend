import dao from '../dao/medicineImport.dao.js';
import Medicine from '../models/medicine.model.js';
import Employee from '../models/employee.model.js';
import XLSX from 'xlsx';
import { parse } from 'csv-parse/sync';

class MedicineImportController {
  async create(req, res) {
    try {
      const result = await dao.create(req.body);
      res.status(201).json(result);
    } catch (err) {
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

  async import(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Không có file được upload' });
      }

      const file = req.file;
      let imports = [];
      const results = {
        success: 0,
        failed: 0,
        errors: []
      };

      // Xử lý file Excel (.xlsx, .xls)
      if (file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
          file.mimetype === 'application/vnd.ms-excel') {
        const workbook = XLSX.read(file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(worksheet);

        imports = data.map((row, index) => {
          const medicineName = row['Tên thuốc'] || row['Thuốc'] || row['Medicine'] || row['medicine'] || '';
          const supplier = row['Nhà cung cấp'] || row['Supplier'] || row['supplier'] || '';
          const batchcode = row['Mã lô'] || row['Batchcode'] || row['batchcode'] || '';
          const quantity = row['Số lượng'] || row['Quantity'] || row['quantity'] || 0;
          const unitPrice = row['Giá nhập'] || row['Unit Price'] || row['unit_price'] || row['Giá'] || row['Price'] || 0;
          const expiryDate = row['Hạn sử dụng'] || row['Expiry Date'] || row['expiry_date'] || '';
          const importDate = row['Ngày nhập'] || row['Import Date'] || row['import_date'] || '';
          const importerName = row['Người nhập'] || row['Importer'] || row['imported_by'] || '';

          return {
            medicineName: String(medicineName).trim(),
            supplier: String(supplier).trim(),
            batchcode: String(batchcode).trim(),
            quantity: parseFloat(quantity) || 0,
            unit_price: parseFloat(unitPrice) || 0,
            expiry_date: expiryDate,
            import_date: importDate,
            importerName: String(importerName).trim(),
            rowNumber: index + 2
          };
        });
      }
      // Xử lý file CSV
      else if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
        const records = parse(file.buffer.toString('utf-8'), {
          columns: true,
          skip_empty_lines: true,
          trim: true
        });

        imports = records.map((row, index) => {
          const medicineName = row['Tên thuốc'] || row['Thuốc'] || row['Medicine'] || row['medicine'] || '';
          const supplier = row['Nhà cung cấp'] || row['Supplier'] || row['supplier'] || '';
          const batchcode = row['Mã lô'] || row['Batchcode'] || row['batchcode'] || '';
          const quantity = row['Số lượng'] || row['Quantity'] || row['quantity'] || 0;
          const unitPrice = row['Giá nhập'] || row['Unit Price'] || row['unit_price'] || row['Giá'] || row['Price'] || 0;
          const expiryDate = row['Hạn sử dụng'] || row['Expiry Date'] || row['expiry_date'] || '';
          const importDate = row['Ngày nhập'] || row['Import Date'] || row['import_date'] || '';
          const importerName = row['Người nhập'] || row['Importer'] || row['imported_by'] || '';

          return {
            medicineName: String(medicineName).trim(),
            supplier: String(supplier).trim(),
            batchcode: String(batchcode).trim(),
            quantity: parseFloat(quantity) || 0,
            unit_price: parseFloat(unitPrice) || 0,
            expiry_date: expiryDate,
            import_date: importDate,
            importerName: String(importerName).trim(),
            rowNumber: index + 2
          };
        });
      } else {
        return res.status(400).json({ error: 'Định dạng file không được hỗ trợ. Vui lòng sử dụng file Excel (.xlsx, .xls) hoặc CSV (.csv)' });
      }

      // Validate và import từng bản ghi
      for (const importData of imports) {
        try {
          // Validate
          if (!importData.medicineName) {
            throw new Error(`Tên thuốc không được để trống (dòng ${importData.rowNumber})`);
          }
          if (!importData.supplier) {
            throw new Error(`Nhà cung cấp không được để trống (dòng ${importData.rowNumber})`);
          }
          if (!importData.batchcode) {
            throw new Error(`Mã lô không được để trống (dòng ${importData.rowNumber})`);
          }
          if (!importData.quantity || importData.quantity <= 0) {
            throw new Error(`Số lượng phải lớn hơn 0 (dòng ${importData.rowNumber})`);
          }
          if (!importData.unit_price || importData.unit_price <= 0) {
            throw new Error(`Giá nhập phải lớn hơn 0 (dòng ${importData.rowNumber})`);
          }
          if (!importData.expiry_date) {
            throw new Error(`Hạn sử dụng không được để trống (dòng ${importData.rowNumber})`);
          }
          if (!importData.import_date) {
            throw new Error(`Ngày nhập không được để trống (dòng ${importData.rowNumber})`);
          }

          // Tìm medicine theo tên
          const medicine = await Medicine.findOne({ name: importData.medicineName });
          if (!medicine) {
            throw new Error(`Không tìm thấy thuốc: ${importData.medicineName} (dòng ${importData.rowNumber})`);
          }

          // Tìm employee theo tên (nếu có)
          let importedBy = null;
          if (importData.importerName) {
            const employee = await Employee.findOne({ fullname: importData.importerName });
            if (!employee) {
              throw new Error(`Không tìm thấy người nhập: ${importData.importerName} (dòng ${importData.rowNumber})`);
            }
            importedBy = employee._id;
          } else {
            // Nếu không có người nhập, lấy từ request (nếu có)
            importedBy = req.user?.employee_id || null;
            if (!importedBy) {
              throw new Error(`Người nhập không được để trống (dòng ${importData.rowNumber})`);
            }
          }

          // Parse dates
          const expiryDate = new Date(importData.expiry_date);
          const importDate = new Date(importData.import_date);
          
          if (isNaN(expiryDate.getTime())) {
            throw new Error(`Hạn sử dụng không hợp lệ: ${importData.expiry_date} (dòng ${importData.rowNumber})`);
          }
          if (isNaN(importDate.getTime())) {
            throw new Error(`Ngày nhập không hợp lệ: ${importData.import_date} (dòng ${importData.rowNumber})`);
          }

          // Tạo nhập thuốc
          await dao.create({
            medicine_id: medicine._id,
            supplier: importData.supplier,
            batchcode: importData.batchcode,
            quantity: importData.quantity,
            remaining: importData.quantity,
            unit_price: importData.unit_price,
            expiry_date: expiryDate,
            import_date: importDate,
            imported_by: importedBy
          });
          results.success++;
        } catch (err) {
          results.failed++;
          results.errors.push({
            row: importData.rowNumber,
            medicine: importData.medicineName,
            error: err.message
          });
        }
      }

      res.json({
        message: `Import hoàn tất: ${results.success} thành công, ${results.failed} thất bại`,
        success: results.success,
        failed: results.failed,
        errors: results.errors
      });
    } catch (err) {
      console.error('Import error:', err);
      res.status(500).json({ error: err.message || 'Lỗi khi import file' });
    }
  };
}

export default new MedicineImportController();