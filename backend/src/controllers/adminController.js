import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import MediaAsset from "../models/MediaAsset.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Report from "../models/Report.js";
import User from "../models/User.js";
import { exactKeys, validEmail, validPassword, validText } from "../utils/validation.js";
import { readVerificationDocument } from "../utils/verificationDocuments.js";

export async function listVerificationQueue(req, res) {
  const users = await User.find({ role: { $in: ["seller", "delivery"] }, "verification.status": { $in: ["pending", "rejected"] } })
    .select("name email role storeName phone verification createdAt")
    .sort({ "verification.submittedAt": 1, createdAt: 1 }).lean();
  return res.json(users.map((user) => ({
    id: String(user._id), name: user.name, email: user.email, role: user.role,
    storeName: user.storeName, phone: user.phone, status: user.verification?.status || "pending",
    documentName: user.verification?.documentName || "", documentType: user.verification?.documentType || "",
    hasDocument: Boolean(user.verification?.documentId || user.verification?.documentPath), submittedAt: user.verification?.submittedAt || user.createdAt,
    reviewNote: user.verification?.reviewNote || "",
  })));
}

export async function getVerificationDocument(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid account id." });
  const user = await User.findOne({ _id: req.params.id, role: { $in: ["seller", "delivery"] } }).select("verification");
  if (!user) return res.status(404).json({ message: "No verification document is available." });
  const document = await readVerificationDocument(user);
  if (!document) return res.status(404).json({ message: "No verification document is available." });
  const filename = document.contentType === "application/pdf" ? "verification.pdf" : document.contentType === "image/png" ? "verification.png" : "verification.jpg";
  res.set({
    "Content-Type": document.contentType,
    "Content-Disposition": `inline; filename="${filename}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  return res.send(document.data);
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
  const reports = await Report.find()
    .populate("reporter", "name email")
    .populate("subject", "name email role storeName phone")
    .populate("order", "status createdAt items")
    .populate("evidenceImage", "originalName")
    .populate("sellerContactedBy", "name")
    .populate("confirmedProduct", "name")
    .populate("fakeProductConfirmedBy", "name")
    .populate("sellerDeactivatedBy", "name")
    .sort({ createdAt: -1 }).limit(500).lean();
  return res.json(reports.map((report) => ({
    id: String(report._id), reason: report.reason, details: report.details, status: report.status,
    adminNote: report.adminNote, createdAt: report.createdAt,
    hasEvidence: Boolean(report.evidenceImage), evidenceName: report.evidenceImage?.originalName || "",
    sellerContactedAt: report.sellerContactedAt,
    sellerContactedBy: report.sellerContactedBy?.name || "",
    sellerResponseDeadline: report.sellerResponseDeadline,
    confirmedProduct: report.confirmedProduct ? { id: String(report.confirmedProduct._id), name: report.confirmedProduct.name } : null,
    fakeProductConfirmedAt: report.fakeProductConfirmedAt,
    fakeProductConfirmedBy: report.fakeProductConfirmedBy?.name || "",
    fakeProductNote: report.fakeProductNote || "",
    sellerDeactivatedAt: report.sellerDeactivatedAt,
    sellerDeactivatedBy: report.sellerDeactivatedBy?.name || "",
    reporter: report.reporter ? { id: String(report.reporter._id), name: report.reporter.name, email: report.reporter.email } : null,
    subject: report.subject ? { id: String(report.subject._id), name: report.subject.name, email: report.subject.email, role: report.subject.role, storeName: report.subject.storeName, phone: report.subject.phone } : null,
    order: report.order ? {
      id: String(report.order._id),
      status: report.order.status,
      items: report.order.items.map((item) => ({
        productId: String(item.product),
        name: item.name,
        variantName: item.variantName || "",
        quantity: item.quantity,
      })),
    } : null,
  })));
}

export async function getReportEvidence(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid report id." });
  const report = await Report.findById(req.params.id).select("evidenceImage");
  if (!report?.evidenceImage) return res.status(404).json({ message: "No report photo is available." });
  const image = await MediaAsset.findOne({ _id: report.evidenceImage, purpose: "report" }).select("+data");
  if (!image) return res.status(404).json({ message: "No report photo is available." });
  res.set({
    "Content-Type": image.contentType,
    "Content-Disposition": 'inline; filename="report-evidence"',
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  return res.send(image.data);
}

export async function setSellerResponseDeadline(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid report id." });
  const body = req.body ?? {};
  const bodyError = exactKeys(body, ["deadline"]);
  const deadline = typeof body.deadline === "string" ? new Date(body.deadline) : null;
  if (bodyError || !deadline || Number.isNaN(deadline.getTime()) || deadline <= new Date()) {
    return res.status(400).json({ message: bodyError || "Set a valid future response deadline." });
  }
  const report = await Report.findById(req.params.id);
  if (!report) return res.status(404).json({ message: "Report not found." });
  if (report.fakeProductConfirmedAt) return res.status(409).json({ message: "A fake-product finding has already been confirmed for this report." });
  if (!["open", "reviewing", "awaiting_seller"].includes(report.status)) {
    return res.status(409).json({ message: "Reopen this report for review before contacting the seller." });
  }
  const seller = await User.findOne({ _id: report.subject, role: "seller", isActive: true }).select("_id");
  if (!seller) return res.status(409).json({ message: "Only an active seller can be contacted through this workflow." });
  report.sellerContactedAt ||= new Date();
  report.sellerContactedBy = req.user.id;
  report.sellerResponseDeadline = deadline;
  report.status = "awaiting_seller";
  await report.save();
  return res.json({ id: report.id, sellerContactedAt: report.sellerContactedAt, sellerResponseDeadline: deadline, status: report.status });
}

export async function confirmFakeProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid report id." });
  const body = req.body ?? {};
  const bodyError = exactKeys(body, ["productId", "note"]);
  if (bodyError || !mongoose.isValidObjectId(body.productId) || (body.note !== undefined && (typeof body.note !== "string" || body.note.length > 1000))) {
    return res.status(400).json({ message: bodyError || "Choose the reported product and an optional note under 1000 characters." });
  }
  const report = await Report.findById(req.params.id);
  if (!report) return res.status(404).json({ message: "Report not found." });
  if (report.status !== "awaiting_seller" || !report.sellerResponseDeadline) {
    return res.status(409).json({ message: "Contact the seller and set a response deadline before confirming this finding." });
  }
  if (report.sellerResponseDeadline > new Date()) {
    return res.status(409).json({ message: "Wait until the seller response deadline has passed before confirming the finding." });
  }
  const order = await Order.findOne({ _id: report.order, customer: report.reporter, seller: report.subject }).select("items");
  if (!order || !order.items.some((item) => String(item.product) === body.productId)) {
    return res.status(400).json({ message: "The selected product is not part of the reported buyer order." });
  }
  report.confirmedProduct = body.productId;
  report.fakeProductConfirmedAt = new Date();
  report.fakeProductConfirmedBy = req.user.id;
  report.fakeProductNote = body.note?.trim() || "";
  report.status = "fake_confirmed";
  await report.save();
  return res.json({ id: report.id, status: report.status, confirmedProduct: String(report.confirmedProduct) });
}

export async function deactivateReportedSeller(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid report id." });
  const report = await Report.findById(req.params.id);
  if (!report) return res.status(404).json({ message: "Report not found." });
  if (!report.fakeProductConfirmedAt || !report.confirmedProduct) {
    return res.status(409).json({ message: "Confirm the fake-product finding before deactivating the seller." });
  }
  if (report.sellerDeactivatedAt) {
    return res.json({ id: report.id, deactivated: true, alreadyDeactivated: true });
  }
  const seller = await User.findOne({ _id: report.subject, role: "seller" });
  if (!seller) return res.status(404).json({ message: "Seller account not found." });
  seller.isActive = false;
  await seller.save();
  await Product.updateMany({ seller: seller._id }, { $set: { isActive: false } });
  report.sellerDeactivatedAt = new Date();
  report.sellerDeactivatedBy = req.user.id;
  await report.save();
  return res.json({ id: report.id, deactivated: true });
}

export async function listAffectedOrders(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid report id." });
  const report = await Report.findById(req.params.id).select("subject confirmedProduct fakeProductConfirmedAt");
  if (!report?.fakeProductConfirmedAt || !report.confirmedProduct) {
    return res.status(409).json({ message: "Confirm a fake product before reviewing affected orders." });
  }
  const orders = await Order.find({ seller: report.subject, "items.product": report.confirmedProduct })
    .select("customer status paymentMethod paymentStatus total refundedCents items createdAt refunds")
    .populate("customer", "name email")
    .populate("refunds.recordedBy", "name")
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();
  return res.json(orders.map((order) => {
    const totalCents = Math.round(order.total * 100);
    const refundedCents = order.refundedCents || 0;
    return {
      id: String(order._id),
      customer: order.customer ? { id: String(order.customer._id), name: order.customer.name, email: order.customer.email } : null,
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      totalCents,
      refundedCents,
      remainingRefundCents: Math.max(0, totalCents - refundedCents),
      canRefund: order.paymentStatus === "paid" && totalCents > refundedCents,
      createdAt: order.createdAt,
      refunds: (order.refunds || []).map((refund) => ({
        amountCents: refund.amountCents,
        recordedAt: refund.recordedAt,
        externalReference: refund.externalReference || "",
        recordedBy: refund.recordedBy?.name || "Admin",
      })),
      items: order.items.filter((item) => String(item.product) === String(report.confirmedProduct)).map((item) => ({
        name: item.name,
        variantName: item.variantName || "",
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
    };
  }));
}

export async function recordManualRefund(req, res) {
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.orderId)) {
    return res.status(400).json({ message: "Invalid report or order id." });
  }
  const body = req.body ?? {};
  const bodyError = exactKeys(body, ["amountCents", "externalReference", "confirmPaidExternally"]);
  if (
    bodyError
    || !Number.isSafeInteger(body.amountCents)
    || body.amountCents < 1
    || (body.externalReference !== undefined && (typeof body.externalReference !== "string" || body.externalReference.length > 120))
    || body.confirmPaidExternally !== true
  ) {
    return res.status(400).json({ message: bodyError || "Enter a valid refund amount and confirm that you already paid the buyer outside Velisse." });
  }
  const report = await Report.findById(req.params.id).select("subject confirmedProduct fakeProductConfirmedAt");
  if (!report?.fakeProductConfirmedAt || !report.confirmedProduct) {
    return res.status(409).json({ message: "Confirm a fake product before recording a refund." });
  }
  const refundedAt = new Date();
  const order = await Order.findOneAndUpdate(
    {
      _id: req.params.orderId,
      seller: report.subject,
      paymentStatus: "paid",
      "items.product": report.confirmedProduct,
      $expr: {
        $lte: [
          { $add: [{ $ifNull: ["$refundedCents", 0] }, body.amountCents] },
          { $round: [{ $multiply: ["$total", 100] }, 0] },
        ],
      },
    },
    {
      $inc: { refundedCents: body.amountCents },
      $push: {
        refunds: {
          amountCents: body.amountCents,
          report: report._id,
          product: report.confirmedProduct,
          recordedBy: req.user.id,
          recordedAt: refundedAt,
          externalReference: body.externalReference?.trim() || "",
        },
      },
    },
    { new: true, runValidators: true },
  );
  if (!order) return res.status(409).json({ message: "This order is unpaid, unrelated to the confirmed product, or the refund exceeds the remaining amount paid." });
  return res.json({
    orderId: String(order._id),
    refundedCents: order.refundedCents,
    remainingRefundCents: Math.max(0, Math.round(order.total * 100) - order.refundedCents),
  });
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

export async function removeAdmin(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid admin id." });
  const admin = await User.findOne({ _id: req.params.id, role: "admin", isActive: true }).select("email");
  if (!admin) return res.status(404).json({ message: "Active admin account not found." });
  if (String(admin._id) === req.user.id) return res.status(409).json({ message: "You cannot remove your own admin account." });
  if (admin.email === process.env.ADMIN_EMAIL?.trim().toLowerCase()) {
    return res.status(409).json({ message: "The configured initial admin account cannot be removed." });
  }
  const activeAdminCount = await User.countDocuments({ role: "admin", isActive: true });
  if (activeAdminCount <= 1) return res.status(409).json({ message: "The last active admin account cannot be removed." });

  await User.updateOne({ _id: admin._id, role: "admin", isActive: true }, { $set: { isActive: false } });
  return res.json({ id: String(admin._id), removed: true });
}

export async function listAdmins(req, res) {
  const admins = await User.find({ role: "admin", isActive: true }).select("name email createdAt").sort({ createdAt: 1 }).lean();
  const initialAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return res.json(admins.map((admin) => ({
    id: String(admin._id),
    name: admin.name,
    email: admin.email,
    createdAt: admin.createdAt,
    canRemove: String(admin._id) !== req.user.id && admin.email !== initialAdminEmail,
  })));
}
