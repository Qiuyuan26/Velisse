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
    imageAlt: { type: String, default: "", maxlength: 200 },
    badge: { type: String, default: "", maxlength: 30 },
    tone: { type: String, default: "", maxlength: 30 },
    stock: { type: Number, required: true, min: 0, max: 100000 },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export default mongoose.model("Product", productSchema);
