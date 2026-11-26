import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const privateDirectory = process.env.PRIVATE_UPLOADS_DIR
  ? path.resolve(process.env.PRIVATE_UPLOADS_DIR)
  : fileURLToPath(new URL("../../private_uploads/", import.meta.url));

export async function saveVerificationDocument(file) {
  await mkdir(privateDirectory, { recursive: true });
  const ext = file.mimetype === "application/pdf" ? ".pdf" : file.mimetype === "image/png" ? ".png" : ".jpg";
  const filename = `${randomBytes(24).toString("hex")}${ext}`;
  await writeFile(path.join(privateDirectory, filename), file.buffer, { flag: "wx", mode: 0o600 });
  return { path: filename, type: file.mimetype, name: path.basename(file.originalname).slice(0, 120) };
}

export function verificationDocumentPath(filename) {
  if (!/^[a-f0-9]{48}\.(?:jpg|png|pdf)$/.test(filename || "")) return null;
  return path.join(privateDirectory, filename);
}

export async function removeVerificationDocument(filename) {
  const target = verificationDocumentPath(filename);
  if (target) await unlink(target).catch(() => {});
}
