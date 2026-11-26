import { Router } from "express";
import { cancelOrder, createOrder, listCustomerOrders } from "../controllers/orderController.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.use(asyncHandler(authenticate), requireRole("customer"));
router.get("/", asyncHandler(listCustomerOrders));
router.post("/", asyncHandler(createOrder));
router.patch("/:id/cancel", asyncHandler(cancelOrder));

export default router;
