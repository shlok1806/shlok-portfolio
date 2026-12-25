import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { cellChar, cellGrid, CHARS, lastZoom, SAMPLE } from "@/lib/boot/cells";
import { choreograph, PLUG_AIMED } from "@/lib/boot/choreography";
import { GLYPHS } from "@/lib/ascii/glyphs";
import { pace } from "@/lib/boot/pace";

/*
 * The boot's stage, drawn in characters. three.js draws the scene small, a few
 * samples to a cell and nothing but how bright each one is and what it belongs
 * to; `cellChar` picks a character for each cell, and those go onto the canvas
 * as bitmaps. The same code runs in the boot worker and on the main thread.
 *
 * "Macintosh Classic" by Charlie (creatureframe), CC-BY 3.0, via Poly Pizza,
 * modified here. The overlay credits it on screen while it plays.
 */
const MODEL = "/boot/macintosh.glb";
/* The model ships as a desk set; only the machine performs */
const PROPS = ["keyboard", "keyboard_keys", "mouse", "mousepad", "face", "face_shadow"];
const SCREEN_MATERIAL = "M_screen_blue";

/** The inks a sample can be in, after the background; the overlay reads them off the theme, in this order */
const CASE = 0;
const CORD = 1;
const LIT = 2;

const FOV = 28;
/** The longest a frame may advance the performance: a slow device drops frames and still ends on time, and one long stall does not jump to the end */
const MAX_STEP = 1 / 4;
/** Frames that compile shaders and fill buffers, far slower than the rest; neither the story nor the pace starts on them */
const WARM_UP = 4;
/** How bright the glass is around the prompt: one dot a cell */
const GLOW = 0.12;

/* The power cord, in the machine's units (it stands 1 tall) */
const PLUG_LEN = 0.13;
const CABLE_RADIUS = 0.016;
const CABLE_SAMPLES = 40;

export interface SceneView {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  /** the viewport, in CSS px */
  width: number;
  height: number;
  pixelRatio: number;
  /** `?boot-at`: hold the performance on this second */
  freeze: number | null;
  /** the background, then the case, the cord and what is lit: a worker cannot read the tokens */
  colors: string[];
}

export interface SceneEvents {
  /** first frame drawn: the stage is loaded */
  ready: () => void;
  /** said once, a few frames on: whether this machine draws the stage fast enough to watch */
  pace: (smooth: boolean) => void;
  /** the camera is square on the glass and the characters are gone */
  arrive: () => void;
  fail: (e: unknown) => void;
}

export interface Scene {
  resize: (width: number, height: number, pixelRatio: number) => void;
  stop: () => void;
}

/** A canvas of our own, on the main thread and in the worker alike */
function surface(width: number, height: number) {
  const c = typeof document === "undefined" ? new OffscreenCanvas(width, height) : document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}

function context(c: HTMLCanvasElement | OffscreenCanvas) {
  const g = c.getContext("2d") as CanvasRenderingContext2D | null;
  if (!g) throw new Error("no 2D canvas");
  return g;
}

/*
 * A sample: red is how bright, green which ink, alpha that anything is there.
 * One light fixed to the machine, from the front and above, so that its side is
 * darker than its front however it stands.
 */
const VERTEX = `
varying vec3 vNormal;
varying vec2 vUv;
void main() {
  vNormal = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FRAGMENT = `
uniform float tone;
uniform float ink;
uniform float shading;
uniform sampler2D map;
uniform float mapped;
varying vec3 vNormal;
varying vec2 vUv;
void main() {
  float lit = max(dot(normalize(vNormal), vec3(-0.36, 0.61, 0.71)), 0.0);
  float shade = mix(1.0, (0.3 + 0.7 * lit) / 0.8, shading);
  float picture = mix(1.0, texture2D(map, vUv).r, mapped);
  gl_FragColor = vec4(min(tone * shade * picture, 1.0), ink * 32.0 / 255.0, 0.0, 1.0);
}`;

function sample(tone: number, ink: number, { shading = 0, map = null as THREE.Texture | null } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { tone: { value: tone }, ink: { value: ink }, shading: { value: shading }, map: { value: map }, mapped: { value: map ? 1 : 0 } },
    side: THREE.DoubleSide,
  });
}

/** What the tube boots to: a prompt on a faint glow */
function prompt(aspect: number) {
  const h = 160;
  const w = Math.round(h * aspect);
  const c = surface(w, h);
  const g = context(c);
  const grey = Math.round(GLOW * 255);
  g.fillStyle = `rgb(${grey}, ${grey}, ${grey})`;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = g.fillStyle = "#fff";
  g.lineWidth = 18;
  g.beginPath();
  g.moveTo(w / 2 - 62, h / 2 - 44);
  g.lineTo(w / 2 - 18, h / 2);
  g.lineTo(w / 2 - 62, h / 2 + 44);
  g.stroke();
  g.fillRect(w / 2 + 6, h / 2 + 30, 60, 20);
  return new THREE.CanvasTexture(c as HTMLCanvasElement);
}

/** The glass, measured off the model: where it is, which way it faces, how big it is */
interface Glass {
  center: THREE.Vector3;
  normal: THREE.Vector3;
  up: THREE.Vector3;
  width: number;
  /** of the upright rectangle the picture is on */
  height: number;
  /** what the rectangle leaves of the model's screen: the point above it and the one below */
  tips: THREE.BufferGeometry;
}

/**
 * The model's screen, in the model's normalised space. The mesh is a few
 * triangles bulging and tilted back a little, the way the real case is, with a
 * pointed top and bottom. The picture is the largest upright rectangle inside
 * it, so it can never spill onto the case, and the two points are bezel.
 */
function measureGlass(mesh: THREE.Mesh, root: THREE.Object3D): Glass {
  root.updateWorldMatrix(true, true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld);
  const pos = mesh.geometry.getAttribute("position");
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(toRoot));

  // The largest triangle is the face of the glass; its normal is the screen's
  const index = mesh.geometry.getIndex();
  const tri = (i: number) => (index ? index.getX(i) : i);
  const triCount = (index ? index.count : pos.count) / 3;
  let normal = new THREE.Vector3(0, 0, 1);
  let best = 0;
  const t = new THREE.Triangle();
  for (let i = 0; i < triCount; i++) {
    t.set(pts[tri(i * 3)], pts[tri(i * 3 + 1)], pts[tri(i * 3 + 2)]);
    const a = t.getArea();
    if (a > best) {
      best = a;
      t.getNormal(normal);
    }
  }
  if (normal.z < 0) normal = normal.negate();

  const right = new THREE.Vector3(1, 0, 0);
  const up = new THREE.Vector3().crossVectors(normal, right).normalize();
  const box = new THREE.Box3().setFromPoints(pts);
  const center = box.getCenter(new THREE.Vector3());
  const along = (v: THREE.Vector3, axis: THREE.Vector3) => v.clone().sub(center).dot(axis);
  const xs = pts.map((p) => along(p, right));
  const ys = pts.map((p) => along(p, up));
  // Sit on the front-most point, so that the plane is never inside the case
  const front = Math.max(...pts.map((p) => along(p, normal)));
  center.addScaledVector(normal, front + 0.0015);
  const width = Math.max(...xs) - Math.min(...xs);
  // The top is arched and the bottom dips: the upright rectangle stops at the corners
  const corners = pts.filter((p) => Math.abs(along(p, right)) > width * 0.49).map((p) => along(p, up));
  // each point is a left corner, an apex and a right corner, wound to face the front
  const half = (sign: number) => pts.filter((p) => Math.sign(along(p, up)) === sign).sort((a, b) => a.x - b.x);
  const [tl, ta, tr] = half(1);
  const [bl, ba, br] = half(-1);
  // brought up to the glass plane, clear of the screen behind them, each apex a little past it so no seam opens
  const flat = [tl, tr, ta.clone().addScaledVector(up, 0.002), bl, ba.clone().addScaledVector(up, -0.002), br].map((p) =>
    p.clone().addScaledVector(normal, center.clone().sub(p).dot(normal)),
  );
  const tips = new THREE.BufferGeometry().setFromPoints(flat);
  tips.computeVertexNormals();
  return { center, normal, up, width, tips, height: 2 * Math.min(Math.max(...corners), -Math.min(...corners)) };
}

/**
 * Where the back of the plug travels, in the world: in from off stage across
 * the floor, up to hang a little out from the socket, then straight in.
 * `socket` is the hole in the side of the case; the plug points along -x.
 */
function cordRoute(socket: THREE.Vector3) {
  const seated = socket.clone().add(new THREE.Vector3(PLUG_LEN, 0, 0));
  const aimed = seated.clone().add(new THREE.Vector3(0.08, 0, 0));
  const floor = CABLE_RADIUS;
  const approach = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(socket.x + 6, floor, socket.z + 1.1),
      new THREE.Vector3(socket.x + 2.4, floor, socket.z + 0.75),
      new THREE.Vector3(socket.x + 1.1, floor, socket.z + 0.1),
      new THREE.Vector3(socket.x + 0.55, floor, socket.z - 0.02),
      new THREE.Vector3(aimed.x + 0.14, socket.y * 0.8, socket.z),
      aimed,
    ],
    false,
    "centripetal",
  );
  return { approach, aimed, seated };
}

/** Every character in every ink, to copy from: one canvas pixel to a dot of its bitmap */
function atlas(colors: string[]) {
  const chars = CHARS.length;
  const c = surface(chars * 5, (colors.length - 1) * 8);
  const g = context(c);
  colors.slice(1).forEach((color, ink) => {
    g.fillStyle = color;
    for (let i = 0; i < chars; i++) {
      GLYPHS[CHARS[i]].forEach((row, y) => {
        for (let x = 0; x < 5; x++) if (row[x] === "#") g.fillRect(i * 5 + x, ink * 8 + y, 1, 1);
      });
    }
  });
  return c;
}

/** The machine, normalised to stand 1 tall on the origin, with the desk set put away and its glass lit by `glow` */
function machine(source: THREE.Group) {
  const m = source.clone(true);
  let screenMesh: THREE.Mesh | null = null;
  m.traverse((o) => {
    if (PROPS.includes(o.name)) o.visible = false;
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (mat.name === SCREEN_MATERIAL) screenMesh = mesh;
    // as bright as the model's own color looks: the beige case full, its dark trim low
    const { r, g, b } = mat.color;
    mesh.material = sample(0.72 * Math.min(1, Math.sqrt((0.21 * r + 0.72 * g + 0.07 * b) / 0.49)), CASE, { shading: 1 });
  });
  if (!screenMesh) throw new Error(`the model has no ${SCREEN_MATERIAL}`);
  const screen: THREE.Mesh = screenMesh;
  const body = m.getObjectByName("monitor_and_body")!;
  const box = new THREE.Box3().setFromObject(body);
  const s = 1 / (box.max.y - box.min.y);
  m.scale.setScalar(s);
  m.position.set(-((box.min.x + box.max.x) / 2) * s, -box.min.y * s, -((box.min.z + box.max.z) / 2) * s);
  const holder = new THREE.Group();
  holder.add(m);
  const glass = measureGlass(screen, holder);
  // behind the glass, and dark
  const hole = sample(0, CASE);
  hole.polygonOffset = true;
  hole.polygonOffsetFactor = hole.polygonOffsetUnits = 4;
  screen.material = hole;
  // The power socket: low in the right side of the case, toward the back, the way the real one sits
  holder.updateWorldMatrix(true, true);
  const b = new THREE.Box3().setFromObject(body);
  const socket = new THREE.Vector3(b.max.x - 0.004, 0.17, THREE.MathUtils.lerp(b.min.z, b.max.z, 0.28));
  return { model: holder, glass, socket };
}

/** Loads the model and plays the boot on `view.canvas` until stopped */
export async function startScene(view: SceneView, events: SceneEvents): Promise<Scene> {
  const source = (await new GLTFLoader().loadAsync(MODEL)).scene;
  const show = choreograph();
  const renderer = new THREE.WebGLRenderer({ canvas: surface(1, 1), antialias: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const out = context(view.canvas);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.005, 60);
  const scene = new THREE.Scene();

  const { model, glass, socket } = machine(source);
  const picture = prompt(glass.width / glass.height);

  // the machine: a rig that moves it, and a body that jolts
  const rig = new THREE.Group();
  const tilt = new THREE.Group();
  const body = new THREE.Group();
  scene.add(rig.add(tilt.add(body.add(model))));
  body.add(new THREE.Mesh(glass.tips, sample(0.2, CASE)));
  const screen = sample(1, LIT, { map: picture });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(glass.width, glass.height), screen);
  front.position.copy(glass.center);
  front.quaternion.setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(glass.up, glass.normal), glass.up, glass.normal),
  );
  body.add(front);
  const hole = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.08, 0.09), sample(0, CASE));
  hole.position.copy(socket);
  body.add(hole);

  // the plug points along -x from its back, where the cable joins
  const plug = new THREE.Group();
  const rubber = sample(0.8, CORD);
  const shell = new THREE.Mesh(new THREE.BoxGeometry(PLUG_LEN, 0.085, 0.09), rubber);
  shell.position.x = -PLUG_LEN / 2;
  plug.add(shell);
  for (const dz of [-0.025, 0.025]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.014), sample(0.5, CORD));
    prong.position.set(-PLUG_LEN - 0.025, 0, dz);
    plug.add(prong);
  }
  const cable = new THREE.Mesh(new THREE.BufferGeometry(), sample(0.55, CORD));
  cable.frustumCulled = false;
  const spark = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), sample(1, LIT));
  scene.add(plug, cable, spark);

  const tmp = {
    stage: new THREE.Vector3(),
    stageLook: new THREE.Vector3(),
    c: new THREE.Vector3(),
    n: new THREE.Vector3(),
    u: new THREE.Vector3(),
    q: new THREE.Quaternion(),
    pos: new THREE.Vector3(),
    look: new THREE.Vector3(),
    socket: new THREE.Vector3(),
    back: new THREE.Vector3(),
    dir: new THREE.Vector3(),
    minusX: new THREE.Vector3(-1, 0, 0),
  };

  let grid = cellGrid(view.width, view.height, view.pixelRatio);
  let target: THREE.WebGLRenderTarget;
  let pixels: Uint8Array;
  const glyphs = atlas(view.colors);
  const fit = (width: number, height: number, ratio: number) => {
    grid = cellGrid(width, height, ratio);
    // a dot of a glyph is one canvas pixel; the page scales the canvas up by the grid's whole number
    view.canvas.width = grid.cols * 5;
    view.canvas.height = grid.rows * 8;
    target?.dispose();
    target = new THREE.WebGLRenderTarget(grid.cols * SAMPLE.x, grid.rows * SAMPLE.y);
    pixels = new Uint8Array(target.width * target.height * 4);
    camera.aspect = grid.width / grid.height;
    // whole cells reach a little past the right and bottom edges, and the camera with them
    camera.setViewOffset(grid.width, grid.height, 0, 0, grid.cols * grid.cellWidth, grid.rows * grid.cellHeight);
  };
  fit(view.width, view.height, view.pixelRatio);

  /** Stands everything where the performance has it */
  const pose = () => {
    const p = show.pose;
    rig.position.set(p.x, p.y, p.z);
    rig.rotation.set(0, p.yaw, 0);
    tilt.rotation.set(p.lean, 0, p.roll);
    const side = 1 / Math.sqrt(p.squash);
    body.scale.set(side, p.squash, side);
    screen.uniforms.tone.value = p.screen;
    scene.updateMatrixWorld();

    // The power cord: the socket where the case is now, jolt and all, and the plug on its way to it
    hole.getWorldPosition(tmp.socket);
    const route = cordRoute(tmp.socket);
    const along = Math.min(p.plug / PLUG_AIMED, 1);
    if (p.plug <= PLUG_AIMED) {
      route.approach.getPointAt(along, tmp.back);
      route.approach.getTangentAt(Math.max(along, 0.001), tmp.dir).negate();
    } else {
      tmp.back.lerpVectors(route.aimed, route.seated, (p.plug - PLUG_AIMED) / (1 - PLUG_AIMED));
      tmp.dir.copy(tmp.minusX);
    }
    plug.visible = cable.visible = p.plug > 0.001;
    plug.position.copy(tmp.back);
    plug.quaternion.setFromUnitVectors(tmp.minusX, tmp.dir.normalize());
    // The cable is everything behind the plug, back to wherever it comes in from off stage
    if (cable.visible) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= CABLE_SAMPLES; i++) pts.push(route.approach.getPointAt((along * i) / CABLE_SAMPLES));
      if (p.plug > PLUG_AIMED) pts.push(tmp.back.clone());
      cable.geometry.dispose();
      cable.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), CABLE_SAMPLES * 2, CABLE_RADIUS, 6);
    }
    spark.visible = p.spark > 0.01;
    spark.position.copy(tmp.socket);
    spark.scale.setScalar(0.01 + p.spark * 0.07);

    // The camera on the stage: round to the machine's right until the power is on, then square on
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const aspect = camera.aspect;
    const dist = Math.max(3.1, 1.55 / (2 * half * aspect));
    tmp.stage.set(p.x + Math.sin(p.orbit) * dist, 0.55 + dist * 0.1, p.z + Math.cos(p.orbit) * dist);
    // looking a little past the machine toward where the cord comes in
    tmp.stageLook.set(p.x + p.orbit * 0.45, 0.45, p.z);

    // The glass in the world, and the spot square in front of it that fills the viewport
    front.getWorldPosition(tmp.c);
    front.getWorldQuaternion(tmp.q);
    tmp.n.set(0, 0, 1).applyQuaternion(tmp.q);
    tmp.u.set(0, 1, 0).applyQuaternion(tmp.q);
    const d = Math.min(glass.height, glass.width / aspect) / (2 * half);
    tmp.pos.copy(tmp.c).addScaledVector(tmp.n, d);

    camera.position.lerpVectors(tmp.stage, tmp.pos, p.zoom);
    tmp.look.lerpVectors(tmp.stageLook, tmp.c, p.zoom);
    camera.up.set(0, 1, 0).lerp(tmp.u, p.zoom).normalize();
    camera.lookAt(tmp.look);
  };

  const tones = new Float32Array(SAMPLE.x * SAMPLE.y);
  /** The scene, small, and then a character for each of its cells */
  const draw = () => {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels);
    const { cols, rows } = grid;
    out.globalAlpha = 1;
    out.fillStyle = view.colors[0];
    out.fillRect(0, 0, cols * 5, rows * 8);
    out.globalAlpha = lastZoom(show.pose.zoom);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        let ink = CASE;
        let filled = false;
        for (let y = 0; y < SAMPLE.y; y++) {
          // the target's rows come bottom up
          let at = ((target.height - 1 - row * SAMPLE.y - y) * target.width + col * SAMPLE.x) * 4;
          for (let x = 0; x < SAMPLE.x; x++, at += 4) {
            const there = pixels[at + 3] > 0;
            tones[y * SAMPLE.x + x] = there ? pixels[at] / 255 : -1;
            if (there) {
              filled = true;
              // a cord or a light in front of the case takes the cell's ink
              ink = Math.max(ink, Math.round(pixels[at + 1] / 32));
            }
          }
        }
        if (!filled) continue;
        const c = CHARS.indexOf(cellChar(tones));
        if (c > 0) out.drawImage(glyphs as CanvasImageSource, c * 5, ink * 8, 5, 8, col * 5, row * 8, 5, 8);
      }
    }
  };

  const clock = { t: 0, frames: 0, last: 0, arrived: false, intervals: [] as number[], paced: false };
  let request = 0;
  const frame = (now: number) => {
    try {
      const dt = clock.last ? (now - clock.last) / 1000 : 0;
      clock.last = now;
      clock.frames += 1;
      if (!clock.paced && clock.frames > WARM_UP) {
        clock.intervals.push(dt);
        // a held frame is for looking at, however long it takes to draw
        const verdict = view.freeze !== null ? "smooth" : pace(clock.intervals);
        if (verdict) {
          clock.paced = true;
          events.pace(verdict === "smooth");
        }
      }
      if (view.freeze !== null) clock.t = view.freeze;
      else if (clock.frames > WARM_UP) clock.t += Math.min(dt, MAX_STEP);
      show.timeline.time(Math.min(clock.t, show.duration));
      pose();
      draw();
      if (clock.frames === 2) events.ready();
      if (!clock.arrived && clock.t >= show.duration) {
        clock.arrived = true;
        events.arrive();
      }
      request = requestAnimationFrame(frame);
    } catch (e) {
      events.fail(e);
    }
  };
  request = requestAnimationFrame(frame);

  return {
    resize: fit,
    stop: () => {
      cancelAnimationFrame(request);
      target.dispose();
      picture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
