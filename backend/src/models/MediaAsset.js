import mongoose from "mongoose";

const mediaAssetSchema = new mongoose.Schema(
  {
    data: { type: Buffer, required: true, select: false },
    contentType: { type: String, enum: ["image/jpeg", "image/png", "image/webp"], required: true },
    originalName: { type: String, required: true, maxlength: 180 },
    purpose: { type: String, enum: ["product", "report"], required: true, index: true },
    legacyPath: { type: String, unique: true, sparse: true, select: false },
  },
  { timestamps: true, collection: "media_assets" },
);

export default mongoose.model("MediaAsset", mediaAssetSchema);
