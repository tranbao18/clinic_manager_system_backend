import dao from '../dao/medicineImport.dao.js';
import Medicine from '../models/medicine.model.js';
import MedicineImport from '../models/medicineImport.model.js';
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
        skipped: 0, // ✅ các dòng bị bỏ qua (trùng tên thuốc + nhà cung cấp)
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

      // Hàm chuẩn hóa key header: bỏ dấu tiếng Việt, khoảng trắng, ký tự đặc biệt, về lowercase
      const normalizeKey = (key = "") =>
        String(key)
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "");

      // Hàm chuẩn hóa tên để so sánh (bỏ dấu, lowercase, trim)
      const normalizeName = (str = "") =>
        String(str)
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .trim();

      // Xử lý file Excel (.xlsx, .xls)
      if (file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
        file.mimetype === 'application/vnd.ms-excel') {
        const workbook = XLSX.read(file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];

        // Đọc dạng mảng 2D để tự xác định dòng header, bỏ qua dòng tiêu đề như "DỮ LIỆU IMPORT..."
        const rows = XLSX.utils.sheet_to_json(worksheet, {
          header: 1,
          defval: "",
        });

        if (rows.length === 0) {
          return res.status(400).json({ error: 'File không chứa dữ liệu hợp lệ' });
        }

        // Tìm dòng header: có ít nhất cột tên thuốc + nhà cung cấp + mã lô + số lượng + giá nhập
        let headerRowIndex = -1;
        let fallbackHeaderIndex = -1; // Dòng đầu tiên có dữ liệu để làm fallback
        let colIndex = {
          medicineName: -1,
          supplier: -1,
          batchcode: -1,
          quantity: -1,
          unitPrice: -1,
          expiryDate: -1,
          importDate: -1,
          importerName: -1,
          // Các cột để tạo medicine mới nếu chưa có
          category: -1,
          unit: -1,
          price: -1, // giá bán
        };

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          if (!Array.isArray(row)) continue;

          // Tìm dòng đầu tiên có dữ liệu để làm fallback
          const hasAnyValue = row.some((cell) => String(cell || "").trim() !== "");
          if (hasAnyValue && fallbackHeaderIndex === -1) {
            fallbackHeaderIndex = i;
          }

          // Reset colIndex cho mỗi dòng để tránh tích lũy từ dòng trước
          const currentColIndex = {
            medicineName: -1,
            supplier: -1,
            batchcode: -1,
            quantity: -1,
            unitPrice: -1,
            expiryDate: -1,
            importDate: -1,
            importerName: -1,
            category: -1,
            unit: -1,
            price: -1,
          };

          row.forEach((cell, idx) => {
            const norm = normalizeKey(String(cell || ""));
            // Tên thuốc - ưu tiên "tenthuoc", "thuoc", "medicine", tránh match với "soluong"
            if ((norm.includes("tenthuoc") || norm.includes("thuoc") || norm === "medicine" || (norm === "name" && !norm.includes("soluong"))) && currentColIndex.medicineName === -1) {
              currentColIndex.medicineName = idx;
            }
            // Nhà cung cấp - chỉ match chính xác
            if ((norm.includes("nhacungcap") || norm === "supplier") && currentColIndex.supplier === -1) {
              currentColIndex.supplier = idx;
            }
            // Mã lô - chỉ match chính xác
            if ((norm.includes("malo") || norm === "batchcode") && currentColIndex.batchcode === -1) {
              currentColIndex.batchcode = idx;
            }
            // Số lượng - chỉ match chính xác, KHÔNG match với "name" hoặc "tenthuoc"
            if ((norm.includes("soluong") || norm === "quantity") &&
              currentColIndex.quantity === -1 &&
              !norm.includes("name") &&
              !norm.includes("tenthuoc") &&
              !norm.includes("thuoc")) {
              currentColIndex.quantity = idx;
            }
            // Giá nhập - tránh nhầm với giá bán
            if ((norm.includes("gianhap") || norm === "unitprice" || norm === "importprice") &&
              !norm.includes("giaban") &&
              currentColIndex.unitPrice === -1) {
              currentColIndex.unitPrice = idx;
            }
            // Hạn sử dụng
            if ((norm.includes("hansudung") || norm === "expirydate") && currentColIndex.expiryDate === -1) {
              currentColIndex.expiryDate = idx;
            }
            // Ngày nhập
            if ((norm.includes("ngaynhap") || norm === "importdate") && currentColIndex.importDate === -1) {
              currentColIndex.importDate = idx;
            }
            // Người nhập
            if ((norm.includes("nguoinhap") || norm === "importer" || norm === "importedby") && currentColIndex.importerName === -1) {
              currentColIndex.importerName = idx;
            }
            // Các cột để tạo medicine mới
            if ((norm.includes("danhmuc") || norm === "category") && currentColIndex.category === -1) {
              currentColIndex.category = idx;
            }
            if ((norm.includes("donvi") || norm === "unit") && currentColIndex.unit === -1) {
              currentColIndex.unit = idx;
            }
            // Giá bán - tránh nhầm với giá nhập
            if ((norm.includes("giaban") || (norm === "price" && !norm.includes("gianhap"))) && currentColIndex.price === -1) {
              currentColIndex.price = idx;
            }
          });

          // Kiểm tra các cột không được trùng nhau (trừ các cột optional)
          const requiredCols = [
            currentColIndex.medicineName,
            currentColIndex.supplier,
            currentColIndex.batchcode,
            currentColIndex.quantity,
            currentColIndex.unitPrice,
            currentColIndex.expiryDate,
            currentColIndex.importDate,
            currentColIndex.importerName
          ];
          const hasDuplicates = requiredCols.some((val, idx) =>
            val !== -1 && requiredCols.indexOf(val) !== idx
          );

          // Xác nhận header hợp lệ nếu có ít nhất các cột bắt buộc và không trùng nhau
          if (
            currentColIndex.medicineName !== -1 &&
            currentColIndex.supplier !== -1 &&
            currentColIndex.batchcode !== -1 &&
            currentColIndex.quantity !== -1 &&
            currentColIndex.unitPrice !== -1 &&
            currentColIndex.expiryDate !== -1 &&
            currentColIndex.importDate !== -1 &&
            currentColIndex.importerName !== -1 &&
            !hasDuplicates
          ) {
            colIndex = currentColIndex;
            headerRowIndex = i;
            break;
          }
        }

        // Nếu không tìm được header theo tên cột, dùng fallback với mapping mặc định
        if (headerRowIndex === -1) {
          if (fallbackHeaderIndex !== -1) {
            headerRowIndex = fallbackHeaderIndex;
            // Mapping mặc định theo thứ tự cột thông thường:
            // 0: Tên thuốc, 1: Danh mục, 2: Đơn vị, 3: Giá bán, 4: Nhà cung cấp, 5: Mã lô, 6: Số lượng, 7: Giá nhập, 8: Hạn sử dụng, 9: Ngày nhập, 10: Người nhập
            colIndex = {
              medicineName: 0,
              category: 1,
              unit: 2,
              price: 3,
              supplier: 4,
              batchcode: 5,
              quantity: 6,
              unitPrice: 7,
              expiryDate: 8,
              importDate: 9,
              importerName: 10,
            };
            console.warn("⚠️ Không nhận diện được header theo tên cột, dùng fallback header tại dòng", headerRowIndex, "với mapping mặc định");
          } else {
            console.error("Không tìm thấy dòng header hợp lệ trong file Excel");
            return res.status(400).json({
              error:
                "Không tìm thấy dòng tiêu đề (header) hợp lệ. Vui lòng kiểm tra lại file Excel theo đúng cấu trúc mẫu.",
            });
          }
        }

        console.log("📄 Medicine Import header row index:", headerRowIndex);
        console.log("📄 Medicine Import column index:", colIndex);

        // Từ dòng sau header trở đi là data
        imports = [];
        for (let i = headerRowIndex + 1; i < rows.length; i++) {
          const row = rows[i];
          if (!Array.isArray(row)) continue;

          const medicineName = (colIndex.medicineName !== -1 ? row[colIndex.medicineName] : "") || "";
          const supplier = (colIndex.supplier !== -1 ? row[colIndex.supplier] : "") || "";
          const batchcode = (colIndex.batchcode !== -1 ? row[colIndex.batchcode] : "") || "";
          const quantityRaw = (colIndex.quantity !== -1 ? row[colIndex.quantity] : "") || 0;
          const unitPriceRaw = (colIndex.unitPrice !== -1 ? row[colIndex.unitPrice] : "") || 0;
          const expiryDateRaw = (colIndex.expiryDate !== -1 ? row[colIndex.expiryDate] : "") || "";
          const importDateRaw = (colIndex.importDate !== -1 ? row[colIndex.importDate] : "") || "";
          const importerName = (colIndex.importerName !== -1 ? row[colIndex.importerName] : "") || "";

          // Các cột để tạo medicine mới nếu chưa có
          const categoryStr = (colIndex.category !== -1 ? row[colIndex.category] : "") || "";
          const unit = (colIndex.unit !== -1 ? row[colIndex.unit] : "") || "";
          const priceRaw = (colIndex.price !== -1 ? row[colIndex.price] : "") || 0;

          // Xử lý số lượng: loại bỏ dấu phẩy phân cách hàng nghìn và parse
          let quantity = 0;
          if (quantityRaw !== undefined && quantityRaw !== null && quantityRaw !== '') {
            if (typeof quantityRaw === 'number') {
              quantity = quantityRaw;
            } else {
              const quantityStr = String(quantityRaw).trim();
              // Loại bỏ dấu phẩy phân cách hàng nghìn, khoảng trắng và các ký tự không phải số
              const cleanedQuantity = quantityStr.replace(/,/g, '').replace(/\s/g, '').replace(/[^\d.]/g, '');
              quantity = parseFloat(cleanedQuantity) || 0;
            }
          }

          // Debug log cho 3 dòng đầu nếu quantity = 0
          if (quantity === 0 && imports.length < 3) {
            console.log(`⚠️ Row ${i + 1} - quantityRaw:`, quantityRaw, 'quantity:', quantity, 'colIndex.quantity:', colIndex.quantity);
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

          // Xử lý giá bán (để tạo medicine mới)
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
            ? String(categoryStr).split(',').map(cat => cat.trim()).filter(Boolean)
            : [];

          // Bỏ qua các dòng trống hoàn toàn
          if (!medicineName && !supplier && !batchcode && !quantity && !unitPrice) {
            continue;
          }

          // Bỏ qua nếu đây thực chất là dòng header bị lọt vào
          const normMedicineName = normalizeName(medicineName);
          if (!normMedicineName || normMedicineName === normalizeName("Tên thuốc") || normMedicineName === normalizeName("Thuốc")) {
            continue;
          }

          imports.push({
            medicineName: String(medicineName).trim(),
            supplier: String(supplier).trim(),
            batchcode: String(batchcode).trim(),
            quantity: quantity,
            unit_price: unitPrice,
            expiry_date: expiryDateRaw,
            import_date: importDateRaw,
            importerName: String(importerName).trim(),
            // Thông tin để tạo medicine mới
            category: categories,
            unit: String(unit).trim(),
            price: price,
            // i là index 0-based trong sheet, +1 để ra số dòng thực tế trong Excel
            rowNumber: i + 1
          });
        }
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

      // Kiểm tra trùng trong file import (tên thuốc + nhà cung cấp)
      const seenInFile = new Set();
      const normalizeForComparison = (name, supplier) =>
        `${normalizeName(name)}|${normalizeName(supplier)}`;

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

          // Kiểm tra trùng trong file import (tên thuốc + nhà cung cấp)
          const fileKey = normalizeForComparison(importData.medicineName, importData.supplier);
          if (seenInFile.has(fileKey)) {
            results.skipped++;
            results.errors.push({
              row: importData.rowNumber,
              medicine: importData.medicineName,
              error: `Trùng với dòng khác trong file: thuốc "${importData.medicineName}" + nhà cung cấp "${importData.supplier}"`,
              type: 'skipped'
            });
            continue;
          }
          seenInFile.add(fileKey);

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

          // Kiểm tra trùng trong DB (tên thuốc + nhà cung cấp)
          const existingImport = await MedicineImport.findOne({
            medicine_id: medicine._id,
            supplier: { $regex: new RegExp(`^${importData.supplier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
            disabled: false
          });

          if (existingImport) {
            results.skipped++;
            results.errors.push({
              row: importData.rowNumber,
              medicine: importData.medicineName,
              error: `Đã tồn tại trong hệ thống: thuốc "${importData.medicineName}" + nhà cung cấp "${importData.supplier}"`,
              type: 'skipped'
            });
            continue;
          }

          // Tạo nhập thuốc (nếu trùng tên thuốc nhưng khác nhà cung cấp → vẫn tạo item mới)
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
          // Các lỗi thực sự (không phải duplicate) được tính là "failed"
          results.failed++;
          results.errors.push({
            row: importData.rowNumber,
            medicine: importData.medicineName,
            error: err.message,
            type: 'failed'
          });
        }
      }

      res.json({
        message: `Import hoàn tất: ${results.success} thành công, ${results.failed} thất bại, ${results.skipped} bỏ qua`,
        success: results.success,
        failed: results.failed,
        skipped: results.skipped,
        errors: results.errors
      });
    } catch (err) {
      console.error('Import error:', err);
      res.status(500).json({ error: err.message || 'Lỗi khi import file' });
    }
  };
}

export default new MedicineImportController();