import { exactKeys, validPrice, validStock, validText } from "./validation.js";

const categories = ["Face", "Lips", "Eyes", "Eyeshadow", "Eyeliner", "Mascara", "Lash Clusters", "Tools"];
const productFields = ["name", "description", "category", "price", "stock", "imageAlt", "badge", "tone"];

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

  const required = creating ? productFields.slice(0, 5) : Object.keys(body);
  if (!creating && required.length === 0) return "Provide at least one product field to update.";
  if (required.includes("name") && !validText(body.name, 2, 100)) return "Product name must be 2-100 characters.";
  if (required.includes("description") && !validText(body.description, 5, 1000)) return "Description must be 5-1000 characters.";
  if (required.includes("category") && !categories.includes(body.category)) return "Choose a valid product category.";
  if (required.includes("price") && !validPrice(parsePrice(body.price))) return "Price must be a positive amount with up to 2 decimal places.";
  if (required.includes("stock") && !validStock(parseStock(body.stock))) return "Stock must be a whole number between 0 and 100000.";
  if (body.imageAlt !== undefined && !validText(body.imageAlt, 1, 200)) return "Image description must be 1-200 characters.";
  if (body.badge !== undefined && (typeof body.badge !== "string" || body.badge.trim().length > 30)) return "Badge must be 30 characters or fewer.";
  if (body.tone !== undefined && (typeof body.tone !== "string" || body.tone.trim().length > 30)) return "Tone must be 30 characters or fewer.";
  return "";
}

export function normalizeProductInput(body) {
  const normalized = { ...body };
  if (normalized.price !== undefined) normalized.price = parsePrice(normalized.price);
  if (normalized.stock !== undefined) normalized.stock = parseStock(normalized.stock);
  for (const field of ["name", "description", "category", "imageAlt", "badge", "tone"]) {
    if (typeof normalized[field] === "string") normalized[field] = normalized[field].trim();
  }
  return normalized;
}
