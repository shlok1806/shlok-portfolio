/**
 * Desktop backdrops, drawn rather than shipped as images, but for Shlok's own
 * photos, which scripts/wallpaper.mjs cuts into pixels.
 *
 * A CSS background-image cannot read custom properties, so each pattern is
 * generated as an SVG data URI with the active theme's colours baked in. That
 * keeps the backdrop in step with the theme: under Console the same tile turns
 * green with it, no second set of assets to maintain.
 *
 * Everything here is deterministic. A seeded generator rather than Math.random
 * means the same theme always produces the same starfield, so the backdrop does
 * not reshuffle on every render.
 */

export interface WallpaperColors {
  /** root window base */
  bg: string;
  /** the theme's accent, used for highlights */
  ink: string;
  /** true when the desktop surface is light, so contrast flips */
  light: boolean;
}

export interface Wallpaper {
  id: string;
  name: string;
  /** generated patterns recolour with the theme */
  draw?: (c: WallpaperColors) => string;
  /** the default: a picture for light and one for dark, which app/globals.css picks, sizes and places */
  css?: boolean;
  /** painted live to a canvas by the desktop rather than as a background image */
  animated?: boolean;
  /** a 4px dither tiles; a drawn scene covers */
  size: string;
  repeat: string;
  /** upscale with nearest-neighbour so the pixels stay square */
  pixelated?: boolean;
}

/** Deterministic PRNG so a given wallpaper never reshuffles between renders. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const encode = (svg: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, " ").trim())}")`;

/** The X11 root window: a two-tone 50% dither, never a flat fill. */
function stipple({ bg, light }: WallpaperColors) {
  const ink = light ? "#000000" : "#ffffff";
  const alpha = light ? 0.22 : 0.06;
  return encode(`
    <svg xmlns="http://www.w3.org/2000/svg" width="4" height="4">
      <rect width="4" height="4" fill="${bg}"/>
      <rect width="2" height="2" fill="${ink}" fill-opacity="${alpha}"/>
      <rect x="2" y="2" width="2" height="2" fill="${ink}" fill-opacity="${alpha}"/>
    </svg>`);
}

/*
 * Root-window tiles, the kind `xsetroot -bitmap` painted. Adapted from
 * opensourceui.in components/background-pattern/* (MIT), see
 * THIRD_PARTY_NOTICES.md. The source hardcodes greys on white; here the ink
 * follows the stipple's rule, so the same tile reads on every tube.
 */
function tileInk({ light }: WallpaperColors) {
  return light ? { ink: "#000000", alpha: 0.2 } : { ink: "#ffffff", alpha: 0.09 };
}

const tile = (size: number, body: string, c: WallpaperColors) =>
  encode(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" shape-rendering="crispEdges">
      <rect width="${size}" height="${size}" fill="${c.bg}"/>
      ${body}
    </svg>`);

/** One dot every twelve pixels. */
function dots(c: WallpaperColors) {
  const { ink, alpha } = tileInk(c);
  return tile(12, `<rect x="5" y="5" width="2" height="2" fill="${ink}" fill-opacity="${alpha * 1.8}"/>`, c);
}

/** Graph paper: a one-pixel line every twenty. */
function graph(c: WallpaperColors) {
  const { ink, alpha } = tileInk(c);
  return tile(20, `<path d="M0 0.5H20M0.5 0V20" stroke="${ink}" stroke-opacity="${alpha}" stroke-width="1"/>`, c);
}

/** Ruled paper: a line every twenty-two pixels and nothing across. */
function ruled(c: WallpaperColors) {
  const { ink, alpha } = tileInk(c);
  return tile(22, `<path d="M0 21.5H22" stroke="${ink}" stroke-opacity="${alpha}" stroke-width="1"/>`, c);
}

/** Diagonal hatching. The corner strokes keep the tile seamless. */
function diagonal(c: WallpaperColors) {
  const { ink, alpha } = tileInk(c);
  return tile(
    12,
    `<path d="M-1 13L13 -1M-1 1L1 -1M11 13L13 11" stroke="${ink}" stroke-opacity="${alpha}" stroke-width="1"/>`,
    c,
  );
}

/** Both diagonals, which is what most X11 root windows actually wore. */
function crosshatch(c: WallpaperColors) {
  const { ink, alpha } = tileInk(c);
  return tile(
    12,
    `<path d="M-1 13L13 -1M-1 -1L13 13M-1 1L1 -1M11 13L13 11M11 -1L13 1M-1 11L1 13" stroke="${ink}" stroke-opacity="${alpha * 0.8}" stroke-width="1"/>`,
    c,
  );
}

/** Grain: two dot lattices at different pitches, so no repeat is visible. */
function grain(c: WallpaperColors) {
  const { ink, alpha } = tileInk(c);
  return encode(`
    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" shape-rendering="crispEdges">
      <rect width="15" height="15" fill="${c.bg}"/>
      <rect x="1" y="1" width="1" height="1" fill="${ink}" fill-opacity="${alpha * 1.6}"/>
      <rect x="4" y="9" width="1" height="1" fill="${ink}" fill-opacity="${alpha * 1.6}"/>
      <rect x="9" y="4" width="1" height="1" fill="${ink}" fill-opacity="${alpha}"/>
      <rect x="12" y="12" width="1" height="1" fill="${ink}" fill-opacity="${alpha * 1.6}"/>
      <rect x="7" y="13" width="1" height="1" fill="${ink}" fill-opacity="${alpha}"/>
      <rect x="13" y="7" width="1" height="1" fill="${ink}" fill-opacity="${alpha}"/>
    </svg>`);
}

/** Perspective grid running to a horizon. Every demo and screensaver had one. */
function horizon({ bg, ink, light }: WallpaperColors) {
  const W = 1600;
  const H = 900;
  const horizonY = 380;
  const vanishX = W / 2;
  const line = light ? "#00000055" : `${ink}66`;

  // verticals converge on the vanishing point
  const verticals = Array.from({ length: 33 }, (_, i) => {
    const x = (i - 16) * 260 + vanishX;
    return `<line x1="${vanishX}" y1="${horizonY}" x2="${x}" y2="${H}" stroke="${line}" stroke-width="1.5"/>`;
  }).join("");

  // horizontals bunch up towards the horizon
  const horizontals = Array.from({ length: 22 }, (_, i) => {
    const t = (i + 1) / 22;
    const y = horizonY + (H - horizonY) * t * t;
    return `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${line}" stroke-width="1.5"/>`;
  }).join("");

  return encode(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">
      <rect width="${W}" height="${H}" fill="${bg}"/>
      <circle cx="${vanishX}" cy="${horizonY}" r="150" fill="${ink}" fill-opacity="${light ? 0.1 : 0.16}"/>
      <line x1="0" y1="${horizonY}" x2="${W}" y2="${horizonY}" stroke="${ink}" stroke-opacity="0.55" stroke-width="2"/>
      ${horizontals}${verticals}
    </svg>`);
}

/** Topographic contours, the way a Silicon Graphics box shipped. */
function contour({ bg, ink, light }: WallpaperColors) {
  const W = 1200;
  const H = 800;
  const rnd = seeded(20260815);
  const peaks = Array.from({ length: 4 }, () => ({
    x: 120 + rnd() * (W - 240),
    y: 100 + rnd() * (H - 200),
  }));

  const rings = peaks
    .map((p, pi) =>
      Array.from({ length: 11 }, (_, i) => {
        const r = 26 + i * 34 + pi * 6;
        return `<ellipse cx="${p.x.toFixed(0)}" cy="${p.y.toFixed(0)}" rx="${r}" ry="${(r * 0.72).toFixed(0)}" fill="none" stroke="${ink}" stroke-opacity="${(0.4 - i * 0.03).toFixed(2)}" stroke-width="1.4"/>`;
      }).join(""),
    )
    .join("");

  return encode(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
      <rect width="${W}" height="${H}" fill="${bg}"/>
      ${rings}
      <rect width="${W}" height="${H}" fill="${light ? "#ffffff" : "#000000"}" fill-opacity="0.06"/>
    </svg>`);
}

/** Starfield, for when the machine is idle at 3am. */
function stars({ bg, ink, light }: WallpaperColors) {
  const W = 1200;
  const H = 800;
  const rnd = seeded(1993);
  const dots = Array.from({ length: 260 }, () => {
    const x = (rnd() * W).toFixed(0);
    const y = (rnd() * H).toFixed(0);
    const r = (rnd() * 1.5 + 0.4).toFixed(2);
    const o = (rnd() * 0.7 + 0.2).toFixed(2);
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${light ? "#000000" : "#ffffff"}" fill-opacity="${o}"/>`;
  }).join("");

  const bright = Array.from({ length: 7 }, () => {
    const x = (rnd() * W).toFixed(0);
    const y = (rnd() * H).toFixed(0);
    return `<circle cx="${x}" cy="${y}" r="2.4" fill="${ink}" fill-opacity="0.9"/>`;
  }).join("");

  return encode(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
      <rect width="${W}" height="${H}" fill="${bg}"/>
      ${dots}${bright}
    </svg>`);
}

export const WALLPAPERS: Wallpaper[] = [
  { id: "street", name: "Manhattan and night", css: true, size: "var(--wall-w) auto", repeat: "no-repeat", pixelated: true },
  { id: "stipple", name: "Stipple", draw: stipple, size: "4px 4px", repeat: "repeat" },
  { id: "dots", name: "Dot grid", draw: dots, size: "12px 12px", repeat: "repeat" },
  { id: "graph", name: "Graph paper", draw: graph, size: "20px 20px", repeat: "repeat" },
  { id: "ruled", name: "Ruled", draw: ruled, size: "22px 22px", repeat: "repeat" },
  { id: "diagonal", name: "Diagonal", draw: diagonal, size: "12px 12px", repeat: "repeat" },
  { id: "crosshatch", name: "Crosshatch", draw: crosshatch, size: "12px 12px", repeat: "repeat" },
  { id: "grain", name: "Grain", draw: grain, size: "15px 15px", repeat: "repeat" },
  { id: "horizon", name: "Horizon", draw: horizon, size: "cover", repeat: "no-repeat" },
  { id: "contour", name: "Contours", draw: contour, size: "cover", repeat: "no-repeat" },
  { id: "stars", name: "Starfield", draw: stars, size: "cover", repeat: "no-repeat" },
  { id: "plasma", name: "Plasma", animated: true, size: "cover", repeat: "no-repeat" },
];

export const DEFAULT_WALLPAPER = WALLPAPERS[0];

/*
 * What a theme shows before the visitor picks anything: the photos in the look
 * that is made from them, stars behind the green of the console, and under twm,
 * which never had a wallpaper at all, only the root window's dither.
 */
const DEFAULT_BY_PRESET: Record<string, string> = {
  photo: "street",
  night: "street",
  tango: "stars",
  twm: "stipple",
};

/** The wallpaper to show: the one that was picked, or the theme's own when none was or it is gone from the list */
export const shownWallpaper = (picked: string | null, presetId: string): Wallpaper =>
  WALLPAPERS.find((w) => w.id === picked) ?? wallpaperById(DEFAULT_BY_PRESET[presetId]);

export function wallpaperById(id: string | null | undefined): Wallpaper {
  return WALLPAPERS.find((w) => w.id === id) ?? DEFAULT_WALLPAPER;
}

/** Resolves a wallpaper plus the active theme into background CSS. */
export function wallpaperStyle(w: Wallpaper, c: WallpaperColors): React.CSSProperties {
  return {
    backgroundColor: w.css ? "hsl(var(--desktop))" : c.bg,
    backgroundImage: w.css ? "var(--wall)" : w.animated ? undefined : w.draw?.(c),
    backgroundSize: w.size,
    backgroundRepeat: w.repeat,
    backgroundPosition: w.css ? "var(--wall-at) var(--wall-y)" : "center",
    imageRendering: w.pixelated ? "pixelated" : undefined,
  };
}
