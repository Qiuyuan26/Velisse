import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function authenticate(req, res, next) {
  const authorization = req.get("authorization") || "";
  const [scheme, token, extra] = authorization.split(" ");
  if (scheme !== "Bearer" || !token || extra) {
    return res.status(401).json({ message: "Sign in to continue." });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Your session is invalid or expired. Please sign in again." });
  }
  if (!payload || typeof payload !== "object" || typeof payload.userId !== "string") {
    return res.status(401).json({ message: "Your session is invalid. Please sign in again." });
  }
  const user = await User.findById(payload.userId);
  if (!user || !user.isActive) {
    return res.status(401).json({ message: "Your account is unavailable. Please sign in again." });
  }
  req.user = user;
  return next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission to do that." });
    }
    return next();
  };
}

export function requireVerified(req, res, next) {
  if (req.user?.role !== "admin" && req.user?.verification?.status !== "approved") {
    return res.status(403).json({ message: "Your identity document is still awaiting admin approval." });
  }
  return next();
}
