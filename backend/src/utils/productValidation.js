import { exactKeys, validPrice, validStock, validText } from "./validation.js";

const categories = ["Face", "Lips", "Eyeshadow", "Eyeliner", "Mascara", "Lash Clusters", "Tools"];
const productFields = ["name", "description", "category", "price", "stock", "imageAlt", "badge", "tone", "variants", "clearGalleryImages"];

export function parseProductVariants(value) {
  if (value === undefined || value === "") return [];
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function parsePrice(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^\d{1,6}(?:\.\d{1,2})?$/.test(value)) return Number(value);
  return NaN;
}

function parseStock(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^\d{1,6}$/.test(value)) return Number(value);
  return NaN;
}

export function validateProductInput(body, { creating }) {
  const bodyError = exactKeys(body, productFields, "Product");
  if (bodyError) return bodyError;
  if (body.clearGalleryImages !== undefined && (creating || body.clearGalleryImages !== "true")) {
    return "Clear additional product photos using the provided option.";
  }

  const variants = parseProductVariants(body.variants);
  if (body.variants !== undefined && !variants) return "Product shades must be a valid list.";
  const required = creating
    ? [...productFields.slice(0, 4), ...((variants?.length ?? 0) ? [] : ["stock"])]
    : Object.keys(body);
  if (!creating && required.length === 0) return "Provide at least one product field to update.";
  if (required.includes("name") && !validText(body.name, 2, 100)) return "Product name must be 2-100 characters.";
  if (required.includes("description") && !validText(body.description, 5, 1000)) return "Description must be 5-1000 characters.";
  if (required.includes("category") && !categories.includes(body.category)) return "Choose a valid product category.";
  if (required.includes("price") && !validPrice(parsePrice(body.price))) return "Price must be a positive amount with up to 2 decimal places.";
  if (required.includes("stock") && !validStock(parseStock(body.stock))) return "Stock must be a whole number between 0 and 100000.";
  if (variants) {
    if (variants.length > 8) return "A product can have up to 8 shades.";
    const seen = new Set();
    for (const variant of variants) {
      const variantBodyError = exactKeys(variant, ["name", "stock"], "Product shade");
      if (variantBodyError) return variantBodyError;
      if (!variant || typeof variant !== "object" || !validText(variant.name, 1, 40) || !validStock(parseStock(variant.stock))) {
        return "Each shade needs a name and a whole-number stock amount between 0 and 100000.";
      }
      const normalizedName = variant.name.trim().toLowerCase();
      if (seen.has(normalizedName)) return "Each shade name must be unique.";
      seen.add(normalizedName);
    }
    if (variants.length && variants.reduce((sum, variant) => sum + parseStock(variant.stock), 0) > 100000) {
      return "Combined shade stock cannot exceed 100000.";
    }
  }
  if (body.imageAlt !== undefined && !validText(body.imageAlt, 1, 200)) return "Image description must be 1-200 characters.";
  if (body.badge !== undefined && (typeof body.badge !== "string" || body.badge.trim().length > 30)) return "Badge must be 30 characters or fewer.";
  if (body.tone !== undefined && (typeof body.tone !== "string" || body.tone.trim().length > 30)) return "Tone must be 30 characters or fewer.";
  return "";
}

export function normalizeProductInput(body) {
  const normalized = { ...body };
  if (normalized.price !== undefined) normalized.price = parsePrice(normalized.price);
  if (normalized.stock !== undefined) normalized.stock = parseStock(normalized.stock);
  if (normalized.variants !== undefined) {
    normalized.variants = parseProductVariants(normalized.variants).map((variant) => ({ name: variant.name.trim(), stock: parseStock(variant.stock) }));
    if (normalized.variants.length) normalized.stock = normalized.variants.reduce((sum, variant) => sum + variant.stock, 0);
  }
  for (const field of ["name", "description", "category", "imageAlt", "badge", "tone"]) {
    if (typeof normalized[field] === "string") normalized[field] = normalized[field].trim();
  }
  return normalized;
}
