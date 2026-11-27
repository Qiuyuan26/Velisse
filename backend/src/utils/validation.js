export function exactKeys(value, allowed, label = "Request") {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return `${label} must be an object.`;
  }
  const unexpected = Object.keys(value).filter((key) => !allowed.includes(key));
  return unexpected.length ? `Unexpected ${label.toLowerCase()} field: ${unexpected[0]}.` : "";
}

export function validText(value, min, max) {
  return typeof value === "string" && value.trim().length >= min && value.trim().length <= max;
}

export function validEmail(value) {
  if (typeof value !== "string" || value.trim().length > 254) return false;
  const parts = value.trim().split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (
    local.length < 1 ||
    local.length > 64 ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    local.includes("..") ||
    !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)
  ) return false;
  const labels = domain.split(".");
  if (labels.length < 2 || labels.some((label) =>
    label.length < 1 ||
    label.length > 63 ||
    !/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label)
  )) return false;
  const topLevelDomain = labels[labels.length - 1];
  return /^[A-Za-z]{2,63}$/.test(topLevelDomain) ||
    /^xn--[A-Za-z0-9-]{2,59}$/.test(topLevelDomain);
}

export function validPhone(value) {
  return typeof value === "string" && /^\+?[0-9][0-9\s()\-]{6,19}$/.test(value.trim());
}

export function validPassword(value) {
  return typeof value === "string" &&
    value.length >= 10 &&
    value.length <= 72 &&
    Buffer.byteLength(value, "utf8") <= 72 &&
    /[a-z]/.test(value) &&
    /[A-Z]/.test(value) &&
    /\d/.test(value);
}

export function validPrice(value) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0.01 &&
    value <= 100000 &&
    Math.round(value * 100) / 100 === value;
}

export function validStock(value) {
  return Number.isInteger(value) && value >= 0 && value <= 100000;
}

export function validReportReason(value) {
  return ["fake_account", "fake_product", "unsafe_behavior", "order_issue", "harassment", "other"].includes(value);
}
