// Generates every icon, tile and splash image the Web manifest, PWABuilder and the Microsoft Store need,
// from the TaleemSquare brand logo (assets/logo-256.png, copied from k12-learning-tools apps/demos/public/brand).
// Run: npm run icons
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public", "icons");
mkdirSync(out, { recursive: true });
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };

const src = await sharp(join(root, "assets", "logo-256.png")).flatten({ background: WHITE }).toBuffer();
// The source is 256px: the emblem sits in rows 28-182 and the wordmark in rows 190-218.
const trim = (b) => sharp(b).trim({ background: WHITE, threshold: 12 }).toBuffer();
const emblem = await trim(await sharp(src).extract({ left: 0, top: 24, width: 256, height: 160 }).toBuffer());
const lockup = await trim(await sharp(src).extract({ left: 0, top: 24, width: 256, height: 200 }).toBuffer());
const meta = async (b) => sharp(b).metadata();

async function compose(w, h, art, fill) {
  const m = await meta(art);
  const scale = Math.min((w * fill) / m.width, (h * fill) / m.height);
  const rw = Math.max(1, Math.round(m.width * scale));
  const rh = Math.max(1, Math.round(m.height * scale));
  const resized = await sharp(art).resize(rw, rh, { kernel: "lanczos3" }).sharpen({ sigma: 0.6 }).toBuffer();
  return sharp({ create: { width: w, height: h, channels: 4, background: WHITE } })
    .composite([{ input: resized, left: Math.round((w - rw) / 2), top: Math.round((h - rh) / 2) }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

const files = [];
async function write(name, w, h, art, fill) {
  writeFileSync(join(out, name), await compose(w, h, art, fill));
  files.push({ name, w, h });
}

// Square "any" icons: app icon, small/medium/large tile, store logo, target sizes, scales.
const squares = [16, 20, 24, 30, 32, 36, 40, 44, 48, 50, 55, 60, 63, 64, 66, 71, 72, 75, 80, 88, 89, 96, 100, 107, 128, 142, 144, 150, 152, 167, 176, 180, 188, 192, 200, 225, 256, 284, 300, 310, 384, 388, 465, 512, 600, 620, 1024, 1240];
for (const s of squares) await write(`icon-${s}x${s}.png`, s, s, emblem, s <= 32 ? 0.92 : 0.78);

// Wide tiles and splash screens (logo with wordmark on white).
const wides = [[310, 150], [350, 150], [388, 188], [465, 225], [620, 300], [775, 375], [930, 450], [1240, 600], [2480, 1200]];
for (const [w, h] of wides) await write(`wide-${w}x${h}.png`, w, h, lockup, 0.72);

// Maskable (content inside the 80% safe zone) and the Apple touch icon.
for (const s of [192, 512]) {
  writeFileSync(join(out, `maskable-${s}x${s}.png`), await compose(s, s, emblem, 0.56));
  files.push({ name: `maskable-${s}x${s}.png`, w: s, h: s, maskable: true });
}
writeFileSync(join(out, "apple-touch-icon.png"), await compose(180, 180, emblem, 0.74));
writeFileSync(join(out, "favicon-32.png"), await compose(32, 32, emblem, 0.92));
// favicon.ico is a PNG-in-ICO container with 16, 32 and 48 pixel images.
const icoSizes = [16, 32, 48];
const pngs = await Promise.all(icoSizes.map((s) => compose(s, s, emblem, 0.92)));
const header = Buffer.alloc(6 + 16 * pngs.length);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(pngs.length, 4);
let offset = header.length;
pngs.forEach((p, i) => {
  const e = 6 + i * 16;
  header.writeUInt8(icoSizes[i], e); header.writeUInt8(icoSizes[i], e + 1);
  header.writeUInt16LE(1, e + 4); header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(p.length, e + 8); header.writeUInt32LE(offset, e + 12);
  offset += p.length;
});
writeFileSync(join(root, "public", "favicon.ico"), Buffer.concat([header, ...pngs]));
writeFileSync(join(out, "manifest-icons.json"), JSON.stringify(files, null, 1));
console.log(`wrote ${files.length + 3} images to public/icons`);
