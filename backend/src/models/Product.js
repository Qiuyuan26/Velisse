import mongoose from "mongoose";

const productVariantSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 40 },
  image: { type: String, required: true },
  stock: { type: Number, required: true, min: 0, max: 100000 },
});

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: ["Face", "Lips", "Eyes", "Eyeshadow", "Eyeliner", "Mascara", "Lash Clusters", "Tools"],
    },
    price: { type: Number, required: true, min: 0 },
    image: { type: String, required: true },
    images: { type: [String], default: [] },
    imageAlt: { type: String, default: "", maxlength: 200 },
    badge: { type: String, default: "", maxlength: 30 },
    tone: { type: String, default: "", maxlength: 30 },
    stock: { type: Number, required: true, min: 0, max: 100000 },
    variants: { type: [productVariantSchema], default: [] },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export default mongoose.model("Product", productSchema);
