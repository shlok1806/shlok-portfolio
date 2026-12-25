/*
 * What the frame says about a score. A game where fewer is better counts
 * tries, so nothing there may read like points where more is better.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GameFrame } from "@/components/os/apps/GameFrame";
import type { GameDef } from "@/lib/games/types";

/** A cabinet that is finished, with `score`, on its first frame */
const finished = (id: string, score: number, lowest?: boolean): GameDef => ({
  id,
  title: id,
  blurb: "",
  controls: "",
  w: 10,
  h: 10,
  winW: 100,
  winH: 100,
  pad: "none",
  lowest,
  create: () => ({ score, over: true, hud: "", update: () => {}, draw: () => {} }),
});

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function play(def: GameDef) {
  const view = render(<GameFrame def={def} />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  await screen.findByRole("button", { name: "Play again" });
  return view.container.textContent!;
}

describe("a game where fewer is better", () => {
  it("says TRIES and BEST in the bar, and calls a first or lower count a new best", async () => {
    const text = await play(finished("few", 12, true));
    expect(text).toContain("Done in 12 tries - a new best.");
    expect(text).toContain("TRIES 12");
    expect(text).toContain("BEST 12");
    expect(text).not.toMatch(/SCORE|scored|record/);
  });

  it("names the best when this count is higher", async () => {
    localStorage.setItem("os-hiscore-few", "9");
    const text = await play(finished("few", 12, true));
    expect(text).toContain("Done in 12 tries. Best is 9.");
    expect(text).toContain("BEST 9");
  });
});

describe("any other game", () => {
  it("keeps SCORE, HI and its record line", async () => {
    const text = await play(finished("many", 12));
    expect(text).toContain("SCORE 00012");
    expect(text).toContain("HI 00012");
    expect(text).toContain("You scored 12 - a new record.");
  });
});
