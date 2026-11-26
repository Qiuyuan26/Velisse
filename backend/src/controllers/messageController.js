import mongoose from "mongoose";
import Order from "../models/Order.js";
import OrderMessage from "../models/OrderMessage.js";
import { validateOrderMessage } from "../utils/deliveryValidation.js";

async function findParticipatingOrder(orderId, user) {
  if (!mongoose.isValidObjectId(orderId)) return { error: "Invalid order id.", status: 400 };
  const order = await Order.findById(orderId).select("customer seller deliveryAgent");
  if (!order) return { error: "Order not found.", status: 404 };
  const isCustomer = user.role === "customer" && String(order.customer) === user.id;
  const isSeller = user.role === "seller" && String(order.seller) === user.id;
  const isAssignedRider = user.role === "delivery" && String(order.deliveryAgent) === user.id;
  const isAdmin = user.role === "admin";
  if (!isCustomer && !isSeller && !isAssignedRider && !isAdmin) {
    return { error: "Only the buyer, seller, and assigned delivery rider on this order can access its messages.", status: 403 };
  }
  return { order };
}

export async function listOrderMessages(req, res) {
  const result = await findParticipatingOrder(req.params.orderId, req.user);
  if (result.error) return res.status(result.status).json({ message: result.error });

  const messages = await OrderMessage.find({ order: result.order.id })
    .populate("sender", "name role")
    .sort({ createdAt: -1 })
    .limit(100);
  return res.json(messages.reverse());
}

export async function sendOrderMessage(req, res) {
  const result = await findParticipatingOrder(req.params.orderId, req.user);
  if (result.error) return res.status(result.status).json({ message: result.error });
  const validationError = validateOrderMessage(req.body ?? {});
  if (validationError) return res.status(400).json({ message: validationError });

  const message = await OrderMessage.create({
    order: result.order.id,
    sender: req.user.id,
    body: req.body.body.trim(),
  });
  await message.populate("sender", "name role");
  return res.status(201).json(message);
}
