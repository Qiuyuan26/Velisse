import mongoose from "mongoose";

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
    imageAlt: { type: String, default: "" },
    badge: { type: String, default: "" },
    tone: { type: String, default: "" },
    stock: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

export default mongoose.model("Product", productSchema);
