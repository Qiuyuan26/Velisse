import mongoose from "mongoose";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import { addressFields, validateDeliveryAddress, validateOrderItems } from "../utils/orderValidation.js";
import { exactKeys } from "../utils/validation.js";

const deliveryFee = 5;

async function restoreReservedStock(reservedItems) {
  await Promise.all(
    reservedItems.map(({ productId, quantity }) =>
      Product.updateOne({ _id: productId }, { $inc: { stock: quantity } }),
    ),
  );
}

export async function createOrder(req, res) {
  const body = req.body ?? {};
  const bodyError = exactKeys(req.body, ["items", "deliveryAddress"]);
  const itemsError = validateOrderItems(body.items);
  const addressError = validateDeliveryAddress(body.deliveryAddress);
  if (bodyError || itemsError || addressError) {
    return res.status(400).json({ message: bodyError || itemsError || addressError });
  }

  const productIds = body.items.map((item) => item.productId);
  const products = await Product.find({ _id: { $in: productIds }, isActive: true });
  if (products.length !== productIds.length) {
    return res.status(400).json({ message: "One or more products are no longer available." });
  }
  const sellerId = String(products[0].seller);
  if (products.some((product) => String(product.seller) !== sellerId)) {
    return res.status(400).json({ message: "Please place separate orders for products from different sellers." });
  }

  const reserved = [];
  try {
    for (const item of body.items) {
      const product = await Product.findOneAndUpdate(
        { _id: item.productId, seller: sellerId, isActive: true, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } },
        { new: true },
      );
      if (!product) {
        const error = new Error("One or more products do not have enough stock.");
        error.status = 409;
        throw error;
      }
      reserved.push({ productId: product.id, quantity: item.quantity, product });
    }

    const orderItems = reserved.map(({ product, quantity }) => ({
      product: product.id,
      name: product.name,
      image: product.image,
      quantity,
      unitPrice: product.price,
    }));
    const subtotal = Number(orderItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0).toFixed(2));
    const order = await Order.create({
      customer: req.user.id,
      seller: sellerId,
      items: orderItems,
      deliveryAddress: Object.fromEntries(
        addressFields.map((field) => [field, body.deliveryAddress[field].trim()]),
      ),
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      statusHistory: [{ status: "placed", actor: req.user.id, occurredAt: new Date() }],
    });
    return res.status(201).json(order);
  } catch (error) {
    if (reserved.length) await restoreReservedStock(reserved);
    throw error;
  }
}

export async function listCustomerOrders(req, res) {
  const orders = await Order.find({ customer: req.user.id })
    .populate("seller", "storeName")
    .populate("deliveryAgent", "name")
    .populate("statusHistory.actor", "name role")
    .sort({ createdAt: -1 });
  return res.json(orders);
}

export async function cancelOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order id." });
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, customer: req.user.id, status: "placed" },
    {
      $set: { status: "cancelled" },
      $push: { statusHistory: { status: "cancelled", actor: req.user.id, occurredAt: new Date() } },
    },
    { new: true },
  );
  if (!order) return res.status(409).json({ message: "Only newly placed orders can be cancelled." });
  await restoreReservedStock(order.items.map((item) => ({ productId: item.product, quantity: item.quantity })));
  return res.json(order);
}
