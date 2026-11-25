import { Router } from "express";
import {
  archiveProduct,
  confirmOrder,
  createProduct,
  dispatchOrder,
  listDeliveryAgents,
  listSellerOrders,
  listSellerProducts,
  sellerAnalytics,
  updateProduct,
} from "../controllers/sellerController.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import upload from "../middleware/productUpload.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.use(asyncHandler(authenticate), requireRole("seller"));
router.get("/products", asyncHandler(listSellerProducts));
router.post("/products", upload.single("image"), asyncHandler(createProduct));
router.patch("/products/:id", upload.single("image"), asyncHandler(updateProduct));
router.delete("/products/:id", asyncHandler(archiveProduct));
router.get("/analytics", asyncHandler(sellerAnalytics));
router.get("/orders", asyncHandler(listSellerOrders));
router.get("/delivery-agents", asyncHandler(listDeliveryAgents));
router.patch("/orders/:id/confirm", asyncHandler(confirmOrder));
router.patch("/orders/:id/dispatch", asyncHandler(dispatchOrder));

export default router;
