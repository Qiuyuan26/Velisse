import { Router } from "express";
import { getProductImage } from "../controllers/productImageController.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
router.get("/:id", asyncHandler(getProductImage));
export default router;
