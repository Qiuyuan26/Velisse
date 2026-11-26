import { addressFields, validateDeliveryAddress } from "../utils/orderValidation.js";
import { exactKeys } from "../utils/validation.js";

function exposeProfile(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    storeName: user.storeName,
    shippingAddress: user.shippingAddress?.toObject() ?? null,
  };
}

export async function getProfile(req, res) {
  return res.json(exposeProfile(req.user));
}

export async function updateShippingAddress(req, res) {
  const body = req.body ?? {};
  const bodyError = exactKeys(req.body, ["shippingAddress"], "Profile");
  const addressError = validateDeliveryAddress(body.shippingAddress);
  if (bodyError || addressError) {
    return res.status(400).json({ message: bodyError || addressError });
  }

  req.user.shippingAddress = Object.fromEntries(
    addressFields.map((field) => [field, body.shippingAddress[field].trim()]),
  );
  await req.user.save();
  return res.json(exposeProfile(req.user));
}
