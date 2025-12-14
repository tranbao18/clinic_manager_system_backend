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
      // Truyền query params vào dao để hỗ trợ filter disabled
      const filter = {};
      if (req.query.disabled !== undefined) {
        filter.disabled = req.query.disabled === 'true';
      }
      const result = await dao.findAll(filter);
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

      // Hàm parse date từ nhiều format
      const parseDate = (dateStr) => {
        if (!dateStr) return null;

        const str = String(dateStr).trim();

        // Nếu đã là Date object
        if (dateStr instanceof Date) {
          return dateStr;
        }

        // Nếu là number (Excel date serial)
        if (typeof dateStr === 'number') {
          // Excel date serial number (số ngày từ 1/1/1900)
          const excelEpoch = new Date(1899, 11, 30);
          const date = new Date(excelEpoch.getTime() + dateStr * 24 * 60 * 60 * 1000);
          return date;
        }

        // Thử parse ISO format (YYYY-MM-DD)
        if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
          return new Date(str);
        }

        // Thử parse d/m/Y format (11/11/2025) - ưu tiên format Việt Nam
        const dmyMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        if (dmyMatch) {
          const [, day, month, year] = dmyMatch;
          // Kiểm tra nếu day > 12 thì chắc chắn là d/m/Y, nếu không thì thử cả hai
          if (parseInt(day) > 12) {
            // Chắc chắn là d/m/Y
            return new Date(year, month - 1, day);
          } else {
            // Có thể là d/m/Y hoặc m/d/Y, ưu tiên d/m/Y (format Việt Nam)
            return new Date(year, month - 1, day);
          }
        }

        // Fallback: thử parse với Date constructor
        const parsed = new Date(str);
        if (!isNaN(parsed.getTime())) {
          return parsed;
        }

        return null;
      };

      // Xử lý file Excel (.xlsx, .xls)
      if (file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
        file.mimetype === 'application/vnd.ms-excel') {
        const workbook = XLSX.read(file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(worksheet);

        // Log để debug - chỉ log dòng đầu tiên
        if (data.length > 0) {
          console.log('Sample row keys:', Object.keys(data[0]));
          console.log('Sample row data:', data[0]);
        }

        imports = data.map((row, index) => {
          // Đọc tên thuốc với nhiều tên cột có thể
          const medicineName = row['Tên thuốc'] || row['Tên'] || row['Thuốc'] || row['Medicine'] || row['medicine'] || row['name'] || row['Name'] || '';
          const supplier = row['Nhà cung cấp'] || row['Supplier'] || row['supplier'] || '';
          const batchcode = row['Mã lô'] || row['Batchcode'] || row['batchcode'] || '';
          const quantity = row['Số lượng'] || row['Quantity'] || row['quantity'] || 0;

          // Thông tin để tạo medicine nếu chưa có
          const categoryStr = row['Danh mục'] || row['Category'] || row['category'] || '';
          const unit = row['Đơn vị'] || row['Unit'] || row['unit'] || '';

          // Tìm giá bán (khác với giá nhập)
          let priceRaw = 0;
          const priceKeys = ['Giá bán', 'Giá', 'Price', 'price', 'Gia ban', 'gia ban'];
          for (const key of priceKeys) {
            if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
              priceRaw = row[key];
              break;
            }
          }

          // Xử lý giá bán
          let price = 0;
          if (priceRaw !== undefined && priceRaw !== null && priceRaw !== '') {
            if (typeof priceRaw === 'number') {
              price = priceRaw;
            } else {
              const priceStr = String(priceRaw).trim();
              const cleanedPrice = priceStr.replace(/,/g, '').replace(/\s/g, '').replace(/[^\d.]/g, '');
              price = parseFloat(cleanedPrice) || 0;
            }
          }

          // Xử lý danh mục (có thể là string phân cách bằng dấu phẩy)
          const categories = categoryStr
            ? categoryStr.split(',').map(cat => cat.trim()).filter(Boolean)
            : [];

          // Tìm giá nhập với nhiều tên cột có thể (ưu tiên "Giá nhập", tránh nhầm với "Giá bán")
          let unitPriceRaw = 0;
          const importPriceKeys = ['Giá nhập', 'Gia nhap', 'Unit Price', 'unit_price', 'Import Price', 'import_price'];
          for (const key of importPriceKeys) {
            if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
              unitPriceRaw = row[key];
              break;
            }
          }

          // Nếu không tìm thấy, tìm trong tất cả keys có chứa "giá nhập" hoặc "import price"
          if (!unitPriceRaw || unitPriceRaw === 0) {
            const allKeys = Object.keys(row);
            const priceKey = allKeys.find(key => {
              const lowerKey = key.toLowerCase();
              return (lowerKey.includes('giá nhập') || lowerKey.includes('gia nhap') ||
                lowerKey.includes('import price') || lowerKey.includes('unit price')) &&
                !lowerKey.includes('giá bán') && !lowerKey.includes('gia ban');
            });
            if (priceKey) {
              unitPriceRaw = row[priceKey];
            }
          }

          // Xử lý giá nhập: loại bỏ dấu phẩy phân cách hàng nghìn
          let unitPrice = 0;
          if (unitPriceRaw !== undefined && unitPriceRaw !== null && unitPriceRaw !== '') {
            if (typeof unitPriceRaw === 'number') {
              unitPrice = unitPriceRaw;
            } else {
              const priceStr = String(unitPriceRaw).trim();
              const cleanedPrice = priceStr.replace(/,/g, '').replace(/\s/g, '').replace(/[^\d.]/g, '');
              unitPrice = parseFloat(cleanedPrice) || 0;
            }
          }

          const expiryDateRaw = row['Hạn sử dụng'] || row['Expiry Date'] || row['expiry_date'] || '';
          const importDateRaw = row['Ngày nhập'] || row['Import Date'] || row['import_date'] || '';
          const importerName = row['Người nhập'] || row['Importer'] || row['imported_by'] || '';

          return {
            medicineName: String(medicineName).trim(),
            supplier: String(supplier).trim(),
            batchcode: String(batchcode).trim(),
            quantity: parseFloat(quantity) || 0,
            unit_price: unitPrice,
            expiry_date: expiryDateRaw,
            import_date: importDateRaw,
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

          // Thông tin để tạo medicine nếu chưa có
          const categoryStr = row['Danh mục'] || row['Category'] || row['category'] || '';
          const unit = row['Đơn vị'] || row['Unit'] || row['unit'] || '';

          // Tìm giá bán (khác với giá nhập)
          let priceRaw = 0;
          const priceKeys = ['Giá bán', 'Giá', 'Price', 'price', 'Gia ban', 'gia ban'];
          for (const key of priceKeys) {
            if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
              priceRaw = row[key];
              break;
            }
          }

          // Xử lý giá bán
          let price = 0;
          if (priceRaw !== undefined && priceRaw !== null && priceRaw !== '') {
            if (typeof priceRaw === 'number') {
              price = priceRaw;
            } else {
              const priceStr = String(priceRaw).trim();
              const cleanedPrice = priceStr.replace(/,/g, '').replace(/\s/g, '').replace(/[^\d.]/g, '');
              price = parseFloat(cleanedPrice) || 0;
            }
          }

          // Xử lý danh mục (có thể là string phân cách bằng dấu phẩy)
          const categories = categoryStr
            ? categoryStr.split(',').map(cat => cat.trim()).filter(Boolean)
            : [];

          // Tìm giá nhập với nhiều tên cột có thể (ưu tiên "Giá nhập", tránh nhầm với "Giá bán")
          let unitPriceRaw = 0;
          const importPriceKeys = ['Giá nhập', 'Gia nhap', 'Unit Price', 'unit_price', 'Import Price', 'import_price'];
          for (const key of importPriceKeys) {
            if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
              unitPriceRaw = row[key];
              break;
            }
          }

          // Nếu không tìm thấy, tìm trong tất cả keys có chứa "giá nhập" hoặc "import price"
          if (!unitPriceRaw || unitPriceRaw === 0) {
            const allKeys = Object.keys(row);
            const priceKey = allKeys.find(key => {
              const lowerKey = key.toLowerCase();
              return (lowerKey.includes('giá nhập') || lowerKey.includes('gia nhap') ||
                lowerKey.includes('import price') || lowerKey.includes('unit price')) &&
                !lowerKey.includes('giá bán') && !lowerKey.includes('gia ban');
            });
            if (priceKey) {
              unitPriceRaw = row[priceKey];
            }
          }

          // Xử lý giá nhập: loại bỏ dấu phẩy phân cách hàng nghìn
          let unitPrice = 0;
          if (unitPriceRaw !== undefined && unitPriceRaw !== null && unitPriceRaw !== '') {
            if (typeof unitPriceRaw === 'number') {
              unitPrice = unitPriceRaw;
            } else {
              const priceStr = String(unitPriceRaw).trim();
              const cleanedPrice = priceStr.replace(/,/g, '').replace(/\s/g, '').replace(/[^\d.]/g, '');
              unitPrice = parseFloat(cleanedPrice) || 0;
            }
          }

          const expiryDateRaw = row['Hạn sử dụng'] || row['Expiry Date'] || row['expiry_date'] || '';
          const importDateRaw = row['Ngày nhập'] || row['Import Date'] || row['import_date'] || '';
          const importerName = row['Người nhập'] || row['Importer'] || row['imported_by'] || '';

          return {
            medicineName: String(medicineName).trim(),
            supplier: String(supplier).trim(),
            batchcode: String(batchcode).trim(),
            quantity: parseFloat(quantity) || 0,
            unit_price: unitPrice,
            expiry_date: expiryDateRaw,
            import_date: importDateRaw,
            importerName: String(importerName).trim(),
            // Thông tin để tạo medicine
            category: categories,
            unit: String(unit).trim(),
            price: price,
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

          // Tìm medicine theo tên - không phân biệt hoa/thường
          let medicine = await Medicine.findOne({
            name: { $regex: new RegExp(`^${importData.medicineName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
            disabled: false
          });

          // Nếu không tìm thấy, tự động tạo medicine mới
          if (!medicine) {
            // Kiểm tra các trường bắt buộc để tạo medicine
            if (!importData.unit) {
              throw new Error(`Không tìm thấy thuốc "${importData.medicineName}" và không có thông tin đơn vị để tạo mới (dòng ${importData.rowNumber}). Vui lòng thêm cột "Đơn vị" vào file.`);
            }

            if (!importData.price || importData.price <= 0) {
              throw new Error(`Không tìm thấy thuốc "${importData.medicineName}" và không có giá bán hợp lệ để tạo mới (dòng ${importData.rowNumber}). Vui lòng thêm cột "Giá bán" vào file.`);
            }

            // Tạo medicine mới
            const medicineData = {
              name: importData.medicineName,
              category: importData.category || [],
              unit: importData.unit,
              price: importData.price,
              disabled: false
            };

            medicine = await Medicine.create(medicineData);
            console.log(`✅ Đã tự động tạo thuốc mới: ${importData.medicineName} (ID: ${medicine._id})`);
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

          // Parse dates với nhiều format
          const expiryDate = parseDate(importData.expiry_date);
          const importDate = parseDate(importData.import_date);

          if (!expiryDate || isNaN(expiryDate.getTime())) {
            throw new Error(`Hạn sử dụng không hợp lệ: ${importData.expiry_date} (dòng ${importData.rowNumber}). Định dạng hỗ trợ: d/m/Y hoặc YYYY-MM-DD`);
          }
          if (!importDate || isNaN(importDate.getTime())) {
            throw new Error(`Ngày nhập không hợp lệ: ${importData.import_date} (dòng ${importData.rowNumber}). Định dạng hỗ trợ: d/m/Y hoặc YYYY-MM-DD`);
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