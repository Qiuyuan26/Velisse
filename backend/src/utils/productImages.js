import { readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import MediaAsset from "../models/MediaAsset.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import { detectImageContentType, readMediaImage, saveMediaImage } from "./mediaAssets.js";

const uploadsDirectory = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : fileURLToPath(new URL("../../uploads/", import.meta.url));
const legacyUploadPattern = /^\/uploads\/([0-9a-f-]{36}\.(?:jpg|png|webp))$/i;

export async function saveProductImage(file) {
  const asset = await saveMediaImage(file, "product");
  return `/api/product-images/${asset.id}`;
}

export async function removeProductImage(imageUrl) {
  const assetMatch = /^\/api\/product-images\/([a-f0-9]{24})$/i.exec(imageUrl || "");
  if (assetMatch) {
    const [productReference, orderReference] = await Promise.all([
      Product.exists({ $or: [{ image: imageUrl }, { images: imageUrl }, { "variants.image": imageUrl }] }),
      Order.exists({ "items.image": imageUrl }),
    ]);
    if (productReference || orderReference) return;
    await MediaAsset.deleteOne({ _id: assetMatch[1], purpose: "product" });
    return;
  }
  const legacyMatch = legacyUploadPattern.exec(imageUrl || "");
  if (!legacyMatch) return;
  const [productReference, orderReference] = await Promise.all([
    Product.exists({ $or: [{ image: imageUrl }, { images: imageUrl }, { "variants.image": imageUrl }] }),
    Order.exists({ "items.image": imageUrl }),
  ]);
  if (productReference || orderReference) return;
  try {
    await unlink(path.join(uploadsDirectory, legacyMatch[1]));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

export async function readProductImage(id) {
  return readMediaImage(id, "product");
}

function isLegacyProductImage(image) {
  return typeof image === "string" && legacyUploadPattern.test(image);
}

async function updateLegacyImageReferences(legacyPath, newPath) {
  await Promise.all([
    Product.updateMany({ image: legacyPath }, { $set: { image: newPath } }),
    Product.updateMany(
      { images: legacyPath },
      { $set: { "images.$[media]": newPath } },
      { arrayFilters: [{ media: legacyPath }] },
    ),
    Product.updateMany(
      { "variants.image": legacyPath },
      { $set: { "variants.$[variant].image": newPath } },
      { arrayFilters: [{ "variant.image": legacyPath }] },
    ),
    Order.updateMany(
      { "items.image": legacyPath },
      { $set: { "items.$[item].image": newPath } },
      { arrayFilters: [{ "item.image": legacyPath }] },
    ),
  ]);
}

export async function migrateLegacyProductImages() {
  const [products, orders] = await Promise.all([
    Product.find({
      $or: [{ image: /^\/uploads\// }, { images: /^\/uploads\// }, { "variants.image": /^\/uploads\// }],
    }).select("image images variants.image").lean(),
    Order.find({ "items.image": /^\/uploads\// }).select("items.image").lean(),
  ]);
  const legacyPaths = new Set();
  for (const product of products) {
    for (const image of [product.image, ...(product.images || []), ...(product.variants || []).map((variant) => variant.image)]) {
      if (typeof image === "string" && image.startsWith("/uploads/")) legacyPaths.add(image);
    }
  }
  for (const order of orders) {
    for (const item of order.items || []) {
      if (typeof item.image === "string" && item.image.startsWith("/uploads/")) legacyPaths.add(item.image);
    }
  }

  let migrated = 0;
  let unavailable = 0;
  for (const legacyPath of legacyPaths) {
    if (!isLegacyProductImage(legacyPath)) throw new Error("A legacy product image has an unsupported path.");
    let asset = await MediaAsset.findOne({ legacyPath, purpose: "product" }).select("_id");
    if (!asset) {
      const filename = legacyUploadPattern.exec(legacyPath)[1];
      let data;
      try {
        data = await readFile(path.join(uploadsDirectory, filename));
      } catch (error) {
        if (error.code === "ENOENT") {
          unavailable += 1;
          continue;
        }
        throw error;
      }
      asset = await saveMediaImage({ buffer: data, originalname: filename }, "product", legacyPath);
    }
    const newPath = `/api/product-images/${asset.id}`;
    await updateLegacyImageReferences(legacyPath, newPath);
    try {
      await unlink(path.join(uploadsDirectory, legacyUploadPattern.exec(legacyPath)[1]));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    migrated += 1;
  }
  return { migrated, unavailable };
}
