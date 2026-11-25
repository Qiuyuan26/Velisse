import { Router } from "express";
import { subscribe } from "../controllers/newsletterController.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.post("/", asyncHandler(subscribe));

export default router;
