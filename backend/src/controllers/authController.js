import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { validateVerificationDocument } from "../middleware/verificationUpload.js";
import { readVerificationDocument, removeVerificationDocument, saveVerificationDocument } from "../utils/verificationDocuments.js";
import { createAuthToken, hashAuthToken, wasRecentlySent } from "../utils/authTokens.js";
import { sendPasswordResetEmail, sendVerificationEmail } from "../utils/email.js";
import { exactKeys, validEmail, validPassword, validPhone, validText } from "../utils/validation.js";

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
    phone: user.phone,
    verificationStatus: user.verification?.status || "approved",
    verificationNote: user.verification?.reviewNote || "",
  };
}

export async function register(req, res) {
  const body = req.body ?? {};
  const bodyError = exactKeys(req.body, ["name", "email", "password", "role", "storeName", "phone"]);
  const { name, email, password, role = "customer", storeName = "", phone = "" } = body;
  if (
    bodyError ||
    !validText(name, 2, 80) ||
    !validEmail(email) ||
    !validPassword(password) ||
    !["customer", "seller", "delivery"].includes(role) ||
    (role === "seller" && !validText(storeName, 2, 100)) ||
    (role !== "seller" && storeName !== "") ||
    (role === "delivery" && !validPhone(phone)) ||
    (role !== "delivery" && phone !== "")
  ) {
    return res.status(400).json({
      message: bodyError || "Enter a valid name and email. Passwords must be 10-72 characters and include uppercase, lowercase, and a number. Sellers need a store name, and delivery riders need a valid phone number.",
    });
  }
  if (role === "seller" || role === "delivery") {
    const documentError = validateVerificationDocument(req.file);
    if (documentError) return res.status(400).json({ message: documentError });
  } else if (req.file) {
    return res.status(400).json({ message: "Only seller and delivery rider accounts need verification documents." });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    return res.status(409).json({ message: "An account with this email already exists." });
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  let savedDocument;
  let createdUser;
  const verificationToken = createAuthToken();
  const now = new Date();
  try {
    if (req.file) savedDocument = await saveVerificationDocument(req.file);
    createdUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role,
      emailVerified: false,
      emailVerificationTokenHash: hashAuthToken(verificationToken),
      emailVerificationExpiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
      emailVerificationLastSentAt: now,
      storeName: role === "seller" ? storeName.trim() : "",
      phone: role === "delivery" ? phone.trim() : "",
      verification: savedDocument
        ? { status: "pending", documentId: savedDocument.id, documentName: savedDocument.name, documentType: savedDocument.type, submittedAt: new Date() }
        : { status: "not_required" },
    });
    await sendVerificationEmail(createdUser, verificationToken);
    return res.status(201).json({
      emailVerificationRequired: true,
      message: "Account created. Check your email for a verification link before logging in.",
    });
  } catch (error) {
    if (createdUser) await createdUser.deleteOne();
    if (savedDocument) await removeVerificationDocument(savedDocument.id);
    if (error?.code === 11000) return res.status(409).json({ message: "An account with this email already exists." });
    throw error;
  }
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
  if (!user.emailVerified) {
    return res.status(403).json({
      message: "Verify your email address before logging in. You can resend the verification link below.",
      verificationRequired: true,
    });
  }

  return res.json({ token: createToken(user.id), user: publicUser(user) });
}

export async function verifyEmail(req, res) {
  const bodyError = exactKeys(req.body, ["token"]);
  const { token } = req.body ?? {};
  if (bodyError || typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
    return res.status(400).json({ message: bodyError || "This verification link is invalid or expired. Request a new one and try again." });
  }

  const user = await User.findOne({
    emailVerificationTokenHash: hashAuthToken(token),
    emailVerificationExpiresAt: { $gt: new Date() },
  });
  if (!user || user.emailVerified) {
    return res.status(400).json({ message: "This verification link is invalid or expired. Request a new one and try again." });
  }

  user.emailVerified = true;
  user.emailVerificationTokenHash = "";
  user.emailVerificationExpiresAt = null;
  user.emailVerificationLastSentAt = null;
  await user.save();
  return res.json({ message: "Your email is verified. You can now log in." });
}

export async function resendVerificationEmail(req, res) {
  const bodyError = exactKeys(req.body, ["email"]);
  const { email } = req.body ?? {};
  if (bodyError || !validEmail(email)) {
    return res.status(400).json({ message: bodyError || "Enter a valid email address." });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
    "+emailVerificationLastSentAt +emailVerificationTokenHash +emailVerificationExpiresAt",
  );
  if (user && !user.emailVerified && !wasRecentlySent(user.emailVerificationLastSentAt)) {
    const token = createAuthToken();
    const now = new Date();
    const previousToken = {
      hash: user.emailVerificationTokenHash,
      expiresAt: user.emailVerificationExpiresAt,
    };
    user.emailVerificationTokenHash = hashAuthToken(token);
    user.emailVerificationExpiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    await user.save();
    try {
      await sendVerificationEmail(user, token);
    } catch (error) {
      user.emailVerificationTokenHash = previousToken.hash;
      user.emailVerificationExpiresAt = previousToken.expiresAt;
      await user.save();
      throw error;
    }
    user.emailVerificationLastSentAt = now;
    await user.save();
  }
  return res.json({ message: "If your account needs email verification, a new link will be sent shortly." });
}

export async function requestPasswordReset(req, res) {
  const bodyError = exactKeys(req.body, ["email"]);
  const { email } = req.body ?? {};
  if (bodyError || !validEmail(email)) {
    return res.status(400).json({ message: bodyError || "Enter a valid email address." });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase(), isActive: true }).select(
    "+passwordResetLastSentAt +passwordResetTokenHash +passwordResetExpiresAt",
  );
  if (user?.emailVerified && !wasRecentlySent(user.passwordResetLastSentAt)) {
    const token = createAuthToken();
    const now = new Date();
    const previousToken = {
      hash: user.passwordResetTokenHash,
      expiresAt: user.passwordResetExpiresAt,
    };
    user.passwordResetTokenHash = hashAuthToken(token);
    user.passwordResetExpiresAt = new Date(now.getTime() + 30 * 60 * 1000);
    await user.save();
    try {
      await sendPasswordResetEmail(user, token);
    } catch (error) {
      user.passwordResetTokenHash = previousToken.hash;
      user.passwordResetExpiresAt = previousToken.expiresAt;
      await user.save();
      throw error;
    }
    user.passwordResetLastSentAt = now;
    await user.save();
  }
  return res.json({ message: "If an account exists for that email, password reset instructions will be sent shortly." });
}

export async function resetPassword(req, res) {
  const bodyError = exactKeys(req.body, ["token", "password"]);
  const { token, password } = req.body ?? {};
  if (
    bodyError ||
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/i.test(token) ||
    !validPassword(password)
  ) {
    return res.status(400).json({
      message: bodyError || "Use a valid reset link and a 10-72 character password with uppercase, lowercase, and a number.",
    });
  }

  const updatedUser = await User.findOneAndUpdate(
    {
      passwordResetTokenHash: hashAuthToken(token),
      passwordResetExpiresAt: { $gt: new Date() },
      isActive: true,
    },
    {
      $set: { password: await bcrypt.hash(password, 12) },
      $unset: {
        passwordResetTokenHash: 1,
        passwordResetExpiresAt: 1,
        passwordResetLastSentAt: 1,
      },
    },
    { new: true, runValidators: true },
  );
  if (!updatedUser) {
    return res.status(400).json({ message: "This password reset link is invalid or expired. Request a new one and try again." });
  }
  return res.json({ message: "Your password has been reset. You can now log in." });
}

export async function getOwnVerificationDocument(req, res) {
  const document = await readVerificationDocument(req.user);
  if (!document) return res.status(404).json({ message: "No verification document is available for this account." });
  const filename = document.contentType === "application/pdf" ? "verification.pdf" : document.contentType === "image/png" ? "verification.png" : "verification.jpg";
  res.set({
    "Content-Type": document.contentType,
    "Content-Disposition": `inline; filename="${filename}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  return res.send(document.data);
}

export async function resubmitVerification(req, res) {
  const documentError = validateVerificationDocument(req.file);
  if (documentError) return res.status(400).json({ message: documentError });
  if (!req.user || !["seller", "delivery"].includes(req.user.role)) return res.status(403).json({ message: "Only sellers and delivery riders need identity review." });
  if (req.user.verification?.status !== "rejected") return res.status(409).json({ message: "A new document can only be submitted after a rejection." });
  const nextDocument = await saveVerificationDocument(req.file);
  const previousDocument = req.user.verification.documentId || req.user.verification.documentPath;
  req.user.verification.status = "pending";
  req.user.verification.documentId = nextDocument.id;
  req.user.verification.documentPath = "";
  req.user.verification.documentName = nextDocument.name;
  req.user.verification.documentType = nextDocument.type;
  req.user.verification.submittedAt = new Date();
  req.user.verification.reviewNote = "";
  try {
    await req.user.save();
    await removeVerificationDocument(previousDocument);
  } catch (error) {
    await removeVerificationDocument(nextDocument.id);
    throw error;
  }
  return res.json({ verificationStatus: "pending", verificationNote: "" });
}
