// Convert generated art into small WebP files for the app.
// usage: node scripts/optimize-art.mjs <places-src-dir> <hero-src-dir>
import sharp from "sharp";
import { readdirSync, mkdirSync } from "node:fs";
const [placesDir, heroDir] = process.argv.slice(2);
mkdirSync("public/art/places", { recursive: true });
let n = 0;
for (const f of readdirSync(placesDir).filter((f) => f.endsWith(".png"))) {
  await sharp(`${placesDir}/${f}`).resize(640, 480, { fit: "cover" }).webp({ quality: 72 }).toFile(`public/art/places/${f.replace(".png", ".webp")}`);
  n++;
}
const heroes = { "h1.png": "hero-platform", "h2.png": "hero-night-map", "h0.png": "hero-train" };
for (const [src, name] of Object.entries(heroes)) {
  await sharp(`${heroDir}/${src}`).resize(1200).webp({ quality: 76 }).toFile(`public/art/${name}.webp`);
}
// Social share card (1200x630) from the night map
await sharp(`${heroDir}/h2.png`).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 80 }).toFile("public/art/og.jpg");
console.log("places", n);
