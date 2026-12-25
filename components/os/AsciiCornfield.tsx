"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cornfield } from "@/lib/ascii/cornfield";
import { GLYPHS } from "@/lib/ascii/glyphs";

const FRAME_MS = 160;
const SEED = 4;
/** the token each ink of the drawing is painted with (globals.css) */
const TOKENS: Record<string, string> = { s: "sun", g: "glow", d: "dirt", k: "stalk", l: "leaf", e: "ear", f: "far" };

/** A cornfield at sunset in characters, as wide as its box. It sways while it can be seen. */
export function AsciiCornfield({ className }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion();

  useEffect(() => {
    const el = canvas.current!;
    let time = 0;
    let onScreen = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    /* A dot of a glyph is one canvas pixel, scaled up by a whole number of device pixels */
    const draw = () => {
      const ratio = window.devicePixelRatio || 1;
      const dot = Math.max(1, Math.round(ratio));
      const cols = Math.floor((box.current!.clientWidth * ratio) / (5 * dot));
      if (cols < 1) return;
      const rows = Math.max(24, Math.min(30, Math.round(cols * 0.52)));
      if (el.width !== cols * 5 || el.height !== rows * 8) {
        el.width = cols * 5;
        el.height = rows * 8;
      }
      el.style.width = `${(el.width * dot) / ratio}px`;
      el.style.height = `${(el.height * dot) / ratio}px`;
      const g = el.getContext("2d")!;
      g.clearRect(0, 0, el.width, el.height);
      const theme = getComputedStyle(el);
      const { text, ink } = cornfield(cols, rows, time, SEED);
      for (const [key, name] of Object.entries(TOKENS)) {
        g.fillStyle = theme.getPropertyValue(`--corn-${name}`);
        // the near corn is drawn with a stroke two dots wide, so that it stands out from the field behind
        const stroke = "kle".includes(key) ? 2 : 1;
        ink.forEach((line, row) => {
          for (let col = 0; col < cols; col++) {
            if (line[col] !== key) continue;
            GLYPHS[text[row][col]].forEach((dots, y) => {
              for (let x = 0; x < 5; x++) if (dots[x] === "#") g.fillRect(col * 5 + x, row * 8 + y, stroke, stroke);
            });
          }
        });
      }
    };

    const run = () => {
      clearInterval(timer);
      if (onScreen && !document.hidden && !still) {
        timer = setInterval(() => {
          time += FRAME_MS / 1000;
          draw();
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
    sizes.observe(box.current!);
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
    <div className={`min-w-0 ${className ?? ""}`}>
      <div className="bevel-in bg-[hsl(var(--ink))] p-1">
        <div ref={box}>
          <canvas ref={canvas} role="img" aria-label="ASCII drawing of a cornfield at sunset" className="mx-auto block [image-rendering:pixelated]" />
        </div>
      </div>
    </div>
  );
}
