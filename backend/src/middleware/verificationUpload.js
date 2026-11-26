import multer from "multer";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 8, parts: 9 },
  fileFilter(req, file, callback) {
    const allowed = ["image/jpeg", "image/png", "application/pdf"];
    if (!allowed.includes(file.mimetype)) {
      return callback(Object.assign(new Error("Upload a clear JPG, PNG, or PDF document under 10 MB."), { status: 400 }));
    }
    return callback(null, true);
  },
});

export function validateVerificationDocument(file) {
  if (!file?.buffer?.length) return "Upload a verification document.";
  const bytes = file.buffer;
  const isJpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isPdf = bytes.subarray(0, 5).toString("ascii") === "%PDF-";
  if (!(file.mimetype === "image/jpeg" && isJpeg) && !(file.mimetype === "image/png" && isPng) && !(file.mimetype === "application/pdf" && isPdf)) {
    return "The document file type could not be verified. Upload a JPG, PNG, or PDF file.";
  }
  return "";
}

export default upload;
