import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

// Store the original WebPs verbatim after a four-length little-endian header.
const root = "public/assets/cards";
mkdirSync("public/cover-packs", { recursive: true });
for (const entry of readdirSync(root, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const images = ["base", "relief", "foil", "height"].map(name =>
    readFileSync(`${root}/${entry.name}/${name}.webp`));
  const header = Buffer.alloc(16);
  images.forEach((image, i) => header.writeUInt32LE(image.length, i * 4));
  writeFileSync(`public/cover-packs/${entry.name}.bin`, Buffer.concat([header, ...images]));
}
