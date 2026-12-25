"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Scene, SceneView } from "./boot/scene";
import type { FromWorker, ToWorker } from "./boot/scene.worker";
import { cellGrid } from "@/lib/boot/cells";
import { PROFILE } from "@/lib/content";
import { prefersReducedMotion } from "@/hooks/useReducedMotion";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";

/*
 * three.js and the scene are only ever needed for these few seconds, so they
 * load on their own - in the boot worker, or here where it cannot run - and
 * the desktop's own bundle does not carry them. Not next/dynamic: it
 * suspends, and React delays revealing a resolved Suspense boundary.
 */
const loadScene = () => import("./boot/scene");

/** How long a slow connection or machine may keep a visitor looking at black before the desktop just appears */
const LOAD_LIMIT = 4000;
/** The longest the overlay stays up, however far the performance has got */
const PLAY_LIMIT = 5000;
/** The last frame is the bare stage; the overlay fades off the desktop */
const FADE = 180;

export type BootEnd = "played" | "skipped" | "failed";

interface Props {
  onDone: (how: BootEnd) => void;
}

function webgl(): boolean {
  const c = document.createElement("canvas");
  return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
}

/**
 * `?boot-at=2.4` holds the performance at that second, for looking at one
 * frame of it; see .claude/skills/verify.
 */
function frozenAt(): number | null {
  const v = new URLSearchParams(window.location.search).get("boot-at");
  return v === null || Number.isNaN(Number(v)) ? null : Number(v);
}

/** The theme's own colors: the room, the case, the cord and what is lit; the head's script has put the theme on <html> before this runs */
function colors(): string[] {
  const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return [`hsl(${token("--ink")})`, token("--icon-chrome"), token("--icon-steel"), token("--icon-sun")];
}

/** Whether the stage can be drawn in a worker: a canvas that can hand itself over, and a worker to take it */
function offMainThread(): boolean {
  return typeof Worker !== "undefined" && "transferControlToOffscreen" in HTMLCanvasElement.prototype;
}

/**
 * The boot, as an overlay over a desktop that is already running: a Macintosh
 * on a dark stage, drawn in characters, gets plugged in and powers up to a
 * prompt, then the camera goes in through the glass and the overlay steps away
 * to the real thing.
 *
 * The stage is drawn in a worker, so that the desktop starting up cannot stall
 * it; where a worker cannot draw, it plays on the main thread.
 *
 * Any key, click or tap skips it, and it never plays where it cannot or should
 * not: reduced motion, a hidden tab (background timers would stretch it to
 * minutes), no WebGL, or a connection or machine too slow to have the scene
 * in time. It fades out early on a machine that draws it too slowly to watch,
 * and after PLAY_LIMIT whatever it is doing. The console says which.
 */
export function MacBoot({ onDone }: Props) {
  /* the canvas is made here, not by React: once handed to a worker it cannot be drawn on again */
  const host = useRef<HTMLDivElement>(null);
  const [fading, setFading] = useState(false);
  const done = useRef(false);
  const leaving = useRef(false);
  /* stops the worker's drawing, which in software starves the page the fade runs on */
  const halt = useRef(() => {});
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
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
    let ready = false;
    const frozen = frozenAt();
    const view = () => ({ width: window.innerWidth, height: window.innerHeight, pixelRatio: window.devicePixelRatio || 1 });
    /* the canvas holds one pixel to a dot of a glyph: scaled up by a whole number of device pixels, unsmoothed */
    const fit = (canvas: HTMLCanvasElement) => {
      const { width, height, pixelRatio } = view();
      const grid = cellGrid(width, height, pixelRatio);
      canvas.style.width = `${(grid.cols * grid.cellWidth) / pixelRatio}px`;
      canvas.style.height = `${(grid.rows * grid.cellHeight) / pixelRatio}px`;
    };
    const newCanvas = () => {
      const canvas = document.createElement("canvas");
      canvas.className = "absolute left-0 top-0 max-w-none [image-rendering:pixelated]";
      fit(canvas);
      host.current!.replaceChildren(canvas);
      return canvas;
    };
    const onPace = (smooth: boolean) => {
      if (!smooth) leave("failed", "Intro cut: this machine draws the 3D scene too slowly.");
    };

    let worker: Worker | null = null;
    let scene: Scene | null = null;
    halt.current = () => {
      worker?.terminate();
      scene?.stop();
      worker = scene = null;
    };

    const onMain = () => {
      if (!live) return;
      const stage: SceneView = { canvas: newCanvas(), ...view(), freeze: frozen, colors: colors() };
      loadScene()
        .then(({ startScene }) =>
          startScene(stage, {
            ready: () => (ready = true),
            pace: onPace,
            arrive: () => leave("played"),
            fail: (e) => {
              console.warn("Intro skipped: the 3D scene could not be drawn.", e);
              finish("failed");
            },
          }),
        )
        .then((s) => {
          if (live && !done.current) scene = s;
          else s.stop();
        })
        // The load limit ends the boot
        .catch((e) => console.warn("The boot scene did not load.", e));
    };

    const fallBack = (why: string, e: unknown) => {
      console.warn(why, e);
      worker?.terminate();
      worker = null;
      onMain();
    };

    if (offMainThread()) {
      try {
        const offscreen = newCanvas().transferControlToOffscreen();
        worker = new Worker(new URL("./boot/scene.worker.ts", import.meta.url));
        const send = (m: ToWorker, transfer: Transferable[] = []) => worker?.postMessage(m, transfer);
        worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
          if (data.type === "ready") ready = true;
          else if (data.type === "paced") onPace(data.smooth);
          else if (data.type === "arrive") leave("played");
          else fallBack("The boot scene could not be drawn in a worker.", data.message);
        };
        worker.onerror = (e) => {
          // A skip stops the worker while it is still loading; that is not a failure
          if (live && !done.current) fallBack("The boot worker stopped.", e?.message);
        };
        send({ type: "init", canvas: offscreen, ...view(), freeze: frozen, colors: colors() }, [offscreen]);
      } catch (e) {
        fallBack("The boot worker could not start.", e);
      }
    } else onMain();

    const onResize = () => {
      const { width, height, pixelRatio } = view();
      fit(host.current!.querySelector("canvas")!);
      worker?.postMessage({ type: "resize", width, height, pixelRatio } satisfies ToWorker);
      scene?.resize(width, height, pixelRatio);
    };
    window.addEventListener("resize", onResize);
    const skip = () => {
      halt.current();
      finish("skipped");
    };
    const onVis = () => document.visibilityState === "hidden" && skip();
    const slow = setTimeout(() => {
      if (ready || frozen !== null) return;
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
      halt.current();
      window.removeEventListener("resize", onResize);
      clearTimeout(slow);
      clearTimeout(long);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [finish, leave]);

  return (
    <div
      className="fixed inset-0 z-[300] bg-[hsl(var(--ink))]"
      style={fading ? { animation: `crt-line ${FADE}ms steps(3) both` } : undefined}
    >
      <div aria-hidden ref={host} className="absolute inset-0 overflow-hidden" />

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
