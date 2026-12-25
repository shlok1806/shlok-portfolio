import { OBJECT_PATHS, isObject, type ObjectName } from "./objects";

/**
 * The signs: what a button does, and the weather. One color, the color of the
 * text beside them, and drawn on a grid of 8 by 8, so a line is 2 px thick. A
 * thing with a name of its own is not a sign but an object, in ./objects.ts.
 *
 * `#` is an on pixel and `.` is off.
 */
const SIGNS = {
  sysmenu: [
    "........",
    "........",
    "........",
    ".######.",
    ".######.",
    "........",
    "........",
    "........",
  ],
  minimize: [
    "........",
    "........",
    "........",
    "........",
    "........",
    ".######.",
    ".######.",
    "........",
  ],
  maximize: [
    "........",
    ".######.",
    ".######.",
    ".#....#.",
    ".#....#.",
    ".#....#.",
    ".######.",
    "........",
  ],
  restore: [
    "........",
    "..#####.",
    "..#...#.",
    "#####.#.",
    "#...#.#.",
    "#...###.",
    "#...#...",
    "#####...",
  ],
  close: [
    "........",
    ".##..##.",
    "..####..",
    "...##...",
    "...##...",
    "..####..",
    ".##..##.",
    "........",
  ],
  play: [
    "........",
    "..#.....",
    "..###...",
    "..#####.",
    "..#####.",
    "..###...",
    "..#.....",
    "........",
  ],
  pause: [
    "........",
    ".##.##..",
    ".##.##..",
    ".##.##..",
    ".##.##..",
    ".##.##..",
    ".##.##..",
    "........",
  ],
  stop: [
    "........",
    ".######.",
    ".######.",
    ".######.",
    ".######.",
    ".######.",
    ".######.",
    "........",
  ],
  next: [
    "........",
    "#..#..#.",
    "##.##.#.",
    "#######.",
    "#######.",
    "##.##.#.",
    "#..#..#.",
    "........",
  ],
  prev: [
    "........",
    "#..#..#.",
    "#.##.##.",
    "#######.",
    "#######.",
    "#.##.##.",
    "#..#..#.",
    "........",
  ],
  copy: [
    "#####...",
    "#...#...",
    "#.#####.",
    "#.#...#.",
    "###...#.",
    "..#...#.",
    "..#####.",
    "........",
  ],
  save: [
    "...##...",
    "...##...",
    ".######.",
    "..####..",
    "...##...",
    "#......#",
    "#......#",
    "########",
  ],
  bell: [
    "...##...",
    "..####..",
    ".######.",
    ".######.",
    ".######.",
    "########",
    "........",
    "...##...",
  ],
  warn: [
    "...##...",
    "...##...",
    "..####..",
    "..#..#..",
    ".##..##.",
    ".######.",
    "###..###",
    "########",
  ],
  check: [
    "........",
    ".......#",
    "......##",
    "#....##.",
    "##..##..",
    ".####...",
    "..##....",
    "........",
  ],
  sound: [
    "...#....",
    "..##..#.",
    "####...#",
    "####.#.#",
    "####.#.#",
    "####...#",
    "..##..#.",
    "...#....",
  ],
  mute: [
    "...#....",
    "..##....",
    "####.#.#",
    "####..#.",
    "####..#.",
    "####.#.#",
    "..##....",
    "...#....",
  ],
  cloud: [
    "........",
    "...##...",
    "..####..",
    ".######.",
    "########",
    "########",
    "........",
    "........",
  ],
  rain: [
    "...##...",
    "..####..",
    ".######.",
    "########",
    "########",
    "........",
    "#..#..#.",
    ".#..#..#",
  ],
  snow: [
    "...##...",
    "..####..",
    ".######.",
    "########",
    "########",
    "........",
    ".#..#..#",
    "........",
  ],
  storm: [
    "...##...",
    "..####..",
    ".######.",
    "########",
    "########",
    "...##...",
    "..##....",
    "...#....",
  ],
  sun: [
    "...##...",
    ".#....#.",
    "..####..",
    "#.####.#",
    "#.####.#",
    "..####..",
    ".#....#.",
    "...##...",
  ],
  thermometer: [
    "..##....",
    "..##.##.",
    "..##....",
    "..##.##.",
    "..##....",
    ".####...",
    ".####...",
    "..##....",
  ],
};

type SignName = keyof typeof SIGNS;
export type IconName = SignName | ObjectName;

/** One path, each run of on pixels a rectangle */
const toPath = (rows: string[]) =>
  rows.flatMap((row, y) => Array.from(row.matchAll(/#+/g), (m) => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`)).join("");

const PATHS = Object.fromEntries(Object.entries(SIGNS).map(([name, rows]) => [name, toPath(rows)])) as Record<SignName, string>;

/**
 * One icon. A sign is `size` wide and an object twice that, since an object has
 * twice the pixels: 16 for a menu, 32 for the desktop. Only multiples of 16
 * keep every pixel square.
 */
export function PixelIcon({ name, size = 16 }: { name: IconName; size?: 16 | 32 }) {
  if (isObject(name))
    return (
      <svg viewBox="0 0 32 32" width={size * 2} height={size * 2} shapeRendering="crispEdges" aria-hidden focusable="false">
        {OBJECT_PATHS[name].map(([color, d]) => (
          <path key={color} fill={`var(--icon-${color})`} d={d} />
        ))}
      </svg>
    );
  return (
    <svg
      viewBox="0 0 8 8"
      width={size}
      height={size}
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
