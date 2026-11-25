import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { exactKeys, validEmail, validPassword, validText } from "../utils/validation.js";

function createToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    storeName: user.storeName,
  };
}

export async function register(req, res) {
  const body = req.body ?? {};
  const bodyError = exactKeys(req.body, ["name", "email", "password", "role", "storeName"]);
  const { name, email, password, role = "customer", storeName = "" } = body;
  if (
    bodyError ||
    !validText(name, 2, 80) ||
    !validEmail(email) ||
    !validPassword(password) ||
    !["customer", "seller", "delivery"].includes(role) ||
    (role === "seller" && !validText(storeName, 2, 100)) ||
    (role !== "seller" && storeName !== "")
  ) {
    return res.status(400).json({
      message: bodyError || "Enter a valid name and email. Passwords must be 10-72 characters and include uppercase, lowercase, and a number. Seller accounts also need a store name.",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    return res.status(409).json({ message: "An account with this email already exists." });
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role,
    storeName: role === "seller" ? storeName.trim() : "",
  });
  return res.status(201).json({ token: createToken(user.id), user: publicUser(user) });
}

export async function login(req, res) {
  const body = req.body ?? {};
  const bodyError = exactKeys(req.body, ["email", "password"]);
  const { email, password } = body;
  if (
    bodyError ||
    !validEmail(email) ||
    typeof password !== "string" ||
    !password.length ||
    password.length > 72 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({ message: bodyError || "Enter a valid email address and password." });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
  if (!user || !user.isActive || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: "Email or password is incorrect." });
  }

  return res.json({ token: createToken(user.id), user: publicUser(user) });
}
