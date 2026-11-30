import { Router } from "express";
import { createReport } from "../controllers/reportController.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import upload from "../middleware/productUpload.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
router.post("/", asyncHandler(authenticate), requireRole("customer"), upload.single("evidenceImage"), asyncHandler(createReport));
export default router;
