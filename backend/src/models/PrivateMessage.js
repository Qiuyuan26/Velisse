import mongoose from "mongoose";

const privateMessageSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: 2000 },
  },
  { timestamps: true },
);

privateMessageSchema.index({ sender: 1, recipient: 1, createdAt: -1 });
privateMessageSchema.index({ recipient: 1, sender: 1, createdAt: -1 });

export default mongoose.model("PrivateMessage", privateMessageSchema);
