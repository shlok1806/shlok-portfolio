import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Desktop } from "@/components/os/Desktop";

afterEach(cleanup);

describe("a returning visitor's desktop", () => {
  it("shows no icon on another when the positions were saved on the old, smaller icons", async () => {
    Object.assign(window, {
      innerWidth: 1724,
      innerHeight: 993,
      matchMedia: (media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {} }),
      // jsdom lays nothing out, so there is nothing to observe
      ResizeObserver: class { observe() {} disconnect() {} },
    });
    HTMLCanvasElement.prototype.getContext = () => null;
    // From a desktop whose icons were 104 by 82 with rows 86 apart: two were dragged
    localStorage.setItem("os-icons", JSON.stringify({ games: { x: 16, y: 328 }, experience: { x: 8, y: 536 } }));
    render(<Desktop />);
    await screen.findByRole("button", { name: "Open Games" });
    const at = Array.from(document.querySelectorAll<HTMLElement>("[data-icon-id]"), (li) => ({
      id: li.dataset.iconId!,
      x: parseFloat(li.style.left),
      y: parseFloat(li.style.top),
    }));
    expect(at).toHaveLength(8);
    // An icon is 136 by 100 on the screen
    const over = at.flatMap((a, i) =>
      at.slice(i + 1).filter((b) => Math.abs(a.x - b.x) < 136 && Math.abs(a.y - b.y) < 100).map((b) => `${a.id} on ${b.id}`),
    );
    expect(over).toEqual([]);
  });
});
