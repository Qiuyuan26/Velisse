import { Router } from "express";
import { countUnreadPrivateMessages, listPrivateMessageThreads, listPrivateMessages, sendPrivateMessage } from "../controllers/privateMessageController.js";
import { authenticate } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
router.use(asyncHandler(authenticate));
router.get("/unread", asyncHandler(countUnreadPrivateMessages));
router.get("/", asyncHandler(listPrivateMessageThreads));
router.get("/:userId", asyncHandler(listPrivateMessages));
router.post("/:userId", asyncHandler(sendPrivateMessage));
export default router;
