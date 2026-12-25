import { describe, expect, it } from "vitest";
import { layoutIcons, type Box, type IconPos, type Placed } from "@/lib/os/iconLayout";

const W = 136;
const H = 100;
const ids = ["xterm", "resume", "resume-pdf", "projects", "experience", "sysinfo", "contact", "games"];

/** one column of default spots, as on a wide screen */
const fallback = Object.fromEntries(ids.map((id, i) => [id, { x: 12, y: 12 + i * 106 }]));
const sizes = ids.map((id) => ({ id, w: W, h: H }));

function faults(spots: Record<string, Placed>, area: Box): string[] {
  const all = Object.entries(spots);
  const out: string[] = [];
  all.forEach(([id, a], i) => {
    if (a.x < area.left || a.y < area.top || a.x + a.w > area.right || a.y + a.h > area.bottom) out.push(`${id} outside`);
    for (const [other, b] of all.slice(i + 1))
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) out.push(`${id} over ${other}`);
  });
  return out;
}

/** the same numbers on every run */
function random(seed: number) {
  return (min: number, max: number) => {
    seed = (seed * 48271) % 2147483647;
    return min + (seed % (max - min + 1));
  };
}

describe("desktop icon layout", () => {
  it("never overlaps and never leaves the desktop, for any saved positions and window size", () => {
    const next = random(20261225);
    for (let run = 0; run < 3000; run++) {
      // From the narrowest phone in either direction to a very large screen
      const [w, h] = run % 2 ? [next(320, 3000), next(500, 1800)] : [next(600, 3000), next(300, 700)];
      const area = { left: 0, top: 0, right: w, bottom: h - 60 };
      const saved: Record<string, IconPos> = {};
      // clustered on some runs, so collisions happen, and off the screen on others
      const reach = run % 3 ? 400 : 4000;
      for (const id of [...ids].sort(() => next(0, 2) - 1))
        if (next(0, 3)) saved[id] = { x: next(-200, reach), y: next(-200, reach) };
      const spots = layoutIcons(sizes, saved, fallback, area);
      const label = `run ${run}, ${w}x${h}, ${JSON.stringify(saved)}`;
      expect(faults(spots, area), label).toEqual([]);
      const room = Math.floor(w / W) * Math.floor((h - 60) / H);
      expect(Object.keys(spots).length, label).toBe(Math.min(ids.length, room));
    }
  });

  it("leaves a visitor's own arrangement exactly where it was", () => {
    const area = { left: 0, top: 0, right: 1724, bottom: 941 };
    const saved = { projects: { x: 640, y: 400 }, games: { x: 776, y: 400 }, xterm: { x: 1500, y: 24 } };
    const spots = layoutIcons(sizes, saved, fallback, area);
    for (const [id, pos] of Object.entries(saved)) expect(spots[id]).toMatchObject(pos);
  });
});
