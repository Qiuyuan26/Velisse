import mongoose from "mongoose";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import {
  addressFields,
  calculateVoucherDiscount,
  normalizeVoucherCode,
  validateDeliveryAddress,
  validateOrderItems,
  validateVoucherCode,
} from "../utils/orderValidation.js";
import { exactKeys } from "../utils/validation.js";
import { createCheckoutSession } from "../utils/paymongo.js";

const deliveryFee = 50;

async function restoreReservedStock(reservedItems) {
  await Promise.all(
    reservedItems.map(({ productId, variantId, quantity }) =>
      Product.updateOne(
        { _id: productId },
        variantId
          ? { $inc: { stock: quantity, "variants.$[variant].stock": quantity } }
          : { $inc: { stock: quantity } },
        variantId ? { arrayFilters: [{ "variant._id": variantId }] } : undefined,
      ),
    ),
  );
}

export async function createOrder(req, res) {
  const body = req.body ?? {};
  const bodyError = exactKeys(req.body, ["items", "deliveryAddress", "voucherCode", "paymentMethod"]);
  const itemsError = validateOrderItems(body.items);
  const addressError = validateDeliveryAddress(body.deliveryAddress);
  const voucherError = validateVoucherCode(body.voucherCode);
  const paymentMethod = body.paymentMethod ?? "cash_on_delivery";
  if (bodyError || itemsError || addressError || voucherError || !["cash_on_delivery", "gcash"].includes(paymentMethod)) {
    return res.status(400).json({ message: bodyError || itemsError || addressError || voucherError || "Choose a supported payment method." });
  }

  const productIds = [...new Set(body.items.map((item) => item.productId))];
  const voucherCode = normalizeVoucherCode(body.voucherCode);
  const products = await Product.find({ _id: { $in: productIds }, isActive: true });
  if (products.length !== productIds.length) {
    return res.status(400).json({ message: "One or more products are no longer available." });
  }
  const sellerId = String(products[0].seller);
  if (products.some((product) => String(product.seller) !== sellerId)) {
    return res.status(400).json({ message: "Please place separate orders for products from different sellers." });
  }
  if (voucherCode && await Order.exists({ customer: req.user.id, status: { $ne: "cancelled" } })) {
    return res.status(409).json({ message: "HELLOVELLise is only available on your first successful order." });
  }

  const reserved = [];
  let voucherClaimed = false;
  try {
    if (voucherCode) {
      const customer = await User.findOneAndUpdate(
        { _id: req.user.id, welcomeVoucherUsed: { $ne: true } },
        { $set: { welcomeVoucherUsed: true } },
        { new: true },
      );
      if (!customer) {
        const error = new Error("HELLOVELLise is only available on your first successful order.");
        error.status = 409;
        throw error;
      }
      voucherClaimed = true;
    }

    for (const item of body.items) {
      const filter = { _id: item.productId, seller: sellerId, isActive: true, stock: { $gte: item.quantity } };
      let update;
      if (item.variantId) {
        filter.variants = { $elemMatch: { _id: item.variantId, stock: { $gte: item.quantity } } };
        update = { $inc: { stock: -item.quantity, "variants.$.stock": -item.quantity } };
      } else {
        filter.$or = [{ variants: { $exists: false } }, { variants: { $size: 0 } }];
        update = { $inc: { stock: -item.quantity } };
      }
      const product = await Product.findOneAndUpdate(
        filter,
        update,
        { new: true },
      );
      if (!product) {
        const error = new Error("One or more products do not have enough stock.");
        error.status = 409;
        throw error;
      }
      reserved.push({ productId: product.id, variantId: item.variantId, quantity: item.quantity, product });
    }

    const orderItems = reserved.map(({ product, variantId, quantity }) => {
      const variant = variantId ? product.variants.id(variantId) : null;
      return {
        product: product.id,
        name: product.name,
        variantId: variant?._id || null,
        variantName: variant?.name || "",
        image: variant?.image || product.image,
        quantity,
        unitPrice: product.price,
      };
    });
    const subtotal = Number(orderItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0).toFixed(2));
    const discountAmount = calculateVoucherDiscount(subtotal, voucherCode);
    let order = await Order.create({
      customer: req.user.id,
      seller: sellerId,
      items: orderItems,
      deliveryAddress: Object.fromEntries(
        addressFields.map((field) => [field, body.deliveryAddress[field].trim()]),
      ),
      subtotal,
      voucherCode,
      discountAmount,
      deliveryFee,
      total: Number((subtotal - discountAmount + deliveryFee).toFixed(2)),
      paymentMethod,
      statusHistory: [{ status: "placed", actor: req.user.id, occurredAt: new Date() }],
    });
    if (paymentMethod !== "cash_on_delivery") {
      try {
        const session = await createCheckoutSession({
          order,
          method: paymentMethod,
          origin: (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(",")[0].trim(),
        });
        order.paymentCheckoutSessionId = session.id;
        await order.save();
        return res.status(201).json({ order, checkoutUrl: session.checkoutUrl });
      } catch (error) {
        order.status = "cancelled";
        await order.save();
        await restoreReservedStock(reserved);
        if (voucherClaimed) await User.updateOne({ _id: req.user.id }, { $set: { welcomeVoucherUsed: false } });
        return res.status(502).json({ message: error.message || "Online checkout is unavailable. Try another payment method." });
      }
    }
    return res.status(201).json(order);
  } catch (error) {
    if (reserved.length) await restoreReservedStock(reserved);
    if (voucherClaimed) {
      await User.updateOne({ _id: req.user.id }, { $set: { welcomeVoucherUsed: false } });
    }
    throw error;
  }
}

export async function handlePaymongoWebhook(req, res) {
  const secret = process.env.PAYMONGO_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ message: "Payment webhook is not configured." });
  const signature = req.get("x-paymongo-signature") || "";
  const crypto = await import("node:crypto");
  const expected = crypto.createHmac("sha256", secret).update(req.body).digest("hex");
  const supplied = signature.split(",").map((part) => part.trim().replace(/^(?:te|li|v1)=/, ""));
  const valid = supplied.some((value) => {
    const a = Buffer.from(value, "hex");
    const b = Buffer.from(expected, "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
  if (!valid) return res.status(401).json({ message: "Invalid webhook signature." });
  let event;
  try { event = JSON.parse(req.body.toString("utf8")); } catch { return res.status(400).json({ message: "Invalid webhook payload." }); }
  const payload = event?.data;
  if (payload?.type === "checkout_session.payment.paid") {
    const session = payload.data;
    const reference = session?.attributes?.reference_number;
    const paid = (session?.attributes?.payments || []).find((payment) => payment?.attributes?.status === "paid");
    if (reference && paid) {
      const grossAmount = Number(paid.attributes.amount ?? 0) / 100;
      const order = await Order.findOne({ _id: reference, paymentCheckoutSessionId: session.id, paymentStatus: "pending", status: { $ne: "cancelled" }, paymentMethod: { $in: ["card", "gcash"] } });
      if (order && paid.attributes.currency === "PHP" && grossAmount >= order.total) {
        order.paymentStatus = "paid";
        order.sellerPayoutAmount = Number(Math.max(0, order.subtotal - order.discountAmount).toFixed(2));
        order.sellerPayoutStatus = "pending";
        await order.save();
      }
    }
  }
  return res.status(200).json({ received: true });
}

export async function listCustomerOrders(req, res) {
  const orders = await Order.find({ customer: req.user.id })
    .populate("seller", "storeName")
    .populate("deliveryAgent", "name phone")
    .populate("statusHistory.actor", "name role")
    .sort({ createdAt: -1 });
  return res.json(orders);
}

export async function cancelOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order id." });
  const order = await Order.findOneAndUpdate(
    {
      _id: req.params.id,
      customer: req.user.id,
      paymentMethod: "cash_on_delivery",
      paymentStatus: { $ne: "paid" },
      status: { $in: ["placed", "confirmed", "ready_for_pickup"] },
    },
    {
      $set: { status: "cancelled" },
      $push: { statusHistory: { status: "cancelled", actor: req.user.id, occurredAt: new Date() } },
    },
    { new: true },
  );
  if (!order) return res.status(409).json({ message: "Only cash-on-delivery orders before rider pickup can be cancelled." });
  if (order.paymentStatus !== "paid") await restoreReservedStock(order.items.map((item) => ({ productId: item.product, variantId: item.variantId, quantity: item.quantity })));
  if (order.voucherCode) {
    await User.updateOne({ _id: order.customer }, { $set: { welcomeVoucherUsed: false } });
  }
  return res.json(order);
}
