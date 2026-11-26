import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { readFile } from "node:fs/promises";
import User from "../models/User.js";
import Report from "../models/Report.js";
import Order from "../models/Order.js";
import { exactKeys, validEmail, validPassword, validText } from "../utils/validation.js";
import { verificationDocumentPath } from "../utils/verificationDocuments.js";

export async function listVerificationQueue(req, res) {
  const users = await User.find({ role: { $in: ["seller", "delivery"] }, "verification.status": { $in: ["pending", "rejected"] } })
    .select("name email role storeName phone verification createdAt")
    .sort({ "verification.submittedAt": 1, createdAt: 1 }).lean();
  return res.json(users.map((user) => ({
    id: String(user._id), name: user.name, email: user.email, role: user.role,
    storeName: user.storeName, phone: user.phone, status: user.verification?.status || "pending",
    documentName: user.verification?.documentName || "", documentType: user.verification?.documentType || "",
    hasDocument: Boolean(user.verification?.documentPath), submittedAt: user.verification?.submittedAt || user.createdAt,
    reviewNote: user.verification?.reviewNote || "",
  })));
}

export async function getVerificationDocument(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid account id." });
  const user = await User.findOne({ _id: req.params.id, role: { $in: ["seller", "delivery"] } }).select("verification");
  const filepath = verificationDocumentPath(user?.verification?.documentPath);
  if (!filepath) return res.status(404).json({ message: "No verification document is available." });
  try {
    const content = await readFile(filepath);
    res.set({
      "Content-Type": user.verification.documentType || "application/octet-stream",
      "Content-Disposition": `inline; filename="${user.verification.documentType === "application/pdf" ? "verification.pdf" : user.verification.documentType === "image/png" ? "verification.png" : "verification.jpg"}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    return res.send(content);
  } catch {
    return res.status(404).json({ message: "The private document file is missing from storage." });
  }
}

export async function reviewVerification(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid account id." });
  const body = req.body ?? {};
  const bodyError = exactKeys(body, ["decision", "note"]);
  if (bodyError || !["approved", "rejected"].includes(body.decision) || (body.note !== undefined && (typeof body.note !== "string" || body.note.length > 500))) {
    return res.status(400).json({ message: bodyError || "Choose approve or reject, with an optional note under 500 characters." });
  }
  const user = await User.findOneAndUpdate(
    { _id: req.params.id, role: { $in: ["seller", "delivery"] }, "verification.status": { $in: ["pending", "rejected"] } },
    { $set: { "verification.status": body.decision, "verification.reviewedAt": new Date(), "verification.reviewNote": body.note?.trim() || "" } },
    { new: true },
  ).select("name email role verification");
  if (!user) return res.status(404).json({ message: "No pending verification was found for that account." });
  return res.json({ id: user.id, name: user.name, role: user.role, status: user.verification.status, reviewNote: user.verification.reviewNote });
}

export async function listReports(req, res) {
  const reports = await Report.find().populate("reporter", "name email").populate("subject", "name email role storeName phone").populate("order", "status createdAt")
    .sort({ createdAt: -1 }).limit(500).lean();
  return res.json(reports.map((report) => ({
    id: String(report._id), reason: report.reason, details: report.details, status: report.status,
    adminNote: report.adminNote, createdAt: report.createdAt,
    reporter: report.reporter ? { name: report.reporter.name, email: report.reporter.email } : null,
    subject: report.subject ? { id: String(report.subject._id), name: report.subject.name, email: report.subject.email, role: report.subject.role, storeName: report.subject.storeName, phone: report.subject.phone } : null,
    order: report.order ? { id: String(report.order._id), status: report.order.status } : null,
  })));
}

export async function updateReport(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid report id." });
  const body = req.body ?? {};
  const bodyError = exactKeys(body, ["status", "adminNote"]);
  if (bodyError || !["reviewing", "resolved", "dismissed"].includes(body.status) || (body.adminNote !== undefined && (typeof body.adminNote !== "string" || body.adminNote.length > 1000))) {
    return res.status(400).json({ message: bodyError || "Choose a report status and an optional note under 1000 characters." });
  }
  const report = await Report.findByIdAndUpdate(req.params.id, { $set: { status: body.status, adminNote: body.adminNote?.trim() || "" } }, { new: true });
  if (!report) return res.status(404).json({ message: "Report not found." });
  return res.json({ id: report.id, status: report.status });
}

export async function createAdmin(req, res) {
  const body = req.body ?? {};
  const bodyError = exactKeys(body, ["name", "email", "password"]);
  if (bodyError || !validText(body.name, 2, 80) || !validEmail(body.email) || !validPassword(body.password)) {
    return res.status(400).json({ message: bodyError || "Enter a valid name and email. Passwords need 10-72 characters, uppercase, lowercase, and a number." });
  }
  const email = body.email.trim().toLowerCase();
  if (await User.exists({ email })) return res.status(409).json({ message: "An account with this email already exists." });
  const admin = await User.create({ name: body.name.trim(), email, password: await bcrypt.hash(body.password, 12), role: "admin", verification: { status: "not_required" } });
  return res.status(201).json({ id: admin.id, name: admin.name, email: admin.email, role: admin.role });
}

export async function listAdmins(req, res) {
  const admins = await User.find({ role: "admin", isActive: true }).select("name email createdAt").sort({ createdAt: 1 }).lean();
  return res.json(admins.map((admin) => ({ id: String(admin._id), name: admin.name, email: admin.email, createdAt: admin.createdAt })));
}

export async function listAdminMessageOrders(req, res) {
  const orders = await Order.find({ status: { $ne: "cancelled" } })
    .populate("customer", "name email")
    .populate("seller", "name email storeName")
    .populate("deliveryAgent", "name email phone")
    .sort({ updatedAt: -1 })
    .limit(300);
  return res.json(orders);
}
