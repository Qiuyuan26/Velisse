import mongoose from "mongoose";
import { readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import VerificationDocument from "../models/VerificationDocument.js";
import User from "../models/User.js";

const privateDirectory = process.env.PRIVATE_UPLOADS_DIR
  ? path.resolve(process.env.PRIVATE_UPLOADS_DIR)
  : fileURLToPath(new URL("../../private_uploads/", import.meta.url));

export async function saveVerificationDocument(file) {
  const document = await VerificationDocument.create({
    data: file.buffer,
    contentType: file.mimetype,
    originalName: path.basename(file.originalname).slice(0, 120),
  });
  return { id: String(document._id), type: document.contentType, name: document.originalName };
}

export function verificationDocumentPath(filename) {
  if (!/^[a-f0-9]{48}\.(?:jpg|png|pdf)$/.test(filename || "")) return null;
  return path.join(privateDirectory, filename);
}

export async function readVerificationDocument(user) {
  const verification = user.verification;
  if (!verification) return null;

  if (verification.documentId) {
    const storedDocument = await VerificationDocument.findById(verification.documentId).select("+data");
    if (storedDocument?.data) {
      return { data: Buffer.from(storedDocument.data), contentType: storedDocument.contentType };
    }
  }

  const legacyPath = verificationDocumentPath(verification.documentPath);
  if (!legacyPath) return null;
  let data;
  try {
    data = await readFile(legacyPath);
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }

  const savedDocument = await saveVerificationDocument({
    buffer: data,
    mimetype: verification.documentType,
    originalname: verification.documentName || "verification-document",
  });
  try {
    verification.documentId = savedDocument.id;
    verification.documentPath = "";
    await user.save();
    await removeVerificationDocument(path.basename(legacyPath));
  } catch (error) {
    await removeVerificationDocument(savedDocument.id);
    throw error;
  }
  return { data, contentType: savedDocument.type };
}

export async function migrateLegacyVerificationDocuments() {
  const users = await User.find({
    "verification.documentPath": { $type: "string", $ne: "" },
    $or: [{ "verification.documentId": { $exists: false } }, { "verification.documentId": null }],
  }).select("verification");
  let migrated = 0;
  let unavailable = 0;
  for (const user of users) {
    const document = await readVerificationDocument(user);
    if (document) migrated += 1;
    else unavailable += 1;
  }
  return { migrated, unavailable };
}

export async function removeVerificationDocument(filename) {
  if (mongoose.isValidObjectId(filename)) {
    await VerificationDocument.deleteOne({ _id: filename });
    return;
  }
  const target = verificationDocumentPath(filename);
  if (target) await unlink(target).catch(() => {});
}
