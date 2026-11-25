import mongoose from "mongoose";
import Product from "../models/Product.js";

export async function listProducts(req, res) {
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

  const products = await Product.find(filter).sort({ name: 1 }).lean();
  return res.json(products);
}

export async function getProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid product id." });
  }
  const product = await Product.findById(req.params.id).lean();
  if (!product) {
    return res.status(404).json({ message: "Product not found." });
  }
  return res.json(product);
}
