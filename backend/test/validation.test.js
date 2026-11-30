import test from "node:test";
import assert from "node:assert/strict";
import {
  validateCoordinates,
  validateEstimatedDeliveryAt,
  validateOrderMessage,
} from "../src/utils/deliveryValidation.js";
import {
  calculateVoucherDiscount,
  normalizeVoucherCode,
  validateDeliveryAddress,
  validateOrderItems,
  validateVoucherCode,
} from "../src/utils/orderValidation.js";
import { normalizeProductInput, validateProductInput } from "../src/utils/productValidation.js";
import { exactKeys, validEmail, validPassword, validPhone, validPrice, validReportReason, validStock } from "../src/utils/validation.js";
import { canAccessOrderMessages } from "../src/controllers/messageController.js";

test("account validation rejects malformed emails and weak passwords", () => {
  assert.equal(validEmail("shopper@example.com"), true);
  assert.equal(validEmail("not-an-email"), false);
  assert.equal(validEmail("shopper@bad..example.com"), false);
  assert.equal(validEmail(".shopper@example.com"), false);
  assert.equal(validEmail(`${"a".repeat(250)}@example.com`), false);
  assert.equal(validPassword("StrongPass123"), true);
  assert.equal(validPassword("lowercase123"), false);
  assert.equal(validPassword("NoNumberHere"), false);
  assert.equal(validPassword(`StrongPass1${"x".repeat(64)}`), false);
  assert.equal(validPhone("+63 917 123 4567"), true);
  assert.equal(validPhone("123"), false);
});

test("prices and stock accept only bounded currency and whole-number values", () => {
  assert.equal(validPrice(19.99), true);
  assert.equal(validPrice(19.999), false);
  assert.equal(validPrice(0), false);
  assert.equal(validPrice(100000.01), false);
  assert.equal(validStock(0), true);
  assert.equal(validStock(25), true);
  assert.equal(validStock(1.5), false);
  assert.equal(validStock(100001), false);
});

test("seller product input rejects unknown fields and invalid numeric strings", () => {
  const validProduct = {
    name: "Soft Skin Tint",
    description: "Breathable coverage for everyday wear",
    category: "Face",
    price: "32.50",
    stock: "12",
  };
  assert.equal(validateProductInput(validProduct, { creating: true }), "");
  assert.match(validateProductInput({ ...validProduct, category: "Eyes" }, { creating: true }), /valid product category/);
  assert.deepEqual(normalizeProductInput(validProduct), {
    ...validProduct,
    price: 32.5,
    stock: 12,
  });
  assert.match(validateProductInput({ ...validProduct, isAdmin: true }, { creating: true }), /Unexpected/);
  assert.match(validateProductInput({ ...validProduct, price: "1.999" }, { creating: true }), /Price/);
  assert.match(validateProductInput({ ...validProduct, stock: "-1" }, { creating: true }), /Stock/);
  assert.equal(validateProductInput({ stock: 4 }, { creating: false }), "");
  assert.equal(validateProductInput({ clearGalleryImages: "true" }, { creating: false }), "");
  assert.match(validateProductInput({ clearGalleryImages: "false" }, { creating: false }), /Clear additional product photos/);
  assert.match(validateProductInput({ stock: 4.5 }, { creating: false }), /whole number/);
});

test("delivery addresses require valid contact and postal details with no extra fields", () => {
  const address = {
    name: "Alex Shopper",
    phone: "09171234567",
    addressLine: "123 Garden Street",
    city: "Rosewood",
    region: "Metro Manila",
    postalCode: "1000",
  };
  assert.equal(validateDeliveryAddress(address), "");
  assert.match(validateDeliveryAddress({ ...address, name: "Alex 2 Shopper" }), /Recipient name/);
  assert.match(validateDeliveryAddress({ ...address, phone: "+639171234567" }), /11-digit/);
  assert.match(validateDeliveryAddress({ ...address, phone: "0917 123 4567" }), /11-digit/);
  assert.match(validateDeliveryAddress({ ...address, addressLine: "123456" }), /Street address/);
  assert.equal(validateDeliveryAddress({ ...address, addressLine: "123 Main Street" }), "");
  assert.match(validateDeliveryAddress({ ...address, city: "12345" }), /City/);
  assert.match(validateDeliveryAddress({ ...address, postalCode: "10A0" }), /Postal code/);
  assert.match(validateDeliveryAddress({ ...address, postalCode: "123" }), /Postal code/);
  assert.match(validateDeliveryAddress({ ...address, isAdmin: true }), /Unexpected/);
});

test("orders require unique products and integer quantities within limits", () => {
  const id = "64a1f23b9c9b2b0012345678";
  assert.equal(validateOrderItems([{ productId: id, quantity: 2 }]), "");
  assert.match(validateOrderItems([{ productId: id, quantity: "2" }]), /whole number/);
  assert.match(validateOrderItems([{ productId: id, quantity: 21 }]), /whole number/);
  assert.match(validateOrderItems([{ productId: id, quantity: 1 }, { productId: id, quantity: 2 }]), /once/);
  assert.match(validateOrderItems([{ productId: id, quantity: 1, unitPrice: 1 }]), /Unexpected/);
  assert.match(validateOrderItems([]), /between 1 and 20/);
});

test("the welcome voucher is case-insensitive, strict, and discounts only the subtotal", () => {
  assert.equal(validateVoucherCode(undefined), "");
  assert.equal(validateVoucherCode(""), "");
  assert.equal(validateVoucherCode(" hellovellise "), "");
  assert.equal(validateVoucherCode("NOT-A-VOUCHER"), "That voucher code is not valid.");
  assert.match(validateVoucherCode(123), /valid voucher/);
  assert.match(validateVoucherCode("x".repeat(41)), /valid voucher/);
  assert.equal(normalizeVoucherCode("hellovellise"), "HELLOVELLise");
  assert.equal(normalizeVoucherCode("wrong"), "");
  assert.equal(calculateVoucherDiscount(32.5, "HELLOVELLise"), 3.25);
  assert.equal(calculateVoucherDiscount(19.99, "HELLOVELLise"), 2);
  assert.equal(calculateVoucherDiscount(32.5, ""), 0);
  assert.equal(calculateVoucherDiscount(32.5, "wrong"), 0);
});

test("live delivery locations require bounded numeric coordinates", () => {
  assert.equal(validateCoordinates({ latitude: 37.7749, longitude: -122.4194 }), "");
  assert.match(validateCoordinates({ latitude: "37.7749", longitude: -122.4194 }), /Latitude/);
  assert.match(validateCoordinates({ latitude: 91, longitude: 0 }), /Latitude/);
  assert.match(validateCoordinates({ latitude: 0, longitude: 181 }), /Longitude/);
  assert.match(validateCoordinates({ latitude: 0, longitude: 0, orderId: "other" }), /Unexpected/);
});

test("seller delivery estimates must be valid future UTC times within 30 days", () => {
  const now = new Date("2026-01-01T10:00:00.000Z");
  assert.equal(validateEstimatedDeliveryAt("2026-01-02T10:00:00.000Z", now), "");
  assert.match(validateEstimatedDeliveryAt("2026-01-01T09:00:00.000Z", now), /future/);
  assert.match(validateEstimatedDeliveryAt("2026-02-02T10:00:00.000Z", now), /30 days/);
  assert.match(validateEstimatedDeliveryAt("tomorrow", now), /valid/);
  assert.match(validateEstimatedDeliveryAt("2026-01-02T10:00:00Z", now), /valid/);
});

test("order chat messages reject blank, oversized, and unexpected input", () => {
  assert.equal(validateOrderMessage({ body: "On the way, thank you!" }), "");
  assert.match(validateOrderMessage({ body: "   " }), /1-2000/);
  assert.match(validateOrderMessage({ body: "x".repeat(2001) }), /1-2000/);
  assert.match(validateOrderMessage({ body: "Hello", sender: "another-user" }), /Unexpected/);
});

test("order chats are limited to the buyer, seller, and assigned rider", () => {
  const order = { customer: "buyer-id", seller: "seller-id", deliveryAgent: "rider-id" };
  assert.equal(canAccessOrderMessages(order, { id: "buyer-id", role: "customer" }), true);
  assert.equal(canAccessOrderMessages(order, { id: "seller-id", role: "seller" }), true);
  assert.equal(canAccessOrderMessages(order, { id: "rider-id", role: "delivery" }), true);
  assert.equal(canAccessOrderMessages(order, { id: "admin-id", role: "admin" }), false);
  assert.equal(canAccessOrderMessages(order, { id: "other-rider", role: "delivery" }), false);
});

test("strict key validation rejects nulls and arrays", () => {
  assert.match(exactKeys(null, ["email"]), /object/);
  assert.match(exactKeys([], ["email"]), /object/);
  assert.equal(exactKeys({ email: "one@example.com" }, ["email"]), "");
});

test("report reasons include counterfeit product reports", () => {
  assert.equal(validReportReason("fake_product"), true);
  assert.equal(validReportReason("unknown"), false);
});
