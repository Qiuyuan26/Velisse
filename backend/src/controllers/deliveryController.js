import mongoose from "mongoose";
import Order from "../models/Order.js";
import { exactKeys } from "../utils/validation.js";
import { validateCoordinates } from "../utils/deliveryValidation.js";

const nextStatus = {
  ready_for_pickup: "picked_up",
  picked_up: "in_transit",
  in_transit: "delivered",
};

export async function listAssignedOrders(req, res) {
  const orders = await Order.find({ deliveryAgent: req.user.id })
    .populate("seller", "storeName")
    .populate("customer", "name")
    .populate("statusHistory.actor", "name role")
    .sort({ createdAt: -1 });
  return res.json(orders);
}

export async function updateDeliveryStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order id." });
  const body = req.body ?? {};
  const bodyError = exactKeys(req.body, ["status"]);
  const allowedStatuses = ["picked_up", "in_transit", "delivered"];
  if (bodyError || !allowedStatuses.includes(body.status)) {
    return res.status(400).json({ message: bodyError || "Choose a valid delivery status." });
  }

  const expectedStatus = { picked_up: "ready_for_pickup", in_transit: "picked_up", delivered: "in_transit" }[body.status];
  const order = await Order.findOneAndUpdate({
    _id: req.params.id,
    deliveryAgent: req.user.id,
    status: expectedStatus,
  }, {
    $set: { status: body.status, ...(body.status === "delivered" ? { paymentStatus: "paid" } : {}) },
    $push: { statusHistory: { status: body.status, actor: req.user.id, occurredAt: new Date() } },
  }, { new: true });
  if (!order || nextStatus[expectedStatus] !== body.status) {
    return res.status(409).json({ message: "This delivery status cannot be set at this stage." });
  }
  return res.json(order);
}

export async function updateDeliveryLocation(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order id." });
  const validationError = validateCoordinates(req.body ?? {});
  if (validationError) return res.status(400).json({ message: validationError });

  const now = new Date();
  const minimumInterval = new Date(now.getTime() - 10_000);
  const order = await Order.findOneAndUpdate(
    {
      _id: req.params.id,
      deliveryAgent: req.user.id,
      status: { $in: ["picked_up", "in_transit"] },
      $or: [
        { "tracking.currentLocation.updatedAt": { $exists: false } },
        { "tracking.currentLocation.updatedAt": { $lte: minimumInterval } },
      ],
    },
    {
      $set: {
        "tracking.currentLocation": {
          latitude: req.body.latitude,
          longitude: req.body.longitude,
          recordedAt: now,
          updatedAt: now,
        },
      },
      $push: {
        "tracking.locationHistory": {
          $each: [{ latitude: req.body.latitude, longitude: req.body.longitude, recordedAt: now }],
          $slice: -240,
        },
      },
    },
    { new: true, projection: { tracking: 1, status: 1 } },
  );
  if (!order) {
    const assignedOrder = await Order.exists({ _id: req.params.id, deliveryAgent: req.user.id });
    if (!assignedOrder) return res.status(404).json({ message: "Assigned delivery not found." });
    return res.status(409).json({ message: "Location sharing is available only while a delivery is picked up or in transit, and updates are limited to one every 10 seconds." });
  }
  return res.json(order.tracking);
}
