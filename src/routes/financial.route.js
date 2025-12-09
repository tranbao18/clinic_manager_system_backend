import express from "express";
import FinancialController from "../controllers/financial.controller.js";
import authMiddleware from "../../middleware/auth.middleware.js";

const router = express.Router();

router.get(
  "/medicine/inventory",
  authMiddleware(["Admin", "Accountant"]),
  FinancialController.getMedicineInventory
);
router.get(
  "/medicine/inventory/quantity",
  authMiddleware(["Admin", "Accountant"]),
  FinancialController.getTotalMedicineQuantity
);
router.get(
  "/medicine/inventory/value",
  authMiddleware(["Admin", "Accountant"]),
  FinancialController.getTotalMedicineValue
);

router.get(
  "/cashflow",
  authMiddleware(["Admin", "Accountant"]),
  FinancialController.getCashflow
);
router.get(
  "/cashflow/month",
  authMiddleware(["Admin", "Accountant"]),
  FinancialController.getCashflowByMonth
);
router.get(
  "/cashflow/year",
  authMiddleware(["Admin", "Accountant"]),
  FinancialController.getCashflowByYear
);

router.get(
  "/profit-loss/daily",
  authMiddleware(["Admin", "Accountant"]),
  FinancialController.getProfitLossDaily
);
router.get(
  "/profit-loss/monthly",
  authMiddleware(["Admin", "Accountant"]),
  FinancialController.getProfitLossMonthly
);
router.get(
  "/profit-loss/yearly",
  authMiddleware(["Admin", "Accountant"]),
  FinancialController.getProfitLossYearly
);

export default router;
