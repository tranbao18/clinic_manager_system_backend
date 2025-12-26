import express from "express";
import ReportController from "../controllers/report.controller.js";
import authMiddleware from "../../middleware/auth.middleware.js";

const router = express.Router();

router.get(
  "/medicine/inventory",
  authMiddleware(["Admin", "Accountant"]),
  ReportController.getMedicineInventory
);
router.get(
  "/medicine/inventory/quantity",
  authMiddleware(["Admin", "Accountant"]),
  ReportController.getTotalMedicineQuantity
);
router.get(
  "/medicine/inventory/value",
  authMiddleware(["Admin", "Accountant"]),
  ReportController.getTotalMedicineValue
);

router.get(
  "/cashflow",
  authMiddleware(["Admin", "Accountant"]),
  ReportController.getCashflow
);
router.get(
  "/cashflow/month",
  authMiddleware(["Admin", "Accountant"]),
  ReportController.getCashflowByMonth
);
router.get(
  "/cashflow/year",
  authMiddleware(["Admin", "Accountant"]),
  ReportController.getCashflowByYear
);

router.get(
  "/profit-loss/daily",
  authMiddleware(["Admin", "Accountant"]),
  ReportController.getProfitLossDaily
);
router.get(
  "/profit-loss/monthly",
  authMiddleware(["Admin", "Accountant"]),
  ReportController.getProfitLossMonthly
);
router.get(
  "/profit-loss/yearly",
  authMiddleware(["Admin", "Accountant"]),
  ReportController.getProfitLossYearly
);

// Export reports (CSV or HTML for printing)
router.get("/export", authMiddleware(["Admin", "Accountant"]), ReportController.exportReport);

export default router;
