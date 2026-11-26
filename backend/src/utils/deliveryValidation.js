import { exactKeys, validText } from "./validation.js";

export function validateCoordinates(body) {
  const bodyError = exactKeys(body, ["latitude", "longitude"], "Location");
  if (bodyError) return bodyError;
  if (typeof body.latitude !== "number" || !Number.isFinite(body.latitude) || body.latitude < -90 || body.latitude > 90) {
    return "Latitude must be a number between -90 and 90.";
  }
  if (typeof body.longitude !== "number" || !Number.isFinite(body.longitude) || body.longitude < -180 || body.longitude > 180) {
    return "Longitude must be a number between -180 and 180.";
  }
  return "";
}

export function validateOrderMessage(body) {
  const bodyError = exactKeys(body, ["body"], "Message");
  if (bodyError) return bodyError;
  if (!validText(body.body, 1, 2000)) return "Message must be 1-2000 characters.";
  return "";
}

export function validateEstimatedDeliveryAt(value, now = new Date()) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)
  ) return "Choose a valid estimated delivery date and time.";

  const estimate = new Date(value);
  if (!Number.isFinite(estimate.getTime()) || estimate.toISOString() !== value) {
    return "Choose a valid estimated delivery date and time.";
  }
  const timeUntilEstimate = estimate.getTime() - now.getTime();
  if (timeUntilEstimate < 60_000) return "Estimated delivery must be at least one minute in the future.";
  if (timeUntilEstimate > 30 * 24 * 60 * 60 * 1000) return "Estimated delivery must be within the next 30 days.";
  return "";
}
