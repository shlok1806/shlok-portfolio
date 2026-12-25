/// <reference lib="webworker" />
/**
 * The boot's stage, played in a worker, so that whatever the page is doing as it
 * starts up does not stall it.
 *
 * Messages in: `init` with the transferred canvas, `resize`. Out: `ready` on the
 * first drawn frame, `paced` once the next few say whether this machine can keep
 * up, `arrive` at the end, `error` when this browser cannot draw here.
 */
import { startScene, type Scene, type SceneView } from "./scene";

export type ToWorker =
  | ({ type: "init" } & SceneView)
  | { type: "resize"; width: number; height: number; pixelRatio: number };

export type FromWorker =
  | { type: "ready" }
  | { type: "paced"; smooth: boolean }
  | { type: "arrive" }
  | { type: "error"; message: string };

declare const self: DedicatedWorkerGlobalScope;
const post = (m: FromWorker) => self.postMessage(m);
const fail = (e: unknown) => post({ type: "error", message: e instanceof Error ? e.message : String(e) });

let scene: Scene | null = null;
/* a resize can land while the model is still loading */
let size: { width: number; height: number; pixelRatio: number } | null = null;

self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === "resize") {
    size = data;
    scene?.resize(data.width, data.height, data.pixelRatio);
    return;
  }
  try {
    scene = await startScene(data, {
      ready: () => post({ type: "ready" }),
      pace: (smooth) => post({ type: "paced", smooth }),
      arrive: () => post({ type: "arrive" }),
      fail,
    });
    if (size) scene.resize(size.width, size.height, size.pixelRatio);
  } catch (e) {
    fail(e);
  }
};
