"use client";

import { useEffect, useRef } from "react";
import { subscribeZoom, type Rect } from "@/lib/os/zoom";

/* Eight frames over 160ms: the X server drew these, it did not tween them */
const STEPS = 8;
const DURATION = 160;

/** One side of the outline: a light line with a dark one on each side of it, so it shows on any picture */
const LINE = 4;
const stripes = (to: string) =>
  `linear-gradient(to ${to}, hsl(var(--on-desktop-shadow)) 1px, hsl(var(--on-desktop)) 1px 3px, hsl(var(--on-desktop-shadow)) 3px)`;
const ACROSS = { width: 1, height: LINE, background: stripes("bottom") };
const DOWN = { width: LINE, height: 1, background: stripes("right") };

/**
 * The rectangle that steps between two geometries. Four sides, each one pixel
 * long and scaled to its length: a transform moves nothing else on the page,
 * and a side only gets longer, never thicker. Driven straight through the DOM:
 * eight style writes over 160ms is not worth a render.
 */
export function ZoomOutline() {
  const ref = useRef<HTMLDivElement>(null);
  const active = useRef<{ cancel: () => void } | null>(null);

  useEffect(
    () =>
      subscribeZoom((from, to, done) => {
        const el = ref.current;
        if (!el) {
          done();
          return () => {};
        }
        /*
         * A zoom that starts mid-zoom lands the previous one first, which is
         * also what releases the window that one was holding back - so a
         * window can never stay invisible behind an outline that was cut off.
         */
        active.current?.cancel();

        const paint = (t: number) => {
          const at = (a: number, b: number) => Math.round(a + (b - a) * t);
          const [x, y, w, h] = [at(from.x, to.x), at(from.y, to.y), at(from.w, to.w), at(from.h, to.h)];
          const sides = [
            `translate(${x}px, ${y}px) scaleX(${w})`,
            `translate(${x}px, ${y + h - LINE}px) scaleX(${w})`,
            `translate(${x}px, ${y}px) scaleY(${h})`,
            `translate(${x + w - LINE}px, ${y}px) scaleY(${h})`,
          ];
          sides.forEach((side, i) => ((el.children[i] as HTMLElement).style.transform = side));
        };

        let step = 0;
        let timer: ReturnType<typeof setTimeout>;
        let landed = false;
        const finish = () => {
          if (landed) return;
          landed = true;
          clearTimeout(timer);
          el.style.visibility = "hidden";
          active.current = null;
          done();
        };
        const tick = () => {
          step += 1;
          paint(step / STEPS);
          if (step < STEPS) timer = setTimeout(tick, DURATION / STEPS);
          else finish();
        };

        paint(0);
        el.style.visibility = "visible";
        timer = setTimeout(tick, DURATION / STEPS);
        active.current = { cancel: finish };
        return finish;
      }),
    [],
  );

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[79]"
      style={{ visibility: "hidden" }}
    >
      {[ACROSS, ACROSS, DOWN, DOWN].map((side, i) => (
        <span key={i} className="absolute left-0 top-0 origin-top-left" style={side} />
      ))}
    </div>
  );
}
