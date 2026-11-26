import multer from "multer";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 17, fields: 24, parts: 42 },
  fileFilter(req, file, callback) {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.mimetype)) {
      return callback(Object.assign(new Error("Upload a JPEG, PNG, or WebP image."), { status: 400 }));
    }
    return callback(null, true);
  },
});

export default upload;
