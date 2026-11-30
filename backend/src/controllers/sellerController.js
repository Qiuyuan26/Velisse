import mongoose from "mongoose";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import { removeProductImage, saveProductImage } from "../utils/productImages.js";
import { normalizeProductInput, parseProductVariants, validateProductInput } from "../utils/productValidation.js";
import { exactKeys, validStock } from "../utils/validation.js";
import { validateEstimatedDeliveryAt } from "../utils/deliveryValidation.js";

export async function listSellerProducts(req, res) {
  const products = await Product.find({ seller: req.user.id, isActive: true }).sort({ createdAt: -1 }).lean();
  return res.json(products);
}

function productImagePaths(product) {
  return new Set([product.image, ...(product.images || []), ...(product.variants || []).map((variant) => variant.image)].filter(Boolean));
}

function productGalleryImages(product) {
  const variantImages = new Set((product.variants || []).map((variant) => variant.image));
  return (product.images || []).filter((image) => image !== product.image && !variantImages.has(image));
}

export async function createProduct(req, res) {
  const validationError = validateProductInput(req.body, { creating: true });
  if (validationError) return res.status(400).json({ message: validationError });
  const variantInputs = parseProductVariants(req.body.variants);
  const variantFiles = req.files?.variantImages || [];
  const galleryFiles = req.files?.galleryImages || [];
  const mainImageFile = req.files?.image?.[0];
  if (variantInputs.length && variantFiles.length !== variantInputs.length) {
    return res.status(400).json({ message: "Upload one image for every product shade." });
  }
  if (!variantInputs.length && !mainImageFile) return res.status(400).json({ message: "Upload a product image." });

  const savedImages = [];
  try {
    const variantImages = [];
    for (const file of variantFiles) {
      const image = await saveProductImage(file);
      savedImages.push(image);
      variantImages.push(image);
    }
    const galleryImages = [];
    for (const file of galleryFiles) {
      const galleryImage = await saveProductImage(file);
      savedImages.push(galleryImage);
      galleryImages.push(galleryImage);
    }
    const image = variantInputs.length ? variantImages[0] : await saveProductImage(mainImageFile);
    if (!variantInputs.length) savedImages.push(image);
    const normalized = normalizeProductInput(req.body);
    const product = await Product.create({
      ...normalized,
      image,
      images: [...new Set([image, ...galleryImages, ...variantImages])],
      variants: variantInputs.map((variant, index) => ({ name: variant.name.trim(), stock: Number(variant.stock), image: variantImages[index] })),
      seller: req.user.id,
    });
    return res.status(201).json(product);
  } catch (error) {
    await Promise.all(savedImages.map((image) => removeProductImage(image)));
    throw error;
  }
}

export async function updateProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid product id." });
  if (req.body?.variants !== undefined) return res.status(400).json({ message: "Update shade stock through its individual shade control." });
  const validationError = validateProductInput(req.body, { creating: false });
  if (validationError) return res.status(400).json({ message: validationError });

  const product = await Product.findOne({ _id: req.params.id, seller: req.user.id, isActive: true });
  if (!product) return res.status(404).json({ message: "Product not found." });

  const updates = normalizeProductInput(req.body);
  const imageFile = req.files?.image?.[0];
  const galleryFiles = req.files?.galleryImages || [];
  const clearGalleryImages = updates.clearGalleryImages === "true";
  delete updates.clearGalleryImages;
  if (product.variants.length && updates.stock !== undefined) {
    return res.status(400).json({ message: "Update shade stock through its individual shade control." });
  }
  const oldImages = productImagePaths(product);
  const savedImages = [];
  try {
    let galleryImages = productGalleryImages(product);
    if (imageFile) {
      product.image = await saveProductImage(imageFile);
      savedImages.push(product.image);
    }
    if (galleryFiles.length) {
      galleryImages = [];
      for (const file of galleryFiles) {
        const image = await saveProductImage(file);
        savedImages.push(image);
        galleryImages.push(image);
      }
    } else if (clearGalleryImages) {
      galleryImages = [];
    }
    Object.assign(product, updates);
    product.images = [...new Set([product.image, ...galleryImages, ...product.variants.map((variant) => variant.image)])];
    await product.save();
  } catch (error) {
    await Promise.all(savedImages.map((image) => removeProductImage(image)));
    throw error;
  }
  const remainingImages = productImagePaths(product);
  await Promise.all([...oldImages].filter((image) => !remainingImages.has(image)).map((image) => removeProductImage(image)));
  return res.json(product);
}

export async function updateProductVariantImage(req, res) {
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.variantId)) {
    return res.status(400).json({ message: "Invalid product or shade id." });
  }
  if (!req.file) return res.status(400).json({ message: "Choose a shade photo." });
  const product = await Product.findOne({ _id: req.params.id, seller: req.user.id, isActive: true });
  const variant = product?.variants.id(req.params.variantId);
  if (!product || !variant) return res.status(404).json({ message: "Product shade not found." });

  const oldImages = productImagePaths(product);
  const galleryImages = productGalleryImages(product);
  const oldVariantImage = variant.image;
  const newImage = await saveProductImage(req.file);
  variant.image = newImage;
  if (product.image === oldVariantImage) product.image = newImage;
  product.images = [...new Set([product.image, ...galleryImages, ...product.variants.map((item) => item.image)])];
  try {
    await product.save();
  } catch (error) {
    await removeProductImage(newImage);
    throw error;
  }
  const remainingImages = productImagePaths(product);
  await Promise.all([...oldImages].filter((image) => !remainingImages.has(image)).map((image) => removeProductImage(image)));
  return res.json(product);
}

export async function updateProductVariantStock(req, res) {
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.variantId)) {
    return res.status(400).json({ message: "Invalid product or shade id." });
  }
  const body = req.body ?? {};
  const bodyError = exactKeys(body, ["stock"]);
  const stock = typeof body.stock === "number" ? body.stock : typeof body.stock === "string" && /^\d{1,6}$/.test(body.stock) ? Number(body.stock) : NaN;
  if (bodyError || !validStock(stock)) return res.status(400).json({ message: bodyError || "Shade stock must be a whole number between 0 and 100000." });
  const product = await Product.findOne({ _id: req.params.id, seller: req.user.id, isActive: true });
  const variant = product?.variants.id(req.params.variantId);
  if (!product || !variant) return res.status(404).json({ message: "Product shade not found." });
  product.stock += stock - variant.stock;
  variant.stock = stock;
  await product.save();
  return res.json(product);
}

export async function archiveProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid product id." });
  const product = await Product.findOneAndUpdate(
    { _id: req.params.id, seller: req.user.id, isActive: true },
    { $set: { isActive: false } },
    { new: true },
  );
  if (!product) return res.status(404).json({ message: "Product not found." });
  return res.json({ message: "Product removed from the storefront." });
}

export async function sellerAnalytics(req, res) {
  const [summary = { totalOrders: 0, deliveredOrders: 0, openOrders: 0, revenue: 0 }] = await Order.aggregate([
    { $match: { seller: new mongoose.Types.ObjectId(req.user.id), status: { $ne: "cancelled" } } },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        deliveredOrders: { $sum: { $cond: [{ $eq: ["$status", "delivered"] }, 1, 0] } },
        openOrders: { $sum: { $cond: [{ $eq: ["$status", "delivered"] }, 0, 1] } },
        revenue: {
          $sum: {
            $cond: [
              { $eq: ["$status", "delivered"] },
              { $subtract: ["$subtotal", { $ifNull: ["$discountAmount", 0] }] },
              0,
            ],
          },
        },
      },
    },
  ]);
  const bestSellers = await Order.aggregate([
    { $match: { seller: new mongoose.Types.ObjectId(req.user.id), status: "delivered" } },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.product",
        name: { $first: "$items.name" },
        unitsSold: { $sum: "$items.quantity" },
        revenue: {
          $sum: {
            $multiply: [
              "$items.quantity",
              "$items.unitPrice",
              {
                $cond: [
                  { $gt: ["$subtotal", 0] },
                  {
                    $divide: [
                      { $subtract: ["$subtotal", { $ifNull: ["$discountAmount", 0] }] },
                      "$subtotal",
                    ],
                  },
                  1,
                ],
              },
            ],
          },
        },
      },
    },
    { $sort: { unitsSold: -1 } },
  ]);
  const inventory = await Product.aggregate([
    { $match: { seller: new mongoose.Types.ObjectId(req.user.id), isActive: true } },
    { $group: { _id: null, activeProducts: { $sum: 1 }, unitsInStock: { $sum: "$stock" } } },
  ]);
  return res.json({ ...summary, ...inventory[0], bestSellers });
}

export async function listSellerOrders(req, res) {
  const orders = await Order.find({ seller: req.user.id })
    .populate("customer", "name email")
    .populate("deliveryAgent", "name email phone")
    .populate("statusHistory.actor", "name role")
    .sort({ createdAt: -1 });
  return res.json(orders);
}

export async function listDeliveryAgents(req, res) {
  const agents = await User.find({
    role: "delivery", isActive: true,
    $or: [{ "verification.status": "approved" }, { "verification.status": { $exists: false } }],
  }).select("name email").sort({ name: 1 }).lean();
  return res.json(agents);
}

export async function confirmOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order id." });
  const body = req.body ?? {};
  const bodyError = exactKeys(req.body, ["estimatedDeliveryAt"]);
  const estimateError = validateEstimatedDeliveryAt(body.estimatedDeliveryAt);
  if (bodyError || estimateError) {
    return res.status(400).json({ message: bodyError || estimateError });
  }
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, seller: req.user.id, status: "placed" },
    {
      $set: { status: "confirmed", estimatedDeliveryAt: new Date(body.estimatedDeliveryAt) },
      $push: { statusHistory: { status: "confirmed", actor: req.user.id, occurredAt: new Date() } },
    },
    { new: true },
  );
  if (!order) return res.status(409).json({ message: "Only a newly placed order can be confirmed." });
  return res.json(order);
}

export async function dispatchOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order id." });
  const body = req.body ?? {};
  const bodyError = exactKeys(req.body, ["deliveryAgentId"]);
  if (bodyError || !mongoose.isValidObjectId(body.deliveryAgentId)) {
    return res.status(400).json({ message: bodyError || "Choose a valid delivery agent." });
  }
  const agent = await User.findOne({
    _id: body.deliveryAgentId, role: "delivery", isActive: true,
    $or: [{ "verification.status": "approved" }, { "verification.status": { $exists: false } }],
  });
  if (!agent) return res.status(400).json({ message: "That delivery agent is not available." });
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, seller: req.user.id, status: "confirmed" },
    {
      $set: { status: "ready_for_pickup", deliveryAgent: agent.id },
      $push: { statusHistory: { status: "ready_for_pickup", actor: req.user.id, occurredAt: new Date() } },
    },
    { new: true },
  );
  if (!order) return res.status(409).json({ message: "Confirm the order before handing it to a delivery agent." });
  return res.json(order);
}
