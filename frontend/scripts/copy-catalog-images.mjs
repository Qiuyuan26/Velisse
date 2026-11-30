import { cp, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const frontendDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repositoryDirectory = resolve(frontendDirectory, "..");
const sourceDirectory = resolve(repositoryDirectory, "images");
const outputDirectory = resolve(frontendDirectory, "dist", "images");

await mkdir(dirname(outputDirectory), { recursive: true });
await cp(sourceDirectory, outputDirectory, { recursive: true, force: true });
