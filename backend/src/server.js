import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";
import { ensureInitialAdmin } from "./utils/initialAdmin.js";

const port = Number(process.env.PORT) || 5000;

if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
  console.error("Set MONGODB_URI and JWT_SECRET in backend/.env before starting the server.");
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGODB_URI);
  await ensureInitialAdmin();
  app.listen(port, () => console.log(`Vellise API listening on port ${port}`));
} catch (error) {
  console.error("Could not connect to MongoDB:", error);
  process.exit(1);
}
