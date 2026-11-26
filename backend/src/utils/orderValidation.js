import mongoose from "mongoose";
import { exactKeys, validText } from "./validation.js";

const addressFields = ["name", "phone", "addressLine", "city", "region", "postalCode"];
export const welcomeVoucherCode = "HELLOVELLise";
const welcomeVoucherDiscountRate = 0.1;

export function validateVoucherCode(value) {
  if (value === undefined || (typeof value === "string" && value.trim() === "")) return "";
  if (typeof value !== "string" || value.trim().length > 40) return "Enter a valid voucher code.";
  if (value.trim().toUpperCase() !== welcomeVoucherCode.toUpperCase()) {
    return "That voucher code is not valid.";
  }
  return "";
}

export function normalizeVoucherCode(value) {
  return typeof value === "string" && value.trim().toUpperCase() === welcomeVoucherCode.toUpperCase()
    ? welcomeVoucherCode
    : "";
}

export function calculateVoucherDiscount(subtotal, voucherCode) {
  if (normalizeVoucherCode(voucherCode) !== welcomeVoucherCode) return 0;
  return Number((subtotal * welcomeVoucherDiscountRate).toFixed(2));
}

export function validateDeliveryAddress(address) {
  const bodyError = exactKeys(address, addressFields, "Delivery address");
  if (bodyError) return bodyError;
  if (!validText(address.name, 2, 80)) return "Recipient name must be 2-80 characters.";
  if (
    typeof address.phone !== "string" ||
    !/^\+?[0-9][0-9\s()-]{6,19}$/.test(address.phone.trim()) ||
    address.phone.replace(/\D/g, "").length < 7 ||
    address.phone.replace(/\D/g, "").length > 15
  ) return "Enter a valid phone number.";
  if (!validText(address.addressLine, 5, 200)) return "Street address must be 5-200 characters.";
  if (!validText(address.city, 2, 80)) return "City must be 2-80 characters.";
  if (!validText(address.region, 2, 80)) return "Region must be 2-80 characters.";
  if (typeof address.postalCode !== "string" || !/^(?=.*[A-Za-z0-9])[A-Za-z0-9 -]{3,12}$/.test(address.postalCode.trim())) {
    return "Enter a valid postal code.";
  }
  return "";
}

export function validateOrderItems(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 20) {
    return "An order must contain between 1 and 20 products.";
  }
  const seen = new Set();
  for (const item of items) {
    const bodyError = exactKeys(item, ["productId", "quantity", "variantId"], "Order item");
    if (bodyError) return bodyError;
    if (!mongoose.isValidObjectId(item.productId)) return "Each order item must have a valid product id.";
    if (item.variantId !== undefined && !mongoose.isValidObjectId(item.variantId)) return "Each product shade must have a valid id.";
    const itemKey = `${item.productId}:${item.variantId || "base"}`;
    if (seen.has(itemKey)) return "Each product shade may only appear once in an order.";
    seen.add(itemKey);
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
      return "Product quantity must be a whole number between 1 and 20.";
    }
  }
  return "";
}

export { addressFields };
