import "dotenv/config";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { defaultProducts } from "./defaultProducts.js";
import Product from "./models/Product.js";
import User from "./models/User.js";
import { validPassword } from "./utils/validation.js";

const sellerEmail = "seller@vellise.local";

async function seed() {
  if (!process.env.MONGODB_URI) {
    throw new Error("Set MONGODB_URI in backend/.env before seeding.");
  }

  await mongoose.connect(process.env.MONGODB_URI);

  let seller = await User.findOne({ email: sellerEmail });
  let generatedPassword;
  if (!seller) {
    const password = process.env.SEED_SELLER_PASSWORD || `Vellise-${randomBytes(24).toString("hex")}9a`;
    if (!validPassword(password)) {
      throw new Error("SEED_SELLER_PASSWORD must be 10-72 characters and include uppercase, lowercase, and a number.");
    }
    seller = await User.create({
      name: "Vellise Demo Seller",
      storeName: "Vellise Beauty",
      email: sellerEmail,
      password: await bcrypt.hash(password, 12),
      role: "seller",
      emailVerified: true,
    });
    if (!process.env.SEED_SELLER_PASSWORD) generatedPassword = password;
  } else if (seller.role !== "seller" || !seller.isActive) {
    throw new Error(`The default seller account ${sellerEmail} exists but is not an active seller.`);
  }

  await Product.updateOne(
    {
      seller: seller._id,
      name: "Nude Veil Lip",
      description: "Neutral color with a subtle, skin-like glow",
      image: "/images/lipstick/7.jpg",
    },
    { $set: { isActive: false } },
  );

  const result = await Product.bulkWrite(defaultProducts.map((product) => ({
    updateOne: {
      filter: { seller: seller._id, name: product.name },
      update: {
        $setOnInsert: {
          ...product,
          stock: 20,
          seller: seller._id,
          isActive: true,
        },
      },
      upsert: true,
    },
  })));

  const total = await Product.countDocuments({ seller: seller._id, isActive: true });
  console.log(`Seeded ${result.upsertedCount} missing default products for ${sellerEmail}.`);
  console.log(`Seller catalog now has ${total} active products.`);
  if (generatedPassword) {
    console.log(`Save this one-time generated seller password: ${generatedPassword}`);
  } else if (!process.env.SEED_SELLER_PASSWORD) {
    console.log("The seller account already existed; its password was not changed.");
  }
}

seed()
  .catch((error) => {
    console.error("Could not seed the default seller catalog:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
