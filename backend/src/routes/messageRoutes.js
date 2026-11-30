import { Router } from "express";
import { countUnreadOrderMessages, listOrderMessages, sendOrderMessage } from "../controllers/messageController.js";
import { authenticate } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.use(asyncHandler(authenticate));
router.get("/unread", asyncHandler(countUnreadOrderMessages));
router.get("/:orderId", asyncHandler(listOrderMessages));
router.post("/:orderId", asyncHandler(sendOrderMessage));

export default router;
