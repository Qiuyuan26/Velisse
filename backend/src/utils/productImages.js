import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path, { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const uploadsDirectory = process.env.UPLOADS_DIR
  ? resolve(process.env.UPLOADS_DIR)
  : fileURLToPath(new URL("../../uploads/", import.meta.url));

export async function saveProductImage(file) {
  if (!file) {
    throw Object.assign(new Error("Choose a product image."), { status: 400 });
  }

  let extension;
  if (file.buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    extension = ".jpg";
  } else if (file.buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    extension = ".png";
  } else if (file.buffer.subarray(0, 4).toString() === "RIFF" && file.buffer.subarray(8, 12).toString() === "WEBP") {
    extension = ".webp";
  } else {
    throw Object.assign(new Error("Upload a valid JPEG, PNG, or WebP image."), { status: 400 });
  }

  const filename = `${randomUUID()}${extension}`;
  await mkdir(uploadsDirectory, { recursive: true });
  await writeFile(path.join(uploadsDirectory, filename), file.buffer, { flag: "wx" });
  return `/uploads/${filename}`;
}

export async function removeProductImage(imageUrl) {
  const filename = path.basename(imageUrl || "");
  if (!filename || imageUrl !== `/uploads/${filename}`) return;
  try {
    await unlink(path.join(uploadsDirectory, filename));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}
