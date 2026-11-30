import mongoose from "mongoose";
import Order from "../models/Order.js";
import OrderMessage from "../models/OrderMessage.js";
import { validateOrderMessage } from "../utils/deliveryValidation.js";

export function canAccessOrderMessages(order, user) {
  const isCustomer = user.role === "customer" && String(order.customer) === user.id;
  const isSeller = user.role === "seller" && String(order.seller) === user.id;
  const isAssignedRider = user.role === "delivery" && String(order.deliveryAgent) === user.id;
  return isCustomer || isSeller || isAssignedRider;
}

async function findParticipatingOrder(orderId, user) {
  if (!mongoose.isValidObjectId(orderId)) return { error: "Invalid order id.", status: 400 };
  const order = await Order.findById(orderId).select("customer seller deliveryAgent");
  if (!order) return { error: "Order not found.", status: 404 };
  if (!canAccessOrderMessages(order, user)) {
    return { error: "Only the buyer, seller, and assigned delivery rider on this order can access its messages.", status: 403 };
  }
  return { order };
}

export async function listOrderMessages(req, res) {
  const result = await findParticipatingOrder(req.params.orderId, req.user);
  if (result.error) return res.status(result.status).json({ message: result.error });

  await OrderMessage.updateMany(
    { order: result.order.id, sender: { $ne: req.user.id }, readBy: { $ne: req.user.id } },
    { $addToSet: { readBy: req.user.id } },
  );
  const messages = await OrderMessage.find({ order: result.order.id })
    .select("-readBy")
    .populate("sender", "name role")
    .sort({ createdAt: -1 })
    .limit(100);
  return res.json(messages.reverse());
}

export async function countUnreadOrderMessages(req, res) {
  const filter = { status: { $ne: "cancelled" } };
  if (req.user.role === "customer") filter.customer = req.user.id;
  else if (req.user.role === "seller") filter.seller = req.user.id;
  else if (req.user.role === "delivery") filter.deliveryAgent = req.user.id;
  else return res.status(403).json({ message: "Only order participants can check unread messages." });

  const orderIds = await Order.find(filter).distinct("_id");
  const count = await OrderMessage.countDocuments({
    order: { $in: orderIds },
    sender: { $ne: req.user.id },
    readBy: { $ne: req.user.id },
  });
  return res.json({ count });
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
