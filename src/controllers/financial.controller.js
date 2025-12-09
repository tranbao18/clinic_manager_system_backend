import FinancialDAO from "../dao/financial.dao.js";

class FinancialController {
  // =======================================
  // LẤY TỒN KHO TỪNG LOẠI DƯỢC PHẨM
  // =======================================
  async getMedicineInventory(req, res) {
    try {
      const list = await FinancialDAO.getMedicineInventoryList();
      return res.json({
        success: true,
        data: list
      });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ success: false });
    }
  }

  // =======================================
  // TỔNG SỐ LƯỢNG TỒN KHO (tất cả thuốc)
  // =======================================
  async getTotalMedicineQuantity(req, res) {
    try {
      const total = await FinancialDAO.getTotalMedicineQuantity();
      return res.json({
        success: true,
        total_quantity: total
      });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ success: false });
    }
  }

  // =======================================
  // TỔNG GIÁ TRỊ TỒN KHO
  // =======================================
  async getTotalMedicineValue(req, res) {
    try {
      const total = await FinancialDAO.getTotalMedicineValue();
      return res.json({
        success: true,
        total_value: total
      });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ success: false });
    }
  }

  // ==================================================
  // 1) API thu – chi theo ngày
  // ==================================================
  async getCashflow(req, res) {
    try {
      const { startDate, endDate } = req.query;
      const start = new Date(startDate);
      const end = new Date(endDate);
      end.setHours(23, 59, 59);

      const data = await FinancialDAO.getFinancialSummary(start, end);

      return res.json({
        success: true,
        range: `${startDate} → ${endDate}`,
        data
      });
    } catch (err) {
      console.log(err);
      return res.status(500).json({ success: false });
    }
  }

  // ==================================================
  // 2) API thu – chi theo tháng
  // ==================================================
  async getCashflowByMonth(req, res) {
    try {
      const { startDate, endDate } = req.query;
      const start = new Date(startDate);
      const end = new Date(endDate);
      end.setHours(23, 59, 59);

      const data = await FinancialDAO.getFinancialSummaryByMonth(start, end);

      return res.json({
        success: true,
        type: "monthly",
        range: `${startDate} → ${endDate}`,
        data
      });
    } catch (err) {
      console.log(err);
      return res.status(500).json({ success: false });
    }
  }

  // ==================================================
  // 3) API thu – chi theo năm
  // ==================================================
  async getCashflowByYear(req, res) {
    try {
      const { startYear, endYear } = req.query;

      const start = new Date(`${startYear}-01-01`);
      const end = new Date(`${endYear}-12-31`);
      end.setHours(23, 59, 59);

      const data = await FinancialDAO.getFinancialSummaryByYear(start, end);

      return res.json({
        success: true,
        type: "yearly",
        range: `${startYear} → ${endYear}`,
        data
      });
    } catch (err) {
      console.log(err);
      return res.status(500).json({ success: false });
    }
  }

  // ==================================================
  // 4) API tính lãi/lỗ
  // ==================================================
  async getProfitLossDaily(req, res) {
    try {
      const { startDate, endDate } = req.query;

      const start = new Date(startDate);
      const end = new Date(endDate);
      end.setHours(23, 59, 59);

      const { income, medicineCost, payrollCost } =
        await FinancialDAO.getFinancialSummary(start, end);

      // Convert về object dạng key/value ngày => số tiền
      const mapToObj = (arr) =>
        Object.fromEntries(arr.map((d) => [d._id, d.total]));

      const incomeMap = mapToObj(income);
      const medicineMap = mapToObj(medicineCost);
      const payrollMap = mapToObj(payrollCost);

      // Ghép các ngày
      const result = {};

      const curr = new Date(start);
      while (curr <= end) {
        const day = curr.toISOString().slice(0, 10);

        const thu = incomeMap[day] || 0;
        const chiThuoc = medicineMap[day] || 0;
        const chiLuong = payrollMap[day] || 0;
        const loiNhuan = thu - (chiThuoc + chiLuong);

        result[day] = {
          income: thu,
          medicineCost: chiThuoc,
          payrollCost: chiLuong,
          profit: loiNhuan
        };

        curr.setDate(curr.getDate() + 1);
      }

      return res.json({
        success: true,
        type: "profit-loss-daily",
        data: result
      });
    } catch (err) {
      console.log(err);
      return res.status(500).json({ success: false });
    }
  }

  async getProfitLossMonthly(req, res) {
    try {
        const { startDate, endDate } = req.query;

        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59);

        const { income, medicineCost, payrollCost } =
        await FinancialDAO.getFinancialSummaryByMonth(start, end);

        const incomeMap = FinancialDAO.mapByKey(income);
        const medicineMap = FinancialDAO.mapByKey(medicineCost);
        const payrollMap = FinancialDAO.mapByKey(payrollCost);

        const result = {}; // YYYY-MM → data

        // Tạo danh sách tháng trong khoảng
        const curr = new Date(start);
        while (curr <= end) {
        const key = curr.toISOString().slice(0, 7); // YYYY-MM

        const thu = incomeMap[key] || 0;
        const chiThuoc = medicineMap[key] || 0;
        const chiLuong = payrollMap[key] || 0;
        const loiNhuan = thu - (chiThuoc + chiLuong);

        result[key] = {
            income: thu,
            medicineCost: chiThuoc,
            payrollCost: chiLuong,
            profit: loiNhuan
        };

        curr.setMonth(curr.getMonth() + 1);
        }

        return res.json({
        success: true,
        type: "profit-loss-monthly",
        data: result
        });
    } catch (err) {
        console.log(err);
        return res.status(500).json({ success: false });
    }
  }

  async getProfitLossYearly(req, res) {
    try {
        const { startYear, endYear } = req.query;

        const start = new Date(`${startYear}-01-01`);
        const end = new Date(`${endYear}-12-31`);
        end.setHours(23, 59, 59);

        const { income, medicineCost, payrollCost } =
        await FinancialDAO.getFinancialSummaryByYear(start, end);

        const incomeMap = FinancialDAO.mapByKey(income);
        const medicineMap = FinancialDAO.mapByKey(medicineCost);
        const payrollMap = FinancialDAO.mapByKey(payrollCost);

        const result = {}; // YYYY → data

        for (let year = parseInt(startYear); year <= parseInt(endYear); year++) {
        const key = `${year}`;

        const thu = incomeMap[key] || 0;
        const chiThuoc = medicineMap[key] || 0;
        const chiLuong = payrollMap[key] || 0;
        const loiNhuan = thu - (chiThuoc + chiLuong);

        result[key] = {
            income: thu,
            medicineCost: chiThuoc,
            payrollCost: chiLuong,
            profit: loiNhuan
        };
        }

        return res.json({
        success: true,
        type: "profit-loss-yearly",
        data: result
        });
    } catch (err) {
        console.log(err);
        return res.status(500).json({ success: false });
    }
  }
}

export default new FinancialController();