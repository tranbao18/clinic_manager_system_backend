import dao from '../dao/medicine.dao.js';
import MedicineImport from '../models/medicineImport.model.js';
import XLSX from 'xlsx';
import { parse } from 'csv-parse/sync';

class MedicineController {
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

      // Tính số lượng còn lại cho mỗi thuốc từ medicine-imports
      const medicinesWithInventory = await Promise.all(
        result.map(async (medicine) => {
          // Với lean(), medicine đã là plain object
          const medicineId = medicine._id;

          const inventory = await MedicineImport.aggregate([
            {
              $match: {
                medicine_id: medicineId,
                disabled: false,
                remaining: { $gt: 0 }
              }
            },
            {
              $group: {
                _id: null,
                total_remaining: { $sum: '$remaining' }
              }
            }
          ]);

          const totalRemaining = inventory.length > 0 ? inventory[0].total_remaining : 0;

          return {
            ...medicine,
            total_remaining: totalRemaining
          };
        })
      );

      res.json(medicinesWithInventory);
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
      let medicines = [];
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

        // Log để debug - chỉ log dòng đầu tiên
        if (data.length > 0) {
          console.log('Sample row keys:', Object.keys(data[0]));
          console.log('Sample row data:', data[0]);
        }

        medicines = data.map((row, index) => {
          const name = row['Tên thuốc'] || row['Tên'] || row['name'] || row['Name'] || '';
          const categoryStr = row['Danh mục'] || row['Category'] || row['category'] || '';
          const unit = row['Đơn vị'] || row['Unit'] || row['unit'] || '';

          // Tìm giá với nhiều tên cột có thể - tìm trong tất cả keys
          let priceRaw = 0;
          const priceKeys = ['Giá', 'Giá (VNĐ)', 'Giá(VNĐ)', 'Price', 'price', 'Gia', 'gia', 'GIA'];
          for (const key of priceKeys) {
            if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
              priceRaw = row[key];
              break;
            }
          }

          // Nếu không tìm thấy, tìm trong tất cả keys có chứa "giá" hoặc "price"
          if (!priceRaw || priceRaw === 0) {
            const allKeys = Object.keys(row);
            const priceKey = allKeys.find(key =>
              key.toLowerCase().includes('giá') ||
              key.toLowerCase().includes('price') ||
              key.toLowerCase().includes('gia')
            );
            if (priceKey) {
              priceRaw = row[priceKey];
            }
          }

          // Xử lý category: có thể là string hoặc string phân cách bởi dấu phẩy
          let categories = [];
          if (categoryStr) {
            categories = categoryStr.split(',').map(c => c.trim()).filter(c => c);
            // Giới hạn tối đa 3 danh mục
            if (categories.length > 3) {
              categories = categories.slice(0, 3);
            }
          }

          // Xử lý giá: loại bỏ dấu phẩy/phẩy chấm phân cách hàng nghìn và parse
          let price = 0;
          if (priceRaw !== undefined && priceRaw !== null && priceRaw !== '') {
            // Nếu đã là số thì dùng luôn
            if (typeof priceRaw === 'number') {
              price = priceRaw;
            } else {
              // Chuyển sang string và loại bỏ các ký tự không phải số (trừ dấu chấm cho số thập phân)
              const priceStr = String(priceRaw).trim();
              // Loại bỏ dấu phẩy phân cách hàng nghìn (ví dụ: 42,000 -> 42000)
              // Loại bỏ khoảng trắng và các ký tự đặc biệt
              const cleanedPrice = priceStr.replace(/,/g, '').replace(/\s/g, '').replace(/[^\d.]/g, '');
              price = parseFloat(cleanedPrice) || 0;
            }
          }

          // Log để debug nếu giá = 0 (chỉ log 3 dòng đầu)
          if (price === 0 && index < 3) {
            console.log(`Row ${index + 2} - priceRaw:`, priceRaw, 'price:', price, 'name:', name);
          }

          return {
            name: String(name).trim(),
            category: categories,
            unit: String(unit).trim(),
            price: price,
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

        medicines = records.map((row, index) => {
          const name = row['Tên thuốc'] || row['Tên'] || row['name'] || row['Name'] || '';
          const categoryStr = row['Danh mục'] || row['Category'] || row['category'] || '';
          const unit = row['Đơn vị'] || row['Unit'] || row['unit'] || '';

          // Tìm giá với nhiều tên cột có thể - tìm trong tất cả keys
          let priceRaw = 0;
          const priceKeys = ['Giá', 'Giá (VNĐ)', 'Giá(VNĐ)', 'Price', 'price', 'Gia', 'gia', 'GIA'];
          for (const key of priceKeys) {
            if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
              priceRaw = row[key];
              break;
            }
          }

          // Nếu không tìm thấy, tìm trong tất cả keys có chứa "giá" hoặc "price"
          if (!priceRaw || priceRaw === 0) {
            const allKeys = Object.keys(row);
            const priceKey = allKeys.find(key =>
              key.toLowerCase().includes('giá') ||
              key.toLowerCase().includes('price') ||
              key.toLowerCase().includes('gia')
            );
            if (priceKey) {
              priceRaw = row[priceKey];
            }
          }

          let categories = [];
          if (categoryStr) {
            categories = categoryStr.split(',').map(c => c.trim()).filter(c => c);
            if (categories.length > 3) {
              categories = categories.slice(0, 3);
            }
          }

          // Xử lý giá: loại bỏ dấu phẩy/phẩy chấm phân cách hàng nghìn và parse
          let price = 0;
          if (priceRaw !== undefined && priceRaw !== null && priceRaw !== '') {
            // Nếu đã là số thì dùng luôn
            if (typeof priceRaw === 'number') {
              price = priceRaw;
            } else {
              // Chuyển sang string và loại bỏ các ký tự không phải số (trừ dấu chấm cho số thập phân)
              const priceStr = String(priceRaw).trim();
              // Loại bỏ dấu phẩy phân cách hàng nghìn (ví dụ: 42,000 -> 42000)
              // Loại bỏ khoảng trắng và các ký tự đặc biệt
              const cleanedPrice = priceStr.replace(/,/g, '').replace(/\s/g, '').replace(/[^\d.]/g, '');
              price = parseFloat(cleanedPrice) || 0;
            }
          }

          return {
            name: String(name).trim(),
            category: categories,
            unit: String(unit).trim(),
            price: price,
            rowNumber: index + 2
          };
        });
      } else {
        return res.status(400).json({ error: 'Định dạng file không được hỗ trợ. Vui lòng sử dụng file Excel (.xlsx, .xls) hoặc CSV (.csv)' });
      }

      // Validate và import từng thuốc
      for (const medicine of medicines) {
        try {
          if (!medicine.name || medicine.name.length < 2) {
            throw new Error(`Tên thuốc không hợp lệ (dòng ${medicine.rowNumber})`);
          }
          if (!medicine.unit) {
            throw new Error(`Đơn vị không được để trống (dòng ${medicine.rowNumber})`);
          }
          if (!medicine.price || medicine.price <= 0) {
            throw new Error(`Giá phải lớn hơn 0 (dòng ${medicine.rowNumber})`);
          }

          await dao.create({
            name: medicine.name,
            category: medicine.category,
            unit: medicine.unit,
            price: medicine.price
          });
          results.success++;
        } catch (err) {
          results.failed++;
          results.errors.push({
            row: medicine.rowNumber,
            name: medicine.name,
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

export default new MedicineController();