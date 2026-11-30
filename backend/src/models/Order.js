import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
    variantName: { type: String, default: "" },
    image: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const deliveryAddressSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    addressLine: { type: String, required: true },
    city: { type: String, required: true },
    region: { type: String, required: true },
    postalCode: { type: String, required: true },
  },
  { _id: false },
);

const locationSchema = new mongoose.Schema(
  {
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
    recordedAt: { type: Date, required: true, default: Date.now },
    updatedAt: { type: Date },
  },
  { _id: false },
);

const statusEventSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true,
      enum: ["placed", "confirmed", "ready_for_pickup", "picked_up", "in_transit", "delivered", "cancelled"],
    },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    occurredAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const refundSchema = new mongoose.Schema({
  amountCents: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  report: { type: mongoose.Schema.Types.ObjectId, ref: "Report", required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  recordedAt: { type: Date, required: true, default: Date.now },
  externalReference: { type: String, default: "", maxlength: 120 },
});

const orderSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    deliveryAgent: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    items: { type: [orderItemSchema], required: true },
    deliveryAddress: { type: deliveryAddressSchema, required: true },
    subtotal: { type: Number, required: true, min: 0 },
    voucherCode: { type: String, default: "" },
    discountAmount: { type: Number, required: true, min: 0, default: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    estimatedDeliveryAt: { type: Date, default: null },
    paymentMethod: { type: String, enum: ["cash_on_delivery", "card", "gcash"], default: "cash_on_delivery" },
    paymentStatus: { type: String, enum: ["pending", "paid"], default: "pending" },
    paymentCheckoutSessionId: { type: String, default: "", index: true },
    refundedCents: { type: Number, default: 0, min: 0 },
    refunds: { type: [refundSchema], default: [], select: false },
    sellerPayoutAmount: { type: Number, default: 0, min: 0 },
    sellerPayoutStatus: { type: String, enum: ["not_applicable", "pending", "paid"], default: "not_applicable" },
    tracking: {
      currentLocation: { type: locationSchema, default: null },
      locationHistory: { type: [locationSchema], default: [] },
    },
    statusHistory: { type: [statusEventSchema], default: [] },
    status: {
      type: String,
      enum: ["placed", "confirmed", "ready_for_pickup", "picked_up", "in_transit", "delivered", "cancelled"],
      default: "placed",
      index: true,
    },
  },
  { timestamps: true },
);

export default mongoose.model("Order", orderSchema);
