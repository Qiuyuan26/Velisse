import { createHash, randomBytes } from "node:crypto";

export function createAuthToken() {
  return randomBytes(32).toString("hex");
}

export function hashAuthToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function wasRecentlySent(timestamp, now = Date.now(), cooldownMs = 60_000) {
  return timestamp instanceof Date &&
    Number.isFinite(timestamp.getTime()) &&
    now - timestamp.getTime() < cooldownMs;
}
