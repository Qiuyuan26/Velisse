import cors from "cors";
import express from "express";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import deliveryRoutes from "./routes/deliveryRoutes.js";
import newsletterRoutes from "./routes/newsletterRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import privateMessageRoutes from "./routes/privateMessageRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import profileRoutes from "./routes/profileRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import productImageRoutes from "./routes/productImageRoutes.js";
import sellerRoutes from "./routes/sellerRoutes.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { handlePaymongoWebhook } from "./controllers/orderController.js";
import asyncHandler from "./utils/asyncHandler.js";
import { initializeDatabase } from "./utils/initializeDatabase.js";

const app = express();
const allowedOrigins = new Set(
  (process.env.CLIENT_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);
const legacyUploadsDirectory = process.env.UPLOADS_DIR
  ? resolve(process.env.UPLOADS_DIR)
  : fileURLToPath(new URL("../uploads/", import.meta.url));

app.use(cors({ origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)) }));
app.use("/api", async (req, res, next) => {
  try {
    await initializeDatabase();
    next();
  } catch (error) {
    next(error);
  }
});
app.post("/api/webhooks/paymongo", express.raw({ type: "application/json", limit: "100kb" }), asyncHandler(handlePaymongoWebhook));
app.use(express.json({ limit: "20kb" }));
app.use("/images", express.static(fileURLToPath(new URL("../../images/", import.meta.url))));
app.use("/uploads", express.static(legacyUploadsDirectory));

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/products", productRoutes);
app.use("/api/product-images", productImageRoutes);
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/private-messages", privateMessageRoutes);
app.use("/api/seller", sellerRoutes);
app.use("/api/delivery", deliveryRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
