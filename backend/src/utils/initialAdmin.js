import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { validEmail, validPassword } from "./validation.js";

export async function ensureInitialAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email && !password) {
    console.warn("Admin login is disabled until ADMIN_EMAIL and ADMIN_PASSWORD are configured in backend/.env.");
    return;
  }
  if (!validEmail(email) || !validPassword(password)) {
    throw new Error("Configure a valid ADMIN_EMAIL and an ADMIN_PASSWORD (10-72 characters with uppercase, lowercase, and a number) in backend/.env.");
  }
  const existing = await User.findOne({ email }).select("+password");
  if (existing) {
    if (existing.role !== "admin") throw new Error("ADMIN_EMAIL is already used by a non-admin account. Choose a dedicated admin email.");
    const passwordMatches = await bcrypt.compare(password, existing.password);
    if (!passwordMatches) {
      existing.password = await bcrypt.hash(password, 12);
      await existing.save();
      console.log(`Initial admin account synchronized for ${email}.`);
    }
    return;
  }
  await User.create({
    name: process.env.ADMIN_NAME?.trim() || "Vellise Admin",
    email,
    password: await bcrypt.hash(password, 12),
    role: "admin",
    emailVerified: true,
    verification: { status: "not_required" },
  });
  console.log(`Initial admin account configured for ${email}.`);
}
