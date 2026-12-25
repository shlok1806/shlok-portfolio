type Vec = [number, number, number];
/** A box of the machine; `face` is what its front is drawn with, where it is not the case's own */
interface Box {
  min: Vec;
  max: Vec;
  face?: string;
}

/** A cell of dark glass: a no-break space, so that it can be told from the empty room round the machine */
export const GLASS = "\u00a0";

/* The machine, 1 wide and about 1.3 high, standing on y = 0 and facing +z */
const BOXES: Box[] = [
  { min: [-0.5, 0.16, -0.45], max: [0.5, 1.32, 0.45] }, // case
  { min: [-0.46, 0, -0.42], max: [0.46, 0.16, 0.4] }, // foot, set back
  // flat on the front, so that they have no sides of their own to draw
  { min: [-0.36, 0.64, 0.451], max: [0.36, 1.2, 0.451], face: GLASS }, // screen
  { min: [0.02, 0.36, 0.451], max: [0.38, 0.43, 0.451], face: "=" }, // disk slot
];

/* One tone to a side of the case, by the way it faces in the machine's own directions, so that it reads as a box */
const TONES = ["+", "-", "#"]; // sides, top, front and back
/** how far the machine leans toward the eye, so that its top shows; negative, as the eye's ray is turned by it */
const PITCH = -0.24;

const turn = ([x, y, z]: Vec, yaw: number): Vec => [x * Math.cos(yaw) + z * Math.sin(yaw), y, z * Math.cos(yaw) - x * Math.sin(yaw)];
const tip = ([x, y, z]: Vec, by: number): Vec => [x, y * Math.cos(by) - z * Math.sin(by), y * Math.sin(by) + z * Math.cos(by)];

/** Where a ray first meets a box, and which way that face looks */
function hit(from: Vec, way: Vec, box: Box): { at: number; normal: Vec } | null {
  let near = -Infinity;
  let far = Infinity;
  let normal: Vec = [0, 0, 0];
  for (let axis = 0; axis < 3; axis++) {
    const a = (box.min[axis] - from[axis]) / way[axis];
    const b = (box.max[axis] - from[axis]) / way[axis];
    if (Math.min(a, b) > near) {
      near = Math.min(a, b);
      normal = [0, 0, 0];
      normal[axis] = way[axis] > 0 ? -1 : 1;
    }
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far ? { at: near, normal } : null;
}

/** The Macintosh turned `yaw` radians from facing the reader, as `rows` lines of `cols` characters. A cell is 0.6 as wide as it is high. */
export function macintosh(yaw: number, cols = 40, rows = 24): string {
  const cell = 1.62 / rows;
  // the eye's ray, turned back into the machine's own directions
  const own = (v: Vec) => turn(tip(v, PITCH), -yaw);
  const way = own([0, 0, -1]);
  const grid = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => {
      const offset = own([(col + 0.5 - cols / 2) * cell * 0.6, (rows / 2 - row - 0.5) * cell, 5]);
      const from: Vec = [offset[0], offset[1] + 0.66, offset[2]];
      let best: { at: number; normal: Vec; box: Box } | null = null;
      for (const box of BOXES) {
        const h = hit(from, way, box);
        if (h && (!best || h.at < best.at)) best = { ...h, box };
      }
      if (!best) return " ";
      if (best.box.face && best.normal[2] === 1) return best.box.face;
      return TONES[best.normal.findIndex((n) => n !== 0)];
    }),
  );
  // a prompt, lit on the glass, a row down and a cell in, while enough of the glass shows
  const top = grid.findIndex((row) => row.filter((c) => c === GLASS).length >= 5);
  if (top >= 0) {
    const line = grid[top + 1];
    const at = line.indexOf(GLASS) + 1;
    if (at > 0 && line[at + 1] === GLASS) line.splice(at, 2, ">", "_");
  }
  return grid.map((row) => row.join("")).join("\n");
}
