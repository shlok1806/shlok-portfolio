/*
 * The window of a board game, over every desktop it can open on: inside the
 * desktop, and holding its board at the largest whole device pixel scale.
 */
import { describe, expect, it } from "vitest";
import { boardSpot } from "@/lib/os/freeSpot";

describe("a window shaped to its board", () => {
  it("stays above the bar and shows the board as large as whole device pixels allow", () => {
    for (let vw = 720; vw <= 2600; vw += 94)
      for (let vh = 500; vh <= 1400; vh += 7)
        for (const dpr of [1, 1.25, 2, 3])
          for (const board of [
            { w: 176, h: 214, bezel: 4, keys: true },
            { w: 120, h: 180, bezel: 4, keys: false },
          ]) {
            const area = { x: 0, y: 0, w: vw, h: vh - 30 };
            const r = boardSpot(board, area, dpr, 1);
            expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= area.w && r.y + r.h <= area.h).toBe(true);
            // the frame fits the board at this scale in a canvas this size
            const chrome = board.keys ? 146 : 86;
            const [cw, ch] = [r.w - 14 - 8, r.h - chrome - 8];
            const scale = Math.floor(Math.min(cw / board.w, ch / board.h) * dpr) / dpr;
            // one device pixel more a unit would not fit between the margins
            const next = scale + 1 / dpr;
            expect(next * board.h > area.h - 24 - chrome - 8 || next * board.w > area.w - 24 - 14 - 8).toBe(true);
          }
  });
});
