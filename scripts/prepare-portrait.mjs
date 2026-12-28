import sharp from "sharp";
import { writeFile } from "node:fs/promises";

// Crop the empty canvas around the cutout supplied for the hero.
const source = "public/portrait/portrait.jpg.png";
const crop = { left: 105, top: 625, width: 470, height: 974 };
const metadata = await sharp(source).metadata();
if (metadata.width !== 1200 || metadata.height !== 1599) {
  throw new Error("Adjust the crop for the new portrait dimensions before regenerating.");
}
const { width, height } = crop;
const rgb = await sharp(source).extract(crop).removeAlpha().raw().toBuffer();
const gray = await sharp(source).extract(crop).greyscale().sharpen({ sigma: 0.55, m1: 0.5, m2: 1.8 }).raw().toBuffer();
const softGray = await sharp(source).extract(crop).greyscale().blur(2.2).raw().toBuffer();
const detailedRgb = await sharp(source).extract(crop).removeAlpha()
  .sharpen({ sigma: 0.55, m1: 0.3, m2: 1.1 }).raw().toBuffer();
const clamp = (n) => Math.max(0, Math.min(1, n));
const smooth = (n) => { const t = clamp(n); return t * t * (3 - 2 * t); };
const photo = Buffer.alloc(width * height * 4);
const subject = new Uint8Array(width * height);
for (let i = 0; i < subject.length; i++) {
  const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
  // The supplied image has a black background. Feather its darkest edge pixels.
  const alpha = smooth((Math.max(r, g, b) - 3) / 20);
  subject[i] = Math.round(alpha * 255);
  photo[i * 4] = detailedRgb[i * 3]; photo[i * 4 + 1] = detailedRgb[i * 3 + 1]; photo[i * 4 + 2] = detailedRgb[i * 3 + 2];
  photo[i * 4 + 3] = subject[i];
}
await sharp(photo, { raw: { width, height, channels: 4 } })
  .webp({ quality: 94, alphaQuality: 100 }).toFile("public/portrait/hero-portrait.webp");

// Fine, low-contrast stippling. No points are placed on the black background.
let seed = 77419;
const random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const scale = 3, outWidth = width * scale, outHeight = height * scale;
const pixels = Buffer.alloc(outWidth * outHeight * 4);
const points = [];
const dynamicPoints = [];
const gap = 0.27;
// Feather the face region so extra detail blends into the hair and clothing.
const faceWeight = (x, y) => {
  const distance = Math.hypot((x - 178) / 74, (y - 151) / 87);
  return 1 - smooth((distance - 0.78) / 0.32);
};
const ellipseWeight = (x, y, cx, cy, rx, ry) => {
  const distance = Math.hypot((x - cx) / rx, (y - cy) / ry);
  return 1 - smooth((distance - 0.72) / 0.48);
};
const clothWeight = (x, y) => Math.max(
  ellipseWeight(x, y, 154, 360, 72, 155), // shoulder and outer sleeve
  ellipseWeight(x, y, 220, 408, 76, 190), // shirt and jacket folds
  ellipseWeight(x, y, 164, 552, 66, 130), // cuff and bent sleeve
  ellipseWeight(x, y, 222, 782, 78, 182), // trouser folds and seams
  ellipseWeight(x, y, 313, 247, 54, 128), // raised sleeve
);
for (let pass = 0; pass < 3; pass++) {
 const bounds = pass === 1 ? { left: 95, top: 55, right: 265, bottom: 250 } :
   pass === 2 ? { left: 72, top: 195, right: 380, bottom: 974 } :
   { left: 0, top: 0, right: width, bottom: height };
 for (let y = pass ? bounds.top : gap / 2; y < (pass ? bounds.bottom : height); y += gap) {
  for (let x = pass ? bounds.left : gap / 2; x < (pass ? bounds.right : width); x += gap) {
    const px = Math.min(width - 0.001, Math.max(0, x + (random() - 0.5) * gap));
    const py = Math.min(height - 0.001, Math.max(0, y + (random() - 0.5) * gap));
    const i = Math.floor(py) * width + Math.floor(px);
    const coverage = subject[i] / 255;
    const face = faceWeight(px, py);
    const cloth = clothWeight(px, py);
    const region = pass === 1 ? face : pass === 2 ? cloth : 0;
    if (pass && random() > region * 0.9) continue;
    // Local contrast brings out glasses, eyes, nose and lips in the stippling.
    const faceGray = Math.max(0, Math.min(255, 110 + (gray[i] - 110) * 1.55 + (gray[i] - softGray[i]) * 1.8));
    const clothGray = Math.max(0, Math.min(255, 118 + (gray[i] - 118) * 1.34 + (gray[i] - softGray[i]) * 2.2));
    const bodyWeight = cloth * (1 - face);
    const detailGray = gray[i] * (1 - face - bodyWeight) + faceGray * face + clothGray * bodyWeight;
    const lum = detailGray / 255;
    // Concentrate fine stippling along facial features and fabric creases.
    const ix = Math.floor(px), iy = Math.floor(py);
    const edge = (Math.abs(gray[i] - gray[iy * width + Math.max(0, ix - 1)]) +
      Math.abs(gray[i] - gray[Math.max(0, iy - 1) * width + ix])) / 510;
    if (coverage === 0 || random() > coverage * Math.min(1, 0.22 + 0.72 * lum + edge * (0.7 + bodyWeight * 1.2))) continue;
    const tone = Math.round(14 + (0.84 + bodyWeight * 0.06) * detailGray);
    const cx = px * scale, cy = py * scale;
    const diameter = (0.22 + random() * 0.12 + lum * 0.10) * (1 - face * 0.13 - bodyWeight * 0.12);
    points.push([px, py, tone, diameter]);
    // Keep the complete high-density stipple in the static artwork, and a
    // detail-weighted subset for the interactive simulation.
    const hash = (Math.imul(Math.floor(px * 1024) + 1, 374761393) ^
      Math.imul(Math.floor(py * 1024) + 1, 668265263)) >>> 0;
    const dynamicChance = 0.018 + face * 0.34 + bodyWeight * 0.085;
    if (hash / 4294967296 < dynamicChance) dynamicPoints.push([px, py, tone, diameter]);
    const radius = diameter * scale / 2;
    for (let yy = Math.max(0, Math.floor(cy - radius - 1)); yy < Math.min(outHeight, Math.ceil(cy + radius + 1)); yy++) {
      for (let xx = Math.max(0, Math.floor(cx - radius - 1)); xx < Math.min(outWidth, Math.ceil(cx + radius + 1)); xx++) {
        const a = clamp(radius + 0.5 - Math.hypot(xx + 0.5 - cx, yy + 0.5 - cy)) * coverage;
        if (!a) continue;
        const k = (yy * outWidth + xx) * 4;
        const previous = pixels[k + 3] / 255;
        const combined = a + previous * (1 - a);
        const value = Math.round((tone * a + pixels[k] * previous * (1 - a)) / combined);
        pixels[k] = value; pixels[k + 1] = value; pixels[k + 2] = value;
        pixels[k + 3] = Math.round(combined * 255);
      }
    }
  }
 }
}
await sharp(pixels, { raw: { width: outWidth, height: outHeight, channels: 4 } })
  .resize(width * 2, height * 2)
  .webp({ quality: 90, alphaQuality: 92 }).toFile("public/portrait/hero-grain.webp");

// The live renderer uses a detail-weighted subset; the static fallback keeps
// every point for the crispest facial and fabric detail.
const binary = Buffer.alloc(8 + dynamicPoints.length * 6);
binary.writeUInt16LE(width, 0);
binary.writeUInt16LE(height, 2);
binary.writeUInt32LE(dynamicPoints.length, 4);
for (let i = 0; i < dynamicPoints.length; i++) {
  const [x, y, tone, diameter] = dynamicPoints[i];
  const offset = 8 + i * 6;
  binary.writeUInt16LE(Math.round(x / width * 65535), offset);
  binary.writeUInt16LE(Math.round(y / height * 65535), offset + 2);
  binary[offset + 4] = tone;
  binary[offset + 5] = Math.round(diameter * 100);
}
await writeFile("public/portrait/hero-grains.bin", binary);
