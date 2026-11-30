import mongoose from "mongoose";

const shippingAddressSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    addressLine: { type: String, required: true, trim: true, maxlength: 200 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    region: { type: String, required: true, trim: true, maxlength: 80 },
    postalCode: { type: String, required: true, trim: true, maxlength: 12 },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    storeName: { type: String, trim: true, maxlength: 100, default: "" },
    phone: { type: String, trim: true, maxlength: 20, default: "" },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ["customer", "seller", "delivery", "admin"], default: "customer" },
    emailVerified: { type: Boolean, default: true },
    emailVerificationTokenHash: { type: String, default: "", select: false },
    emailVerificationExpiresAt: { type: Date, default: null, select: false },
    emailVerificationLastSentAt: { type: Date, default: null, select: false },
    passwordResetTokenHash: { type: String, default: "", select: false },
    passwordResetExpiresAt: { type: Date, default: null, select: false },
    passwordResetLastSentAt: { type: Date, default: null, select: false },
    verification: {
      status: { type: String, enum: ["not_required", "pending", "approved", "rejected"], default: "approved" },
      documentId: { type: mongoose.Schema.Types.ObjectId, ref: "VerificationDocument", default: null },
      documentPath: { type: String, default: "" },
      documentName: { type: String, default: "" },
      documentType: { type: String, default: "" },
      submittedAt: { type: Date, default: null },
      reviewedAt: { type: Date, default: null },
      reviewNote: { type: String, default: "" },
    },
    shippingAddress: { type: shippingAddressSchema, default: null },
    welcomeVoucherUsed: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export default mongoose.model("User", userSchema);
