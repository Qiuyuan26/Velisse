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
  if (!validText(address.name, 2, 80) || /\d/.test(address.name)) return "Recipient name must be 2-80 characters and contain no numbers.";
  if (typeof address.phone !== "string" || !/^09\d{9}$/.test(address.phone)) {
    return "Enter an 11-digit Philippine mobile number starting with 09.";
  }
  if (!validText(address.addressLine, 5, 200) || /^\d+$/.test(address.addressLine.trim())) {
    return "Street address must be 5-200 characters and cannot contain only numbers.";
  }
  if (!validText(address.city, 2, 80) || /^\d+$/.test(address.city.trim())) {
    return "City must be 2-80 characters and cannot contain only numbers.";
  }
  if (!validText(address.region, 2, 80)) return "Region must be 2-80 characters.";
  if (typeof address.postalCode !== "string" || !/^\d{4}$/.test(address.postalCode)) {
    return "Postal code must contain exactly 4 numbers.";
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
