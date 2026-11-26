import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { defaultProducts } from "../src/defaultProducts.js";

const categories = new Set([
  "Face",
  "Lips",
  "Eyes",
  "Eyeshadow",
  "Eyeliner",
  "Mascara",
  "Lash Clusters",
  "Tools",
]);
const imageDirectory = fileURLToPath(new URL("../../images/", import.meta.url));

test("default seller catalog has valid, unique listings backed by local images", () => {
  const names = new Set();
  assert.ok(defaultProducts.length > 0);
  assert.ok(!defaultProducts.some((product) => product.name === "Nude Veil Lip"));

  for (const product of defaultProducts) {
    assert.ok(product.name.length >= 2 && product.name.length <= 100);
    assert.ok(product.description.length >= 5 && product.description.length <= 1000);
    assert.ok(categories.has(product.category), `${product.name} has an invalid category`);
    assert.ok(Number.isFinite(product.price) && product.price > 0);
    assert.ok(product.image.startsWith("/images/"));
    assert.ok(existsSync(join(imageDirectory, product.image.slice("/images/".length))), `${product.name} image is missing`);
    assert.ok(!names.has(product.name), `${product.name} is duplicated`);
    names.add(product.name);
  }
});
