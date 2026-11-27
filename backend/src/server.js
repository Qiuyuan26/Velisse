import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";
import { ensureInitialAdmin } from "./utils/initialAdmin.js";
import { migrateLegacyProductImages } from "./utils/productImages.js";
import { migrateLegacyVerificationDocuments } from "./utils/verificationDocuments.js";

const port = Number(process.env.PORT) || 5000;

if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
  console.error("Set MONGODB_URI and JWT_SECRET in backend/.env before starting the server.");
  process.exit(1);
}

try {
  await mongoose.connect(process.env.MONGODB_URI);
  const [productImages, verificationDocuments] = await Promise.all([
    migrateLegacyProductImages(),
    migrateLegacyVerificationDocuments(),
  ]);
  if (productImages.migrated) console.log(`Migrated ${productImages.migrated} legacy product image(s) to MongoDB.`);
  if (productImages.unavailable) {
    console.error(`${productImages.unavailable} legacy product image(s) could not be migrated because the source file is unavailable; references were left unchanged.`);
  }
  if (verificationDocuments.migrated) console.log(`Migrated ${verificationDocuments.migrated} legacy verification document(s) to MongoDB.`);
  if (verificationDocuments.unavailable) {
    console.error(`${verificationDocuments.unavailable} legacy verification document(s) could not be migrated because the source file is unavailable; records were left unchanged.`);
  }
  await ensureInitialAdmin();
  app.listen(port, () => console.log(`Vellise API listening on port ${port}`));
} catch (error) {
  console.error("Could not initialize the MongoDB-backed application:", error);
  process.exit(1);
}
