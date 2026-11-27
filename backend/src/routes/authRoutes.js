import { Router } from "express";
import { getOwnVerificationDocument, login, register, resubmitVerification } from "../controllers/authController.js";
import asyncHandler from "../utils/asyncHandler.js";
import verificationUpload from "../middleware/verificationUpload.js";
import { authenticate, requireRole } from "../middleware/auth.js";

const router = Router();

router.post("/register", verificationUpload.single("verificationDocument"), asyncHandler(register));
router.post("/login", asyncHandler(login));
router.get("/verification-document", asyncHandler(authenticate), requireRole("seller", "delivery"), asyncHandler(getOwnVerificationDocument));
router.post("/verification-document", asyncHandler(authenticate), requireRole("seller", "delivery"), verificationUpload.single("verificationDocument"), asyncHandler(resubmitVerification));

export default router;
