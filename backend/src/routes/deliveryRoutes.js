import { Router } from "express";
import { listAssignedOrders, updateDeliveryLocation, updateDeliveryStatus } from "../controllers/deliveryController.js";
import { authenticate, requireRole, requireVerified } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.use(asyncHandler(authenticate), requireRole("delivery"), requireVerified);
router.get("/orders", asyncHandler(listAssignedOrders));
router.patch("/orders/:id/status", asyncHandler(updateDeliveryStatus));
router.patch("/orders/:id/location", asyncHandler(updateDeliveryLocation));

export default router;
