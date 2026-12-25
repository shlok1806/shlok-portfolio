/**
 * Cuts Shlok's two photos into pixels for the desktop's wallpaper: the street
 * at sunset for light, the dome at night for dark.
 *
 *   node scripts/wallpaper.mjs                      both into public/desktop
 *   node scripts/wallpaper.mjs --compare <folder>   with and without a dither, 1280 by 800, to choose from
 *
 * The photos lie in .photo/, which is not in the repo. The desktop shows a
 * picture at a whole multiple of its size and crops the rest. Each photo is cut
 * twice, 640 and 720 pixels wide, so that some multiple fits nearly every
 * screen: 640 twice is 1280, 720 twice is 1440. Colors are picked from the
 * photo itself, and each pixel is the nearest one: no dither, which would lay a
 * checkered pattern over the sky.
 */
import sharp from "sharp";
import path from "node:path";

/** Enough that the glow round the sun shows no rings */
const COLORS = 128;

/** Bayer's 4 by 4 order, from -0.5 to 0.5 */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

/** The photo, cropped, small and a little stronger: a small picture loses contrast */
async function shrink({ photo, crop, w, h, contrast = 1, saturation = 1, lift = 0, sharpen = 0 }) {
  let img = sharp(`.photo/${photo}`).extract(crop).resize(w, h, { kernel: "lanczos3" });
  if (sharpen) img = img.sharpen({ sigma: sharpen });
  img = img.modulate({ saturation }).linear(contrast, lift);
  return img.removeAlpha().raw().toBuffer();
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

/** Each pixel gets one color of the palette. `dither` is how far the pattern may push it; 0 is none. */
function cut(px, w, colors, dither) {
  const out = Buffer.alloc(px.length);
  for (let i = 0; i < px.length / 3; i++) {
    const push = BAYER[(i % w % 4) + 4 * (Math.floor(i / w) % 4)] * dither;
    const c = colors[closest([px[3 * i] + push, px[3 * i + 1] + push, px[3 * i + 2] + push], colors)];
    out.set(c, 3 * i);
  }
  return out;
}

/*
 * The street. The crop starts right of the red light on the left, which stood
 * among the icons as a smudge, and leaves the sun between the icons and the
 * first window (--wall-at in app/globals.css).
 */
async function street(w, dither = 0) {
  const px = await shrink({
    photo: "sunset.jpg", crop: { left: 323, top: 1022, width: 1008, height: 630 }, w, h: w * 0.625,
    contrast: 1.07, saturation: 1.04, sharpen: 0.6,
  });
  return cut(px, w, palette(px, dither ? 48 : COLORS), dither);
}

/*
 * The dome is upright and a screen is wide. The photo is as tall as the picture
 * and stands at the left, where the first window leaves the dome and the whole
 * beam in sight. Its right edge goes over into the dark of the hall.
 */
const DARK = [3, 3, 3];
async function dome(w, dither = 0) {
  const h = w * 0.625;
  const wide = Math.round(w * 0.52);
  const photo = await shrink({
    photo: "night.jpg", crop: { left: 0, top: 0, width: 1449, height: 1741 }, w: wide, h,
    contrast: 1.18, saturation: 1.12, lift: -3, sharpen: 0.6,
  });
  const px = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let k = 0; k < 3; k++) {
        const kept = x < wide ? Math.min(1, (wide - x) / (w / 16)) : 0;
        px[3 * (y * w + x) + k] = DARK[k] + (kept && kept * (photo[3 * (y * wide + x) + k] - DARK[k]));
      }
  return cut(px, w, palette(px, dither ? 48 : COLORS), dither);
}

const image = (px, w) => sharp(px, { raw: { width: w, height: w * 0.625, channels: 3 } });

const compare = process.argv.indexOf("--compare");
if (compare > 0) {
  const cuts = {
    dither: await street(640, 14), clean: await street(640),
    "dither-dark": await dome(640, 9), "clean-dark": await dome(640),
  };
  for (const [name, px] of Object.entries(cuts))
    await image(px, 640).resize(1280, null, { kernel: "nearest" }).png().toFile(path.join(process.argv[compare + 1], `${name}.png`));
} else {
  for (const w of [640, 720]) {
    await image(await street(w), w).webp({ lossless: true, effort: 6 }).toFile(`public/desktop/street-${w}.webp`);
    await image(await dome(w), w).webp({ lossless: true, effort: 6 }).toFile(`public/desktop/dome-${w}.webp`);
  }
  // The share card is a picture, not a page: its pixels are enlarged here, twice
  const card = await image(await street(720), 720).extract({ left: 0, top: 100, width: 600, height: 315 }).png().toBuffer();
  await sharp(card).resize(1200, 630, { kernel: "nearest" }).png({ palette: true }).toFile("public/desktop/card.png");
}
