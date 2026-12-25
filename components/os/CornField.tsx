"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { backdrop, cornfield, SKY } from "@/lib/ascii/cornfield";
import { GLYPHS } from "@/lib/ascii/glyphs";

const FRAME_MS = 160;
const SEED = 4;
/** the token each dot of the sky is painted with; the page's own color is --card */
const SKIES: Record<number, string> = { [SKY.high]: "sky-high", [SKY.mid]: "sky-mid", [SKY.low]: "sky-low", [SKY.sun]: "sun", [SKY.soil]: "soil" };

/**
 * Corn along the whole foot of a page, `--field-h` high, under a dithered sunset.
 * It is scenery: it takes no click, wheel or selection. It sways while it shows.
 */
export function CornField() {
  const ref = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();

  useEffect(() => {
    const el = ref.current!;
    const [sky, corn] = Array.from(el.querySelectorAll("canvas"));
    let time = 0;
    let onScreen = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let cols = 0;
    let rows = 0;

    const sway = () => {
      const g = corn.getContext("2d")!;
      g.clearRect(0, 0, corn.width, corn.height);
      const theme = getComputedStyle(el);
      const { text, ink } = cornfield(cols, rows, time, SEED);
      /* Paint every glyph of one ink, each dot of it a box `w` by `h` dots, set off by `shift` */
      const paint = (key: string, token: string, w: number, h: number, shift = 0) => {
        g.fillStyle = theme.getPropertyValue(`--corn-${token}`);
        ink.forEach((line, row) => {
          for (let col = 0; col < cols; col++) {
            if (line[col] !== key) continue;
            GLYPHS[text[row][col]].forEach((dots, y) => {
              for (let x = 0; x < 5; x++) if (dots[x] === "#") g.fillRect(col * 5 + x + shift, row * 8 + y + shift, w, h);
            });
          }
        });
      };
      // back to front: furrows and far rows thin, stalks two dots wide, leaves broad,
      // and the gold of cob and tassel inside a dark rim, so that it stands out from the sky
      paint("d", "dirt", 1, 1);
      paint("f", "far", 1, 1);
      paint("k", "stalk", 2, 2);
      paint("l", "leaf", 2, 3);
      paint("e", "stalk", 4, 4, -1);
      paint("e", "ear", 2, 2);
    };

    /* A dot of a glyph is one canvas pixel, scaled up by a whole number of device pixels */
    const draw = () => {
      const ratio = window.devicePixelRatio || 1;
      const dot = Math.max(1, Math.round(ratio));
      rows = Math.ceil((el.clientHeight * ratio) / (8 * dot));
      cols = Math.ceil((el.clientWidth * ratio) / (5 * dot));
      for (const canvas of [sky, corn]) {
        canvas.width = cols * 5;
        canvas.height = rows * 8;
        canvas.style.width = `${(canvas.width * dot) / ratio}px`;
        canvas.style.height = `${(canvas.height * dot) / ratio}px`;
      }
      const g = sky.getContext("2d")!;
      const theme = getComputedStyle(el);
      // the page's own color too: a line that scrolls under the field is hidden, not dimmed
      const page = `hsl(${theme.getPropertyValue("--card")})`;
      const fill: Record<number, string> = { [SKY.clear]: page, [SKY.page]: page };
      for (const [dab, name] of Object.entries(SKIES)) fill[Number(dab)] = theme.getPropertyValue(`--corn-${name}`);
      // the sky's dots are two canvas pixels square
      const w = sky.width / 2;
      const h = sky.height / 2;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const dab = backdrop(x, y, w, h);
          g.fillStyle = fill[dab];
          g.fillRect(x * 2, y * 2, 2, 2);
        }
      }
      sway();
    };

    const run = () => {
      clearInterval(timer);
      if (onScreen && !document.hidden && !still) {
        timer = setInterval(() => {
          time += FRAME_MS / 1000;
          sway();
        }, FRAME_MS);
      }
    };
    // at once, not on the first observation: the window measures its text to open as tall as it
    draw();
    // a closed window is hidden, not unmounted: it stops intersecting
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      run();
    });
    seen.observe(el);
    const sizes = new ResizeObserver(draw);
    sizes.observe(el);
    // another theme is another class on <html>
    const themes = new MutationObserver(draw);
    themes.observe(document.documentElement, { attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", run);
    return () => {
      seen.disconnect();
      sizes.disconnect();
      themes.disconnect();
      document.removeEventListener("visibilitychange", run);
      clearInterval(timer);
    };
  }, [still]);

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute bottom-0 left-0 h-[var(--field-h)] w-[var(--cut-w,100%)] select-none overflow-hidden"
    >
      <canvas className="absolute bottom-0 left-0 max-w-none [image-rendering:pixelated]" />
      <canvas className="absolute bottom-0 left-0 max-w-none [image-rendering:pixelated]" />
    </div>
  );
}
