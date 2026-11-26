import { Router } from "express";
import { createAdmin, getVerificationDocument, listAdminMessageOrders, listAdmins, listReports, listVerificationQueue, reviewVerification, updateReport } from "../controllers/adminController.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
router.use(asyncHandler(authenticate), requireRole("admin"));
router.get("/verifications", asyncHandler(listVerificationQueue));
router.get("/verifications/:id/document", asyncHandler(getVerificationDocument));
router.patch("/verifications/:id", asyncHandler(reviewVerification));
router.get("/reports", asyncHandler(listReports));
router.patch("/reports/:id", asyncHandler(updateReport));
router.get("/message-orders", asyncHandler(listAdminMessageOrders));
router.get("/admins", asyncHandler(listAdmins));
router.post("/admins", asyncHandler(createAdmin));
export default router;
