/**
 * Cuts Shlok's two photos into pixels for the desktop's wallpaper: the street
 * at sunset for Manhattan, the dome at night for Night.
 *
 *   node scripts/wallpaper.mjs
 *
 * The photos lie in .photo/, which is not in the repo. The desktop shows a
 * picture at a whole multiple of its size, 2 CSS pixels for one of its pixels
 * on most screens, and crops the rest: app/globals.css picks the smallest cut
 * that fills the screen. Each photo has a wide cut, across its whole width, and
 * a tall one for a screen held upright. Colors are picked from the photo
 * itself, and each pixel is the nearest one: no dither, which would lay a
 * checkered pattern over the sky.
 */
import sharp from "sharp";

/** Enough that the glow round the sun shows no rings */
const COLORS = 128;

/** The widths in pictures' own pixels; the media queries in app/globals.css name the same */
const WIDE = [640, 720, 768, 864, 960, 1280];


/*
 * The crops, in the photo's own pixels. The dome's start low enough to leave
 * out the lit sign of a company on a building at the top right; the tall one is
 * the photo's whole width, so a narrow window has sky beside the dome.
 */
const PHOTOS = {
  street: {
    file: "sunset.jpg",
    wide: { left: 0, top: 708, width: 1512, height: 945 },
    tall: { left: 325, top: 0, width: 821, height: 1653 },
    tallWidths: [216, 270, 360, 432, 540],
    contrast: 1.07, saturation: 1.04, lift: 0,
  },
  dome: {
    file: "night.jpg",
    wide: { left: 0, top: 790, width: 1449, height: 906 },
    tall: { left: 0, top: 500, width: 1449, height: 1921 },
    // one more for the narrowest phones, where the dome would else fill the width
    tallWidths: [180, 216, 270, 360, 432, 540],
    contrast: 1.18, saturation: 1.12, lift: -3,
  },
};

/** The photo, cropped, small and a little stronger: a small picture loses contrast */
function shrink({ file, contrast, saturation, lift }, crop, w, h) {
  return sharp(`.photo/${file}`)
    .extract(crop)
    .resize(w, h, { kernel: "lanczos3" })
    .sharpen({ sigma: 0.6 })
    .modulate({ saturation })
    .linear(contrast, lift)
    .removeAlpha()
    .raw()
    .toBuffer();
}

/** The palette by k-means, with rare bright colors counted for more, so a lamp keeps its own */
function palette(px, count) {
  const seen = new Map();
  for (let i = 0; i < px.length; i += 3) {
    const key = ((px[i] >> 2) << 12) | ((px[i + 1] >> 2) << 6) | (px[i + 2] >> 2);
    const c = seen.get(key) ?? [0, 0, 0, 0];
    c[0] += px[i]; c[1] += px[i + 1]; c[2] += px[i + 2]; c[3] += 1;
    seen.set(key, c);
  }
  const points = [...seen.values()].map(([r, g, b, n]) => [r / n, g / n, b / n, Math.sqrt(n)]);
  // Far from all chosen so far, and common: the start is the same on each run
  const centers = [points.reduce((a, b) => (b[3] > a[3] ? b : a)).slice(0, 3)];
  const near = points.map(() => Infinity);
  while (centers.length < count) {
    const last = centers.at(-1);
    let best = 0;
    points.forEach((p, i) => {
      near[i] = Math.min(near[i], dist(p, last));
      if (near[i] * p[3] > near[best] * points[best][3]) best = i;
    });
    centers.push(points[best].slice(0, 3));
  }
  for (let round = 0; round < 24; round++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const p of points) {
      const s = sums[closest(p, centers)];
      for (let k = 0; k < 3; k++) s[k] += p[k] * p[3];
      s[3] += p[3];
    }
    sums.forEach((s, i) => { if (s[3]) centers[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  return centers.map((c) => c.map(Math.round));
}

const dist = (a, b) => 2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2;
function closest(p, colors) {
  let best = 0, least = Infinity;
  for (let i = 0; i < colors.length; i++) {
    const d = dist(p, colors[i]);
    if (d < least) { least = d; best = i; }
  }
  return best;
}

/** The crop at `w` pixels wide, each pixel one color of the palette. sharp writes no metadata unless asked to. */
async function cut(photo, crop, w) {
  const h = Math.round((w * crop.height) / crop.width);
  const px = await shrink(photo, crop, w, h);
  const colors = palette(px, COLORS);
  const out = Buffer.alloc(px.length);
  for (let i = 0; i < px.length; i += 3) out.set(colors[closest([px[i], px[i + 1], px[i + 2]], colors)], i);
  return sharp(out, { raw: { width: w, height: h, channels: 3 } });
}

for (const [name, photo] of Object.entries(PHOTOS)) {
  for (const [shape, widths] of [["wide", WIDE], ["tall", photo.tallWidths]])
    for (const w of widths) {
      const file = `public/desktop/${name}-${shape === "tall" ? "tall-" : ""}${w}.webp`;
      const { width, height, size } = await (await cut(photo, photo[shape], w)).webp({ lossless: true, effort: 6 }).toFile(file);
      console.log(`${file} ${width}x${height} ${(size / 1024).toFixed(0)} KB`);
    }
}

// The share card is a picture, not a page: its pixels are enlarged here, twice
const card = await (await cut(PHOTOS.street, PHOTOS.street.wide, 640))
  .extract({ left: 20, top: 85, width: 600, height: 315 })
  .png()
  .toBuffer();
await sharp(card).resize(1200, 630, { kernel: "nearest" }).png({ palette: true }).toFile("public/desktop/card.png");
