"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType, type RefObject } from "react";
import type { MacSceneProps } from "./boot/MacScene";
import type { FromWorker, ToWorker } from "./boot/scene.worker";
import { PROFILE } from "@/lib/content";
import { prefersReducedMotion } from "@/hooks/useReducedMotion";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";

/*
 * three.js is only ever needed for these few seconds, so it
 * loads on its own - in the boot worker, or here where it cannot run - and
 * the desktop's own bundle does not carry them. Not next/dynamic: it
 * suspends, and React delays revealing a resolved Suspense boundary.
 */
const loadScene = () => import("./boot/MacScene").then((m) => m.loadMacScene());

/** How long a slow connection or machine may keep a visitor looking at the name before the desktop just appears */
const LOAD_LIMIT = 4000;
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
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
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

/** Whether the console is the night's; it does not change while it plays */
const isNight = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

/** Whether the stage can be drawn in a worker: a canvas that can hand itself over, and a worker to take it */
function offMainThread(): boolean {
  return typeof Worker !== "undefined" && "transferControlToOffscreen" in HTMLCanvasElement.prototype;
}

/**
 * The desktop as a picture, for the console's screen. Rasterising it holds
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
    scale: 1,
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
 * The boot, as an overlay over a desktop that is already running. The name and
 * what he does are on it from the first paint, in the HTML, before any script.
 * Under them a console gets plugged in on a dark stage and powers up showing that desktop, then the
 * camera goes in through the glass and the overlay steps away to the real
 * thing.
 *
 * It plays the moment the stage is drawn. The stage is drawn in a worker so
 * the photo of the desktop, taken once the stage is up, cannot stall it;
 * where a worker cannot draw, it plays on the main thread with a boot glyph
 * on the screen instead of the photo.
 *
 * Any key or tap skips it, and it never plays where it cannot or should not:
 * reduced motion, a hidden tab (background timers would stretch it to
 * minutes), no WebGL, or a connection or machine too slow to have the scene
 * in time.
 */
export function MacBoot({ desktop, onDone }: Props) {
  const [Scene, setScene] = useState<ComponentType<MacSceneProps> | null>(null);
  const [ready, setReady] = useState(false);
  /* the worker's canvas; unmounted once the stage falls back to the main thread */
  const [offMain, setOffMain] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [freeze, setFreeze] = useState<number | null>(null);
  const [entering, setEntering] = useState(false);
  const [fading, setFading] = useState(false);
  const done = useRef(false);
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

  const arrive = useCallback(() => {
    setFading(true);
    setTimeout(() => finish("played"), FADE);
  }, [finish]);
  const arriveRef = useRef(arrive);
  arriveRef.current = arrive;

  useEffect(() => {
    if (prefersReducedMotion() || document.visibilityState === "hidden") return finish("skipped");
    if (!webgl()) return finish("failed");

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
    const canvas = canvasRef.current;
    if (canvas && offMainThread()) {
      try {
        const offscreen = canvas.transferControlToOffscreen();
        worker = new Worker(new URL("./boot/scene.worker.tsx", import.meta.url));
        const w = worker;
        const send = (m: ToWorker, transfer: Transferable[] = []) => w.postMessage(m, transfer);
        w.onmessage = ({ data }: MessageEvent<FromWorker>) => {
          if (data.type === "ready") {
            setReady(true);
            // The stage is up and drawing on its own thread; the photo can take its half second now
            const el = desktop.current;
            if (el)
              photograph(el).then(
                (bitmap) => live && send({ type: "desktop", bitmap }, [bitmap]),
                // The screen keeps its boot glyph
                (e) => console.warn("The desktop could not be photographed for the boot.", e),
              );
          } else if (data.type === "enter") setEntering(true);
          else if (data.type === "arrive") arriveRef.current();
          else {
            console.warn("The boot scene could not be drawn in a worker.", data.message);
            w.terminate();
            worker = null;
            onMain();
          }
        };
        w.onerror = (e) => {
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
    const slow = setTimeout(() => !readyRef.current && finish("failed"), LOAD_LIMIT);
    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      live = false;
      worker?.terminate();
      window.removeEventListener("resize", onResize);
      clearTimeout(slow);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [finish, desktop]);

  const onReady = useCallback(() => setReady(true), []);
  const onEnter = useCallback(() => setEntering(true), []);

  return (
    <div
      className="fixed inset-0 z-[300] bg-[hsl(var(--ink))] [image-rendering:pixelated]"
      style={fading ? { animation: `crt-line ${FADE}ms ease-out both` } : undefined}
    >
      <div aria-hidden>
        {offMain && (
          <canvas
            ref={canvasRef}
            className="absolute inset-0 h-full w-full"
          />
        )}
        {Scene && <Scene freeze={freeze} night={isNight()} onReady={onReady} onEnter={onEnter} onArrive={arrive} />}
      </div>

      {/*
        The colors of the drawn things, light on the dark room before
        anything is on, whichever theme comes up afterwards.
      */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-5 top-[max(7%,calc(var(--safe-top)+24px))] text-center transition-opacity duration-200 ${
          entering ? "opacity-0" : ""
        }`}
      >
        <p className="text-name font-bold text-[var(--icon-amber)]">{PROFILE.name}</p>
        <p className="mx-auto mt-3 max-w-[30em] text-lead text-[var(--icon-shine)]">{PROFILE.lines[0]}</p>
      </div>
      {ready && !entering && !fading && (
        <p className="pointer-events-none absolute inset-x-5 bottom-[calc(var(--safe-bottom)+16px)] text-center text-ui text-[var(--icon-chrome)]">
          {touch ? "tap to skip" : "press any key to skip"}
        </p>
      )}

      <p className="sr-only">
        {PROFILE.name} - {PROFILE.role}. Booting the portfolio desktop.
      </p>
    </div>
  );
}
