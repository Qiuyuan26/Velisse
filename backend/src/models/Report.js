import mongoose from "mongoose";

const reportSchema = new mongoose.Schema({
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
  evidenceImage: { type: mongoose.Schema.Types.ObjectId, ref: "MediaAsset", default: null },
  sellerContactedAt: { type: Date, default: null },
  sellerContactedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  sellerResponseDeadline: { type: Date, default: null },
  confirmedProduct: { type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null },
  fakeProductConfirmedAt: { type: Date, default: null },
  fakeProductConfirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  fakeProductNote: { type: String, default: "", maxlength: 1000 },
  sellerDeactivatedAt: { type: Date, default: null },
  sellerDeactivatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reason: { type: String, enum: ["fake_account", "fake_product", "unsafe_behavior", "order_issue", "harassment", "other"], required: true },
  details: { type: String, required: true, trim: true, maxlength: 1500 },
  status: { type: String, enum: ["open", "reviewing", "awaiting_seller", "fake_confirmed", "resolved", "dismissed"], default: "open", index: true },
  adminNote: { type: String, default: "", maxlength: 1000 },
}, { timestamps: true });

export default mongoose.model("Report", reportSchema);
