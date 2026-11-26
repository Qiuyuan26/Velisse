import mongoose from "mongoose";
import Product from "../models/Product.js";
import User from "../models/User.js";
import { exactKeys } from "../utils/validation.js";

function exposeProduct(product) {
  const seller = product.seller;
  return {
    ...product,
    id: String(product._id),
    sellerId: String(seller?._id || seller),
    sellerName: seller?.storeName || "Vellise Seller",
  };
}

export async function listProducts(req, res) {
  const queryError = exactKeys(req.query, ["category", "search"], "Query");
  const categories = ["All", "Face", "Lips", "Eyes", "Eyeshadow", "Eyeliner", "Mascara", "Lash Clusters", "Tools"];
  if (
    queryError ||
    (req.query.category !== undefined && (typeof req.query.category !== "string" || !categories.includes(req.query.category))) ||
    (req.query.search !== undefined && (typeof req.query.search !== "string" || req.query.search.length > 80))
  ) {
    return res.status(400).json({ message: queryError || "Use a valid category and a search of 80 characters or fewer." });
  }
  const filter = {};
  if (typeof req.query.category === "string" && req.query.category !== "All") {
    filter.category = req.query.category;
  }
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const search = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: search, $options: "i" } },
      { description: { $regex: search, $options: "i" } },
    ];
  }

  filter.isActive = true;
  const approvedSellers = await User.find({ role: "seller", isActive: true, $or: [{ "verification.status": "approved" }, { "verification.status": { $exists: false } }] }).distinct("_id");
  filter.seller = { $in: approvedSellers };
  const products = await Product.find(filter).populate("seller", "storeName").sort({ name: 1 }).lean();
  return res.json(products.map(exposeProduct));
}

export async function getProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid product id." });
  }
  const approvedSellers = await User.find({ role: "seller", isActive: true, $or: [{ "verification.status": "approved" }, { "verification.status": { $exists: false } }] }).distinct("_id");
  const product = await Product.findOne({ _id: req.params.id, isActive: true, seller: { $in: approvedSellers } })
    .populate("seller", "storeName")
    .lean();
  if (!product) {
    return res.status(404).json({ message: "Product not found." });
  }
  return res.json(exposeProduct(product));
}
