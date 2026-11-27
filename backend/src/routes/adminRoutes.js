import { Router } from "express";
import {
  confirmFakeProduct,
  createAdmin,
  deactivateReportedSeller,
  getReportEvidence,
  getVerificationDocument,
  listAffectedOrders,
  listAdmins,
  listReports,
  listVerificationQueue,
  recordManualRefund,
  removeAdmin,
  reviewVerification,
  setSellerResponseDeadline,
  updateReport,
} from "../controllers/adminController.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
router.use(asyncHandler(authenticate), requireRole("admin"));
router.get("/verifications", asyncHandler(listVerificationQueue));
router.get("/verifications/:id/document", asyncHandler(getVerificationDocument));
router.patch("/verifications/:id", asyncHandler(reviewVerification));
router.get("/reports", asyncHandler(listReports));
router.get("/reports/:id/evidence", asyncHandler(getReportEvidence));
router.put("/reports/:id/seller-deadline", asyncHandler(setSellerResponseDeadline));
router.post("/reports/:id/confirm-fake", asyncHandler(confirmFakeProduct));
router.post("/reports/:id/deactivate-seller", asyncHandler(deactivateReportedSeller));
router.get("/reports/:id/affected-orders", asyncHandler(listAffectedOrders));
router.post("/reports/:id/orders/:orderId/refunds", asyncHandler(recordManualRefund));
router.patch("/reports/:id", asyncHandler(updateReport));
router.get("/admins", asyncHandler(listAdmins));
router.post("/admins", asyncHandler(createAdmin));
router.delete("/admins/:id", asyncHandler(removeAdmin));
export default router;
