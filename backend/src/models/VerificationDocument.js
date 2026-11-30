import mongoose from "mongoose";

const verificationDocumentSchema = new mongoose.Schema(
  {
    data: { type: Buffer, required: true, select: false },
    contentType: { type: String, enum: ["image/jpeg", "image/png", "application/pdf"], required: true },
    originalName: { type: String, required: true, maxlength: 120 },
  },
  { timestamps: true, collection: "verification_documents" },
);

export default mongoose.model("VerificationDocument", verificationDocumentSchema);
