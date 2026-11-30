import assert from "node:assert/strict";
import test from "node:test";
import { detectImageContentType, saveMediaImage } from "../src/utils/mediaAssets.js";

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const webp = Buffer.from("RIFF0000WEBP");

test("uploaded media types are verified from the image bytes", () => {
  assert.equal(detectImageContentType(jpeg), "image/jpeg");
  assert.equal(detectImageContentType(png), "image/png");
  assert.equal(detectImageContentType(webp), "image/webp");
  assert.throws(() => detectImageContentType(Buffer.from("not an image")), /valid JPEG, PNG, or WebP/);
});

test("image uploads reject mismatched browser MIME types before persistence", async () => {
  await assert.rejects(
    saveMediaImage({ buffer: png, mimetype: "image/jpeg", originalname: "evidence.jpg" }, "report"),
    { status: 400 },
  );
});
