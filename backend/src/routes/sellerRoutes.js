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
  updateProductVariantImage,
  updateProductVariantStock,
} from "../controllers/sellerController.js";
import { authenticate, requireRole, requireVerified } from "../middleware/auth.js";
import upload from "../middleware/productUpload.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.use(asyncHandler(authenticate), requireRole("seller"));
router.get("/products", asyncHandler(listSellerProducts));
router.post("/products", requireVerified, upload.fields([{ name: "image", maxCount: 1 }, { name: "galleryImages", maxCount: 8 }, { name: "variantImages", maxCount: 8 }]), asyncHandler(createProduct));
router.patch("/products/:id", requireVerified, upload.fields([{ name: "image", maxCount: 1 }, { name: "galleryImages", maxCount: 8 }]), asyncHandler(updateProduct));
router.patch("/products/:id/variants/:variantId", requireVerified, asyncHandler(updateProductVariantStock));
router.patch("/products/:id/variants/:variantId/image", requireVerified, upload.single("image"), asyncHandler(updateProductVariantImage));
router.delete("/products/:id", requireVerified, asyncHandler(archiveProduct));
router.get("/analytics", asyncHandler(sellerAnalytics));
router.get("/orders", asyncHandler(listSellerOrders));
router.get("/delivery-agents", asyncHandler(listDeliveryAgents));
router.patch("/orders/:id/confirm", requireVerified, asyncHandler(confirmOrder));
router.patch("/orders/:id/dispatch", requireVerified, asyncHandler(dispatchOrder));

export default router;
