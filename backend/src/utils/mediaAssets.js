import mongoose from "mongoose";
import path from "node:path";
import MediaAsset from "../models/MediaAsset.js";

export function detectImageContentType(buffer) {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buffer.subarray(0, 4).toString() === "RIFF" && buffer.subarray(8, 12).toString() === "WEBP") return "image/webp";
  throw Object.assign(new Error("Upload a valid JPEG, PNG, or WebP image."), { status: 400 });
}

export async function saveMediaImage(file, purpose, legacyPath) {
  if (!file) throw Object.assign(new Error("Choose an image to upload."), { status: 400 });
  const contentType = detectImageContentType(file.buffer);
  if (file.mimetype && file.mimetype !== contentType) {
    throw Object.assign(new Error("The uploaded image type does not match its file contents."), { status: 400 });
  }
  const asset = await MediaAsset.create({
    data: file.buffer,
    contentType,
    originalName: path.basename(file.originalname || `${purpose}-image`).slice(0, 180),
    purpose,
    ...(legacyPath ? { legacyPath } : {}),
  });
  return asset;
}

export async function readMediaImage(id, purpose) {
  if (!mongoose.isValidObjectId(id)) return null;
  const asset = await MediaAsset.findOne({ _id: id, purpose }).select("+data");
  return asset ? { data: asset.data, contentType: asset.contentType } : null;
}
