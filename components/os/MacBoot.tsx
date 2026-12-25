"use client";

import { Component, useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode, type RefObject } from "react";
import type { MacSceneProps } from "./boot/MacScene";
import type { FromWorker, ToWorker } from "./boot/scene.worker";
import { PROFILE } from "@/lib/content";
import { prefersReducedMotion } from "@/hooks/useReducedMotion";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";

/*
 * three.js and the scene are only ever needed for these few seconds, so they
 * load on their own - in the boot worker, or here where it cannot run - and
 * the desktop's own bundle does not carry them. Not next/dynamic: it
 * suspends, and React delays revealing a resolved Suspense boundary.
 */
const loadScene = () => import("./boot/MacScene").then((m) => m.loadMacScene());

/** How long a slow connection or machine may keep a visitor looking at black before the desktop just appears */
const LOAD_LIMIT = 4000;
/** The longest the overlay stays up, however far the performance has got */
const PLAY_LIMIT = 5000;
/** The last frame is the desktop at 1:1; the overlay fades off it */
const FADE = 180;
/** The xterm maps in over 100ms; photograph it once it has, or without it after WINDOW_WAIT */
const MAPPED = 150;
const WINDOW_WAIT = 2500;

export type BootEnd = "played" | "skipped" | "failed";

interface Props {
  /** the running desktop underneath, to photograph for the screen */
  desktop: RefObject<HTMLElement>;
  onDone: (how: BootEnd) => void;
}

function webgl(): boolean {
  const c = document.createElement("canvas");
  return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
}

/** The stage on the main thread throws into React when it cannot draw; without this the whole page would go */
class StageGuard extends Component<{ onFail: (e: unknown) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    this.props.onFail(e);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * `?boot-at=2.4` holds the performance at that second, for looking at one
 * frame of it; see .claude/skills/verify.
 */
function frozenAt(): number | null {
  const v = new URLSearchParams(window.location.search).get("boot-at");
  return v === null || Number.isNaN(Number(v)) ? null : Number(v);
}

/** Whether the visitor chose Night; the head's script has put it on <html> before this runs */
const isNight = () => document.documentElement.classList.contains("night");

/** Whether the stage can be drawn in a worker: a canvas that can hand itself over, and a worker to take it */
function offMainThread(): boolean {
  return typeof Worker !== "undefined" && "transferControlToOffscreen" in HTMLCanvasElement.prototype;
}

/**
 * The desktop as a picture, for the Macintosh's screen. Rasterising it holds
 * the main thread for half a second, which is why only the worker's stage
 * gets one. It waits for the first window to finish mapping in: until then
 * the window is only an outline, and its frame and contents are not drawn.
 */
async function photograph(el: HTMLElement): Promise<ImageBitmap> {
  const since = performance.now();
  // A window mounts at once but stays hidden while its zoom outline draws
  const mapped = () =>
    Array.from(el.querySelectorAll<HTMLElement>("[data-window]")).some(
      (w) => getComputedStyle(w).visibility !== "hidden",
    );
  while (!mapped() && performance.now() - since < WINDOW_WAIT) await new Promise((r) => setTimeout(r, 50));
  await document.fonts.ready;
  await new Promise((r) => setTimeout(r, MAPPED));
  const { domToCanvas } = await import("modern-screenshot");
  const shot = await domToCanvas(el, {
    scale: Math.min(window.devicePixelRatio || 1, 2),
    width: el.clientWidth,
    height: el.clientHeight,
    /*
     * The copy is drawn fresh, so any CSS animation on it starts over - and a
     * window's map-in starts at opacity 0. Everything in the photo is shown as
     * it has already finished arriving.
     */
    onCloneEachNode: (node) => {
      if (node instanceof HTMLElement || node instanceof SVGElement) node.style.animation = "none";
    },
  });
  return createImageBitmap(shot);
}

/**
 * The boot, as an overlay over a desktop that is already running: a Macintosh
 * on a dark stage gets plugged in and powers up showing that desktop, then the
 * camera goes in through the glass and the overlay steps away to the real
 * thing.
 *
 * The stage is drawn in a worker so the photo of the desktop, taken once the
 * stage is up and drawing smoothly, cannot stall it; where a worker cannot draw, it plays on the
 * main thread with a boot glyph on the screen instead of the photo.
 *
 * Any key, click or tap skips it, and it never plays where it cannot or should
 * not: reduced motion, a hidden tab (background timers would stretch it to
 * minutes), no WebGL, or a connection or machine too slow to have the scene
 * in time. It fades out early on a machine that draws it too slowly to watch,
 * and after PLAY_LIMIT whatever it is doing. The console says which.
 */
export function MacBoot({ desktop, onDone }: Props) {
  const [Scene, setScene] = useState<ComponentType<MacSceneProps> | null>(null);
  const [ready, setReady] = useState(false);
  /* the worker's canvas; unmounted once the stage falls back to the main thread */
  const [offMain, setOffMain] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [freeze, setFreeze] = useState<number | null>(null);
  const [fading, setFading] = useState(false);
  const done = useRef(false);
  const leaving = useRef(false);
  /* stops the worker's drawing, which in software starves the page the fade runs on */
  const halt = useRef(() => {});
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const readyRef = useRef(false);
  readyRef.current = ready;
  const touch = useCoarsePointer();

  const finish = useCallback((how: BootEnd) => {
    if (done.current) return;
    done.current = true;
    onDoneRef.current(how);
  }, []);

  /** Fades the overlay off the desktop; whoever asks first says how the boot ended */
  const leave = useCallback(
    (how: BootEnd, why?: string) => {
      if (done.current || leaving.current) return;
      leaving.current = true;
      if (why) console.warn(why);
      if (how === "failed") halt.current();
      setFading(true);
      setTimeout(() => finish(how), FADE);
    },
    [finish],
  );
  const arrive = useCallback(() => leave("played"), [leave]);
  const onPace = useCallback(
    (smooth: boolean) => {
      if (!smooth) leave("failed", "Intro cut: this machine draws the 3D scene too slowly.");
    },
    [leave],
  );

  useEffect(() => {
    const hidden = document.visibilityState === "hidden";
    if (prefersReducedMotion() || hidden) {
      console.info(`Intro skipped: ${hidden ? "the tab is hidden" : "reduced motion"}.`);
      return finish("skipped");
    }
    if (!webgl()) {
      console.warn("Intro skipped: no WebGL.");
      return finish("failed");
    }

    let live = true;
    const frozen = frozenAt();
    setFreeze(frozen);
    const onMain = () => {
      if (!live) return;
      setOffMain(false);
      loadScene().then(
        (S) => live && setScene(() => S),
        // The load limit ends the boot
        (e) => console.warn("The boot scene did not load.", e),
      );
    };

    let worker: Worker | null = null;
    halt.current = () => worker?.terminate();
    const canvas = canvasRef.current;
    if (canvas && offMainThread()) {
      try {
        const offscreen = canvas.transferControlToOffscreen();
        worker = new Worker(new URL("./boot/scene.worker.tsx", import.meta.url));
        const w = worker;
        const send = (m: ToWorker, transfer: Transferable[] = []) => w.postMessage(m, transfer);
        w.onmessage = ({ data }: MessageEvent<FromWorker>) => {
          if (data.type === "ready") setReady(true);
          else if (data.type === "paced") {
            onPace(data.smooth);
            if (!data.smooth) return;
            // The stage is up and drawing on its own thread; the photo can take its half second now
            const el = desktop.current;
            if (el)
              photograph(el).then(
                (bitmap) => live && send({ type: "desktop", bitmap }, [bitmap]),
                // The screen keeps its boot glyph
                (e) => console.warn("The desktop could not be photographed for the boot.", e),
              );
          } else if (data.type === "arrive") arrive();
          else {
            console.warn("The boot scene could not be drawn in a worker.", data.message);
            w.terminate();
            worker = null;
            onMain();
          }
        };
        w.onerror = (e) => {
          // A skip stops the worker while it is still loading; that is not a failure
          if (!live) return;
          console.warn("The boot worker stopped.", e?.message);
          w.terminate();
          worker = null;
          onMain();
        };
        send(
          {
            type: "init",
            canvas: offscreen,
            width: window.innerWidth,
            height: window.innerHeight,
            pixelRatio: window.devicePixelRatio || 1,
            freeze: frozen,
            night: isNight(),
          },
          [offscreen],
        );
      } catch (e) {
        console.warn("The boot worker could not start.", e);
        worker = null;
        onMain();
      }
    } else onMain();
    const onResize = () =>
      worker?.postMessage({ type: "resize", width: window.innerWidth, height: window.innerHeight } satisfies ToWorker);
    window.addEventListener("resize", onResize);
    const skip = () => finish("skipped");
    const onVis = () => document.visibilityState === "hidden" && skip();
    const slow = setTimeout(() => {
      if (readyRef.current || frozen !== null) return;
      console.warn(`Intro skipped: the 3D scene was not ready in ${LOAD_LIMIT} ms.`);
      finish("failed");
    }, LOAD_LIMIT);
    const long = setTimeout(() => {
      if (frozen === null) leave("failed", `Intro cut: still playing after ${PLAY_LIMIT} ms.`);
    }, PLAY_LIMIT);
    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      live = false;
      worker?.terminate();
      window.removeEventListener("resize", onResize);
      clearTimeout(slow);
      clearTimeout(long);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [finish, leave, arrive, onPace, desktop]);

  const onReady = useCallback(() => setReady(true), []);
  const stageFailed = useCallback(
    (e: unknown) => {
      console.warn("Intro skipped: the 3D scene could not be drawn.", e);
      finish("failed");
    },
    [finish],
  );

  return (
    <div
      className="fixed inset-0 z-[300] bg-[hsl(var(--ink))]"
      style={fading ? { animation: `crt-line ${FADE}ms steps(3) both` } : undefined}
    >
      <div aria-hidden>
        {offMain && (
          <canvas
            ref={canvasRef}
            className="absolute inset-0 h-full w-full"
          />
        )}
        {Scene && (
          <StageGuard onFail={stageFailed}>
            <Scene freeze={freeze} night={isNight()} onReady={onReady} onPace={onPace} onArrive={arrive} />
          </StageGuard>
        )}
      </div>

      {/* The colors of the drawn things, light on the dark room, whichever theme comes up afterwards. */}
      {!fading && (
        <div className="pointer-events-none absolute inset-x-5 bottom-[calc(var(--safe-bottom)+16px)] flex flex-col-reverse items-center gap-1 text-note text-[var(--icon-chrome)] sm:flex-row sm:justify-between">
          {/* each on a plate of the room's dark, so it reads over the case as over the sweep */}
          <p className="bg-[hsl(var(--ink)/0.72)] px-2 text-center">
            <a
              className="pointer-events-auto underline decoration-dotted underline-offset-2"
              href="https://poly.pizza/m/goeJLARWbs"
              target="_blank"
              rel="noreferrer"
              onPointerDown={(e) => e.stopPropagation()}
            >
              Macintosh Classic
            </a>{" "}
            by Charlie, <span className="whitespace-nowrap">CC-BY 3.0, modified</span>
          </p>
          <p className="bg-[hsl(var(--ink)/0.72)] px-2 text-ui">{touch ? "tap to skip" : "click or press any key to skip"}</p>
        </div>
      )}

      <p className="sr-only">
        {PROFILE.name} - {PROFILE.role}. Booting the portfolio desktop.
      </p>
    </div>
  );
}
