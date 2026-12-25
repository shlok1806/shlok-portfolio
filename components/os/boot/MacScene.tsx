"use client";

import { useEffect, useMemo, useRef, type ComponentType } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { choreograph, PLUG_AIMED, type Pose } from "@/lib/boot/choreography";

/*
 * The console in the colors of the photos, as app/globals.css has them for the
 * icons. A worker cannot read those. `room` is --ink, which MacBoot.tsx paints
 * the overlay with, so the stage appears out of the same dark.
 */
const DAY = {
  room: "#240e05",
  pool: ["#6a2f10", "#3c1a09"],
  housing: "#d8a266",
  bezel: "#2e1006",
  metal: "#e3bd8c",
  lampOff: "#6b2a0c",
  lamp: "#fbb00f",
  rim: "#ff9a4a",
  sky: "#fbb00f",
  street: "#f05c08",
  tower: "#571d06",
  sun: "#fee27a",
};
const NIGHT: typeof DAY = {
  room: "#010102",
  pool: ["#26313f", "#10151c"],
  housing: "#5d6b7a",
  bezel: "#0b0e13",
  metal: "#b9c4cc",
  lampOff: "#4a2f0c",
  lamp: "#fbb94a",
  rim: "#8fb4e0",
  sky: "#1d2a3d",
  street: "#3f5574",
  tower: "#05070a",
  sun: "#ffe07a",
};

const FOV = 28;
/** The longest a frame may advance the performance, so a stall slows it rather than skipping */
const MAX_STEP = 1 / 30;

/* The power cord, in the machine's units (it stands 1 tall) */
const PLUG_LEN = 0.09;
const CABLE_RADIUS = 0.014;
const CABLE_SAMPLES = 40;

/** How the stage's canvas is set up, on the main thread or in the boot worker */
export const CANVAS = {
  flat: true,
  shadows: true,
  // One pixel of the stage is two of the screen, as on the desktop it leads to
  dpr: 0.5,
  gl: { antialias: false, powerPreference: "high-performance" as const },
  camera: { fov: FOV, near: 0.005, far: 60, position: [0, 1, 5] as [number, number, number] },
};

export interface MacSceneProps {
  /** `?boot-at`: hold the performance on this second */
  freeze: number | null;
  /** the visitor's setting is dark */
  night: boolean;
  /** first frame drawn: the stage is loaded */
  onReady: () => void;
  /** the camera starts in through the glass; what is written over the stage has to go */
  onEnter?: () => void;
  /** the camera is square on the glass and the screen fills the viewport */
  onArrive: () => void;
}

/** The glass, in the machine's own space: it stands 1 tall on the origin and faces +z */
const GLASS = { center: new THREE.Vector3(0, 0.585, 0.327), width: 0.98, height: 0.62 };
const HALF_WIDTH = 0.6;

/**
 * The console the desktop runs on, built here from boxes and cylinders: a
 * housing with hard edges, a dark bezel with the glass in it, and under the
 * glass a nameplate, three lamps and a knob. The lamps come back so the scene
 * can light them with the tube.
 */
function buildMachine(colors: typeof DAY) {
  const housing = new THREE.MeshStandardMaterial({ color: colors.housing, roughness: 0.6 });
  const black = new THREE.MeshStandardMaterial({ color: colors.bezel, roughness: 0.55 });
  const steel = new THREE.MeshStandardMaterial({ color: colors.metal, roughness: 0.3, metalness: 0.35 });
  const lamp = new THREE.MeshStandardMaterial({ color: colors.lampOff, emissive: colors.lamp, emissiveIntensity: 0 });
  const machine = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    machine.add(mesh);
    return mesh;
  };

  add(new THREE.BoxGeometry(HALF_WIDTH * 2, 0.94, 0.62), housing, 0, 0.53, 0);
  add(new THREE.BoxGeometry(1.08, 0.72, 0.05), black, 0, 0.585, 0.3);
  add(new THREE.BoxGeometry(1.02, 0.09, 0.5), black, 0, 0.045, -0.01);
  // The case behind the tube, and the slots its heat leaves by
  add(new THREE.BoxGeometry(0.94, 0.74, 0.34), housing, 0, 0.53, -0.42);
  for (let i = 0; i < 7; i++) add(new THREE.BoxGeometry(0.012, 0.012, 0.3), black, HALF_WIDTH - 0.004, 0.72 - i * 0.035, 0.03);

  const plate = canvas2d(512, 96);
  plate.g.fillStyle = colors.bezel;
  plate.g.fillRect(0, 0, 512, 96);
  plate.g.fillStyle = "#ffffff";
  plate.g.font = "700 58px sans-serif";
  plate.g.textBaseline = "middle";
  plate.g.fillText("ShlokOS", 28, 52);
  const engraved = new THREE.CanvasTexture(plate.c);
  engraved.colorSpace = THREE.SRGBColorSpace;
  add(new THREE.BoxGeometry(0.32, 0.06, 0.012), new THREE.MeshStandardMaterial({ map: engraved, roughness: 0.6 }), -0.36, 0.145, 0.312);
  for (const x of [0.1, 0.17, 0.24]) {
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.016, 24), steel, x, 0.145, 0.312).rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(0.014, 20, 12), lamp, x, 0.145, 0.32);
  }
  add(new THREE.CylinderGeometry(0.042, 0.046, 0.04, 40), black, 0.44, 0.145, 0.33).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(0.008, 0.034, 0.006), steel, 0.44, 0.162, 0.352);
  // The power socket is low in the right side, toward the back
  return { machine, lamp, socket: new THREE.Vector3(HALF_WIDTH - 0.004, 0.17, -0.1) };
}

/**
 * The floor is dark; the only part of it anyone sees is the pool the spot
 * throws, drawn rather than lit so no light can wash the rest of it grey.
 */
function poolOfLight({ pool, room }: typeof DAY): THREE.CanvasTexture {
  const { c, g } = canvas2d(256, 256);
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, pool[0]);
  r.addColorStop(0.4, pool[1]);
  r.addColorStop(1, room);
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A 2D canvas that works on the main thread and in the boot worker alike */
function canvas2d(w: number, h: number) {
  const c = typeof document === "undefined" ? new OffscreenCanvas(w, h) : document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d") as CanvasRenderingContext2D };
}

/**
 * How the desktop image maps onto the glass. On the stage it is cropped to
 * cover the screen like a picture on a tube; with the camera square on, it is
 * exactly the part of the glass the viewport shows, so the last frame is the
 * real desktop at 1:1 and the overlay can simply fade.
 */
function mapping(glassAspect: number, viewAspect: number, zoom: number) {
  // cover-crop the image into the glass
  const rx0 = viewAspect > glassAspect ? glassAspect / viewAspect : 1;
  const ry0 = viewAspect > glassAspect ? 1 : viewAspect / glassAspect;
  // the visible rectangle of the glass once the camera fills the viewport with it
  const vw = viewAspect > glassAspect ? 1 : viewAspect / glassAspect;
  const vh = viewAspect > glassAspect ? glassAspect / viewAspect : 1;
  const rx1 = 1 / vw;
  const ry1 = 1 / vh;
  const rx = THREE.MathUtils.lerp(rx0, rx1, zoom);
  const ry = THREE.MathUtils.lerp(ry0, ry1, zoom);
  return { rx, ry, ox: (1 - rx) / 2, oy: (1 - ry) / 2 };
}

/** What the tube shows until the desktop is ready: two towers and the sun, as in the mark on the bar */
function bootGlyph(aspect: number, { bezel, street, sky, sun, tower }: typeof DAY) {
  const h = 60;
  const w = Math.round(h * aspect);
  const { c, g } = canvas2d(w, h);
  const box = (x: number, y: number, bw: number, bh: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(Math.round(w / 2) + x, y, bw, bh);
  };
  box(-w, 0, 2 * w, h, bezel);
  box(-12, 18, 24, 26, street);
  box(-12, 18, 24, 9, sky);
  box(-4, 26, 8, 12, sun);
  box(-5, 28, 10, 8, sun);
  box(-3, 28, 6, 8, "#ffffff");
  box(-12, 18, 6, 26, tower);
  box(6, 21, 6, 23, tower);
  return c;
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

export interface StageProps extends MacSceneProps {
  /**
   * the live desktop, rasterised, once it is; the screen shows the boot glyph
   * until then. Only the boot worker gets one: taking it holds the main thread
   * for half a second, which a main-thread stage would show as a frozen plug.
   */
  desktop: ImageBitmap | null;
  /** the display's own pixel ratio, for the last, 1:1 frames */
  pixelRatio: number;
}

export function Stage({ freeze, night, onReady, onEnter, onArrive, desktop, pixelRatio }: StageProps) {
  const { camera, size, setDpr } = useThree();
  const aspect = size.width / size.height;

  const colors = night ? NIGHT : DAY;
  const show = useMemo(() => choreograph(), []);

  const rig = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const glassRef = useRef<THREE.Mesh>(null);
  const socketRef = useRef<THREE.Group>(null);
  const plugRef = useRef<THREE.Group>(null);
  const cableRef = useRef<THREE.Mesh>(null);
  const sparkRef = useRef<THREE.Mesh>(null);
  const sparkLight = useRef<THREE.PointLight>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const floor = useRef<THREE.Group>(null);
  const pool = useMemo(() => poolOfLight(colors), [colors]);
  useEffect(() => () => pool.dispose(), [pool]);

  const { machine, lamp, socket } = useMemo(() => buildMachine(colors), [colors]);
  const glassAspect = GLASS.width / GLASS.height;
  const glyph = useMemo(() => {
    const tex = new THREE.CanvasTexture(bootGlyph(glassAspect, colors));
    tex.magFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [glassAspect, colors]);
  /*
   * The photo gets a one-pixel black frame. Mid push-in the mapping reaches
   * past the photo's edges, and clamping would smear its last row of pixels
   * across the glass; clamped to black, it reads as the dark border a tube
   * always had around its picture.
   */
  const picture = useMemo(() => {
    if (!desktop) return null;
    const { c, g } = canvas2d(desktop.width + 2, desktop.height + 2);
    g.fillStyle = "#000";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(desktop, 1, 1);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    return tex;
  }, [desktop]);
  useEffect(() => () => glyph.dispose(), [glyph]);
  useEffect(() => () => picture?.dispose(), [picture]);

  const clock = useRef({ t: 0, frames: 0, entered: false, arrived: false });
  const stage = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3() }), []);
  const tmp = useMemo(
    () => ({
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
    }),
    [],
  );
  useEffect(() => () => cableRef.current?.geometry.dispose(), []);

  useFrame((_, dt) => {
    const k = clock.current;
    k.frames += 1;
    // The first frames compile shaders; start the clock after them
    if (k.frames === 2) onReady();
    if (k.frames > 2) k.t = freeze ?? k.t + Math.min(dt, MAX_STEP);
    show.timeline.time(Math.min(k.t, show.duration));
    const p: Pose = show.pose;

    const r = rig.current!;
    r.position.set(p.x, p.y, p.z);
    r.rotation.set(0, p.yaw, 0);
    tilt.current!.rotation.set(p.lean, 0, p.roll);
    const side = 1 / Math.sqrt(p.squash);
    body.current!.scale.set(side, p.squash, side);

    // The tube: warm-up flicker from the timeline
    const mat = glassRef.current!.material as THREE.MeshBasicMaterial;
    const tex = picture ?? glyph;
    if (mat.map !== tex) {
      mat.map = tex;
      mat.needsUpdate = true;
    }
    mat.color.setScalar(p.screen);
    lamp.emissiveIntensity = p.screen * 1.6;
    if (picture) {
      // The mapping is in terms of the photo; step inside its one-pixel frame
      const img = picture.image as { width: number; height: number };
      const fx = (img.width - 2) / img.width;
      const fy = (img.height - 2) / img.height;
      const m = mapping(glassAspect, aspect, p.zoom);
      picture.repeat.set(m.rx * fx, m.ry * fy);
      picture.offset.set(m.ox * fx + 1 / img.width, m.oy * fy + 1 / img.height);
    }

    // The power cord: the socket where the case is now, jolt and all, and the plug on its way to it
    socketRef.current!.updateWorldMatrix(true, false);
    socketRef.current!.getWorldPosition(tmp.socket);
    const route = cordRoute(tmp.socket);
    const along = Math.min(p.plug / PLUG_AIMED, 1);
    if (p.plug <= PLUG_AIMED) {
      route.approach.getPointAt(along, tmp.back);
      route.approach.getTangentAt(Math.max(along, 0.001), tmp.dir).negate();
    } else {
      tmp.back.lerpVectors(route.aimed, route.seated, (p.plug - PLUG_AIMED) / (1 - PLUG_AIMED));
      tmp.dir.copy(tmp.minusX);
    }
    const plugG = plugRef.current!;
    plugG.visible = p.plug > 0.001;
    plugG.position.copy(tmp.back);
    plugG.quaternion.setFromUnitVectors(tmp.minusX, tmp.dir.normalize());
    // The cable is everything behind the plug, back to wherever it comes in from off stage
    const cable = cableRef.current!;
    cable.visible = plugG.visible;
    if (cable.visible) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= CABLE_SAMPLES; i++) pts.push(route.approach.getPointAt((along * i) / CABLE_SAMPLES));
      if (p.plug > PLUG_AIMED) pts.push(tmp.back.clone());
      cable.geometry.dispose();
      cable.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), CABLE_SAMPLES * 2, CABLE_RADIUS, 6);
    }
    const spark = sparkRef.current!;
    spark.visible = p.spark > 0.01;
    spark.position.copy(tmp.socket);
    spark.scale.setScalar(0.01 + p.spark * 0.035);
    sparkLight.current!.position.copy(tmp.socket).x += 0.08;
    sparkLight.current!.intensity = p.spark * 1.2;

    // The camera on the stage: round to the machine's right until the power is on, then square on
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const dist = Math.max(3.4, 2.1 / (2 * half * aspect));
    stage.pos.set(p.x + Math.sin(p.orbit) * dist, 0.78 + dist * 0.09, p.z + Math.cos(p.orbit) * dist);
    // Over the machine, so the upper third is free for the name, and a little toward where the cord comes in
    stage.look.set(p.x + p.orbit * 0.45, 0.67, p.z);

    // The glass in the world, and the spot square in front of it that fills the viewport
    const g = glassRef.current!;
    g.updateWorldMatrix(true, false);
    g.getWorldPosition(tmp.c);
    g.getWorldQuaternion(tmp.q);
    tmp.n.set(0, 0, 1).applyQuaternion(tmp.q);
    tmp.u.set(0, 1, 0).applyQuaternion(tmp.q);
    const visH = Math.min(GLASS.height, GLASS.width / aspect);
    const d = visH / (2 * half);
    tmp.pos.copy(tmp.c).addScaledVector(tmp.n, d);

    const z = p.zoom;
    camera.position.lerpVectors(stage.pos, tmp.pos, z);
    tmp.look.lerpVectors(stage.look, tmp.c, z);
    camera.up.set(0, 1, 0).lerp(tmp.u, z).normalize();
    camera.lookAt(tmp.look);

    // The spot follows the performer loosely, like an operator would
    const s = spot.current!;
    s.target.position.lerp(tmp.look.set(p.x, 0, p.z), 0.08);
    s.target.updateMatrixWorld();
    floor.current!.position.set(s.target.position.x, 0, s.target.position.z);

    if (!k.entered && k.t >= show.zoomAt) {
      k.entered = true;
      // The last frame has to be the desktop at 1:1, at the display's own resolution
      setDpr(pixelRatio);
      onEnter?.();
    }

    if (!k.arrived && k.t >= show.duration) {
      k.arrived = true;
      onArrive();
    }
  });

  return (
    <>
      <color attach="background" args={[colors.room]} />
      <ambientLight intensity={0.45} />
      <hemisphereLight args={["#ffffff", colors.room, 0.9]} />
      <spotLight
        ref={spot}
        position={[-1.8, 4.6, 4]}
        angle={0.5}
        penumbra={0.9}
        intensity={60}
        decay={2}
        color="#fff1d6"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      {/* A rim from behind, so the housing still has an edge against the dark */}
      <directionalLight position={[-3, 2.5, -4]} intensity={1.1} color={colors.rim} />

      <group ref={rig}>
        <group ref={tilt}>
          <group ref={body}>
            <primitive object={machine} />
            <mesh ref={glassRef} position={GLASS.center} renderOrder={1}>
              <planeGeometry args={[GLASS.width, GLASS.height]} />
              <meshBasicMaterial toneMapped={false} color="black" map={glyph} />
            </mesh>
            {/* The socket the cord goes into */}
            <group ref={socketRef} position={socket}>
              <mesh>
                <boxGeometry args={[0.012, 0.07, 0.085]} />
                <meshStandardMaterial color="#1a1816" roughness={0.9} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* The plug points along -x from its back, where the cable joins */}
      <group ref={plugRef} visible={false}>
        <mesh position-x={-PLUG_LEN / 2} castShadow>
          <boxGeometry args={[PLUG_LEN, 0.058, 0.07]} />
          <meshStandardMaterial color="#26241f" roughness={0.55} />
        </mesh>
        {/* strain relief */}
        <mesh position-x={0.02} rotation-z={Math.PI / 2} castShadow>
          <cylinderGeometry args={[CABLE_RADIUS * 1.4, 0.024, 0.04, 8]} />
          <meshStandardMaterial color="#26241f" roughness={0.55} />
        </mesh>
        {[-0.016, 0.016].map((dz) => (
          <mesh key={dz} position={[-PLUG_LEN - 0.02, 0, dz]}>
            <boxGeometry args={[0.04, 0.012, 0.006]} />
            <meshStandardMaterial color="#b9b4a8" metalness={0.8} roughness={0.3} />
          </mesh>
        ))}
      </group>
      <mesh ref={cableRef} visible={false} castShadow>
        <meshStandardMaterial color="#26241f" roughness={0.6} />
      </mesh>
      <mesh ref={sparkRef} visible={false}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#fff2b8" toneMapped={false} />
      </mesh>
      <pointLight ref={sparkLight} color="#ffd98a" intensity={0} distance={0.7} decay={2} />

      <group ref={floor}>
        <mesh rotation-x={-Math.PI / 2} position-y={-0.002}>
          <planeGeometry args={[6, 6]} />
          <meshBasicMaterial map={pool} toneMapped={false} />
        </mesh>
      </group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <shadowMaterial transparent opacity={0.6} />
      </mesh>

    </>
  );
}

/**
 * The stage on the main thread, where the boot worker cannot run. It gets no
 * desktop photo, so the screen boots to the glyph.
 */
export async function loadMacScene(): Promise<ComponentType<MacSceneProps>> {
  return function MacScene(props: MacSceneProps) {
    return (
      <Canvas {...CANVAS} style={{ position: "absolute", inset: 0 }}>
        <Stage {...props} desktop={null} pixelRatio={window.devicePixelRatio || 1} />
      </Canvas>
    );
  };
}
