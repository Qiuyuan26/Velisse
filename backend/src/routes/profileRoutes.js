import { Router } from "express";
import { getProfile, updateShippingAddress } from "../controllers/profileController.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.use(asyncHandler(authenticate), requireRole("customer"));
router.get("/", asyncHandler(getProfile));
router.patch("/shipping-address", asyncHandler(updateShippingAddress));

export default router;
