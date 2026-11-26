import mongoose from "mongoose";

const reportSchema = new mongoose.Schema({
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
  reason: { type: String, enum: ["fake_account", "unsafe_behavior", "order_issue", "harassment", "other"], required: true },
  details: { type: String, required: true, trim: true, maxlength: 1500 },
  status: { type: String, enum: ["open", "reviewing", "resolved", "dismissed"], default: "open", index: true },
  adminNote: { type: String, default: "", maxlength: 1000 },
}, { timestamps: true });

export default mongoose.model("Report", reportSchema);
