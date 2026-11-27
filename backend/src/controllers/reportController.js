import mongoose from "mongoose";
import Order from "../models/Order.js";
import Report from "../models/Report.js";
import MediaAsset from "../models/MediaAsset.js";
import User from "../models/User.js";
import { exactKeys, validReportReason, validText } from "../utils/validation.js";
import { saveMediaImage } from "../utils/mediaAssets.js";

export async function createReport(req, res) {
  const body = req.body ?? {};
  const bodyError = exactKeys(body, ["subjectId", "reason", "details", "orderId"]);
  if (bodyError || !mongoose.isValidObjectId(body.subjectId) || !validReportReason(body.reason) || !validText(body.details, 10, 1500)) {
    return res.status(400).json({ message: bodyError || "Choose a reason and add at least 10 characters describing the report." });
  }
  if (req.user.role !== "customer") return res.status(403).json({ message: "Only buyer accounts can submit marketplace reports." });
  const subject = await User.findById(body.subjectId);
  if (!subject || !["seller", "delivery"].includes(subject.role)) return res.status(404).json({ message: "That seller or delivery rider account was not found." });

  let order = null;
  if (body.orderId) {
    if (!mongoose.isValidObjectId(body.orderId)) return res.status(400).json({ message: "Invalid order reference." });
    order = await Order.findOne({ _id: body.orderId, customer: req.user.id });
    if (!order) return res.status(404).json({ message: "Order not found for this buyer account." });
  }
  const isAssignedRider = subject.role === "delivery" && order && String(order.deliveryAgent) === String(subject.id);
  const isOrderSeller = subject.role === "seller" && order && String(order.seller) === String(subject.id);
  if (!isAssignedRider && !isOrderSeller) {
    return res.status(400).json({ message: "Reports must be linked to an order involving that seller or assigned delivery rider." });
  }

  let evidenceImage = null;
  if (req.file) evidenceImage = await saveMediaImage(req.file, "report");
  let report;
  try {
    report = await Report.create({
      reporter: req.user.id,
      subject: subject.id,
      order: order.id,
      reason: body.reason,
      details: body.details.trim(),
      evidenceImage: evidenceImage?._id || null,
    });
  } catch (error) {
    if (evidenceImage) await MediaAsset.deleteOne({ _id: evidenceImage._id, purpose: "report" });
    throw error;
  }
  return res.status(201).json({ id: report.id, message: "Your report was sent to the Vellise admin team." });
}
