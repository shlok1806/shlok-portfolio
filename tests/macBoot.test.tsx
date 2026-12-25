import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SceneEvents, SceneView } from "@/components/os/boot/scene";

/*
 * The scene is WebGL and is verified in a browser; here it is a stage that
 * only gets ready when a test says so, and whose events a test can raise.
 */
const stage = vi.hoisted(() => ({ view: null as SceneView | null, events: null as SceneEvents | null, stopped: false }));
vi.mock("@/components/os/boot/scene", () => ({
  startScene: async (view: SceneView, events: SceneEvents) => {
    stage.view = view;
    stage.events = events;
    return { resize: () => {}, stop: () => (stage.stopped = true) };
  },
}));

import { MacBoot } from "@/components/os/MacBoot";

/** A stand-in for the boot worker: records what it is sent, and says what a test tells it to */
class FakeWorker {
  static last: FakeWorker | null = null;
  sent: { type: string; [k: string]: unknown }[] = [];
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: (() => void) | null = null;
  terminated = false;
  constructor() {
    FakeWorker.last = this;
  }
  postMessage(m: { type: string }) {
    this.sent.push(m);
  }
  terminate() {
    this.terminated = true;
  }
  say(data: object) {
    this.onmessage?.({ data } as MessageEvent);
  }
}

/** A browser that can draw the stage in a worker */
function workers() {
  vi.stubGlobal("Worker", FakeWorker);
  Object.defineProperty(HTMLCanvasElement.prototype, "transferControlToOffscreen", {
    value: () => ({}),
    configurable: true,
  });
}

function motion(reduced: boolean) {
  window.matchMedia = ((q: string) => ({
    matches: reduced && q.includes("reduced-motion"),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

function gl(available: boolean) {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    (() => (available ? {} : null)) as never,
  );
}

function boot() {
  const onDone = vi.fn();
  render(<MacBoot onDone={onDone} />);
  return onDone;
}

/** Lets the scene's module and model finish loading */
async function loaded() {
  await act(async () => {});
}

describe("MacBoot", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    motion(false);
    Object.assign(stage, { view: null, events: null, stopped: false });
    FakeWorker.last = null;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (HTMLCanvasElement.prototype as { transferControlToOffscreen?: unknown }).transferControlToOffscreen;
  });

  it("does not play for a visitor who asked for reduced motion", () => {
    gl(true);
    motion(true);
    expect(boot()).toHaveBeenCalledWith("skipped");
  });

  it("goes straight to the desktop where there is no WebGL", () => {
    gl(false);
    expect(boot()).toHaveBeenCalledWith("failed");
  });

  it("skips on the first key or tap, and only once", () => {
    gl(true);
    const onDone = boot();
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: "a" });
    fireEvent.pointerDown(window);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith("skipped");
  });

  it("gives up on a scene that has not arrived in four seconds", () => {
    gl(true);
    const onDone = boot();
    act(() => {
      vi.advanceTimersByTime(3900);
    });
    expect(onDone).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(onDone).toHaveBeenCalledWith("failed");
  });

  it("plays on the main thread where a worker cannot draw, and stops drawing once it has arrived", async () => {
    gl(true);
    const onDone = boot();
    await loaded();
    expect(stage.view).toMatchObject({ freeze: null });
    act(() => stage.events!.ready());
    expect(document.body.textContent).toMatch(/press any key to skip/);
    await act(() => vi.advanceTimersByTimeAsync(4500));
    // Playing, so the load limit no longer applies; the scene ends it on arrival
    expect(onDone).not.toHaveBeenCalled();
    act(() => stage.events!.arrive());
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(onDone).toHaveBeenCalledWith("played");
  });

  it("stops a main-thread stage when it is skipped", async () => {
    gl(true);
    const onDone = boot();
    await loaded();
    fireEvent.keyDown(window, { key: "a" });
    expect(stage.stopped).toBe(true);
    expect(onDone).toHaveBeenCalledWith("skipped");
  });

  it("hands the canvas and the theme's colors to a worker, and ends when it arrives", async () => {
    gl(true);
    workers();
    const onDone = boot();
    const w = FakeWorker.last!;
    expect(w.sent[0]).toMatchObject({ type: "init", freeze: null });
    expect(w.sent[0].colors).toHaveLength(4);
    expect(stage.view).toBeNull();
    act(() => w.say({ type: "ready" }));
    act(() => w.say({ type: "paced", smooth: true }));
    act(() => w.say({ type: "arrive" }));
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(onDone).toHaveBeenCalledWith("played");
  });

  it("fades out on a machine that draws it too slowly", async () => {
    gl(true);
    workers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const onDone = boot();
    const w = FakeWorker.last!;
    act(() => w.say({ type: "ready" }));
    act(() => w.say({ type: "paced", smooth: false }));
    // the drawing stops at once, not when the fade ends: it is what holds the page up
    expect(w.terminated).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(onDone).toHaveBeenCalledWith("failed");
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/too slowly/));
  });

  it("is gone by the clock even if the performance has not arrived", async () => {
    gl(true);
    workers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const onDone = boot();
    const w = FakeWorker.last!;
    act(() => w.say({ type: "ready" }));
    await act(() => vi.advanceTimersByTimeAsync(4900));
    expect(onDone).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(onDone).toHaveBeenCalledWith("failed");
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/after 5000 ms/));
  });

  it("holds a ?boot-at frame for as long as it is looked at", async () => {
    gl(true);
    workers();
    window.history.replaceState(null, "", "/?boot-at=1");
    const onDone = boot();
    await act(() => vi.advanceTimersByTimeAsync(20000));
    window.history.replaceState(null, "", "/");
    expect(onDone).not.toHaveBeenCalled();
  });

  it("falls back to the main thread, and says why, when the worker cannot draw", async () => {
    gl(true);
    workers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    boot();
    const w = FakeWorker.last!;
    act(() => w.say({ type: "error", message: "no webgl in workers" }));
    await loaded();
    expect(w.terminated).toBe(true);
    expect(stage.view).not.toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/worker/), "no webgl in workers");
  });

  it("tells a screen reader what is happening while the stage is drawn for sighted visitors", () => {
    gl(true);
    boot();
    expect(document.body.textContent).toMatch(/Booting the portfolio desktop/);
  });
});
