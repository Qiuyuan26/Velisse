import mongoose from "mongoose";
import { ensureInitialAdmin } from "./initialAdmin.js";
import { migrateLegacyProductImages } from "./productImages.js";
import { migrateLegacyVerificationDocuments } from "./verificationDocuments.js";

let initialization;

export function initializeDatabase() {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
    return Promise.reject(new Error("Set MONGODB_URI and JWT_SECRET in the backend environment."));
  }

  if (!initialization) {
    initialization = (async () => {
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
    })().catch((error) => {
      initialization = undefined;
      throw error;
    });
  }

  return initialization;
}
