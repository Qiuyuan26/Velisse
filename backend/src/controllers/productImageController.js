import { readProductImage } from "../utils/productImages.js";

export async function getProductImage(req, res) {
  const image = await readProductImage(req.params.id);
  if (!image) return res.status(404).json({ message: "Product image not found." });
  res.set({
    "Content-Type": image.contentType,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  });
  return res.send(image.data);
}
