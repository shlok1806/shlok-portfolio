import type { Rect, WindowState } from "@/hooks/useWindowManager";

/** Under this a window is not squeezed beside the icons: it lies over them */
const NARROWEST = 600;
/** Spots to try lie this far apart */
const STEP = 16;
/** Kept free between two windows, and between a window and the edge */
const MARGIN = 12;
/** Kept free above the bar, for the cat that lies on it (PAL_REACH in DeskPals.tsx) */
export const ABOVE_BAR = 52;
/** Kept free round a small window that lies in another one, and above it for that one's title bar */
const ROUND_SMALL = 8;
const ABOVE_SMALL = 48;

const touch = (a: Rect, b: Rect, gap = 0) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

const holds = (a: Rect, b: Rect) =>
  a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h;

/**
 * Where a new window goes, so that no half words of another one show beside it:
 * a spot of its own, as near the upper right as there is one. Without one, a
 * window that is small enough lies in the one in front at its own size, over
 * the start of its lines, so what shows beside it is the ends of long ones. A
 * larger one goes over the windows that are in its way and is at least as
 * large as they are. `left` is where the desktop icons end.
 */
export function freeSpot(size: { w: number; h: number }, open: WindowState[], area: Rect, left: number): Rect {
  // A window a little too wide to stand beside the icons is made narrower rather than laid over them
  const beside = area.x + area.w - left - MARGIN;
  const w = Math.min(size.w, area.w - 2 * MARGIN, beside >= NARROWEST ? beside : Infinity);
  const h = Math.min(size.h, area.h - MARGIN - ABOVE_BAR);
  const right = area.x + area.w - w - MARGIN;
  const top = area.y + MARGIN;

  for (let x = right; x >= left; x -= STEP) {
    for (let y = top; y <= area.y + area.h - h - ABOVE_BAR; y += STEP) {
      const spot = { x, y, w, h };
      if (!open.some((b) => touch(spot, b, MARGIN))) return spot;
    }
  }

  // A phone is too narrow for any spot, and there the window manager places the window itself
  if (!open.length) return { x: right, y: top, w, h };

  const front = within(open.reduce((a, b) => (b.z > a.z ? b : a)), area);
  const lying = { x: front.x + ROUND_SMALL, y: Math.min(front.y + front.h - ROUND_SMALL, area.y + area.h - ABOVE_BAR) - h, w, h };
  if (holds(front, lying) && lying.y >= front.y + ABOVE_SMALL && lying.x + w + ROUND_SMALL <= front.x + front.w) return lying;

  // Each window it would cut takes it further, and may bring it to the next one
  let spot = { x: right, y: top, w, h };
  for (;;) {
    const cut = open.map((b) => within(b, area)).find((b) => touch(spot, b) && !holds(spot, b));
    if (!cut) return spot;
    spot = around(spot, cut);
  }
}

/** What a game window has round its board: the frame's sides, then title bar and state line, and a row of keys */
const SIDES = 14;
const HEAD_AND_FOOT = 86;
const KEYS = 60;
/** Wide enough for the state line under the board */
const LINE = 480;

/**
 * The window of a game shaped to its board, at the upper right: the board at
 * the largest whole number of device pixels a unit that fits above the bar,
 * and no more window than it needs. `grow` is the desktop's own step up.
 */
export function boardSpot(
  board: { w: number; h: number; bezel: number; keys: boolean },
  area: Rect,
  dpr: number,
  grow: number,
): Rect {
  const chrome = (HEAD_AND_FOOT + (board.keys ? KEYS : 0)) * grow;
  const room = {
    w: area.w - 2 * MARGIN - SIDES - 2 * board.bezel,
    h: area.h - 2 * MARGIN - chrome - 2 * board.bezel,
  };
  const scale = Math.max(1, Math.floor(Math.min(room.w / board.w, room.h / board.h) * dpr)) / dpr;
  const w = Math.min(area.w - 2 * MARGIN, Math.max(LINE * grow, Math.ceil(board.w * scale) + 2 * board.bezel + SIDES));
  const h = Math.min(area.h - 2 * MARGIN, Math.ceil(board.h * scale) + 2 * board.bezel + chrome);
  return { x: area.x + area.w - w - MARGIN, y: area.y + MARGIN, w, h };
}

/** The least that a card leaves of the photo, and the least it is high: whoami, whole */
const CARD_FREE = 240;
const CARD_MIN = 368;
const CARD_MARGIN = 8;

/** A phone's card: a window across the screen and up to `h` high, at the head of the photo, over its sky */
export function cardSpot(h: number, area: Rect): Rect {
  const height = Math.min(h, Math.max(CARD_MIN, area.h - CARD_FREE));
  return {
    x: area.x + CARD_MARGIN,
    y: area.y + CARD_MARGIN,
    w: area.w - 2 * CARD_MARGIN,
    h: height,
  };
}

/** The part of a window that is on the desktop: it can be dragged half off */
function within(b: Rect, area: Rect): Rect {
  const x = Math.max(b.x, area.x);
  const y = Math.max(b.y, area.y);
  return {
    x,
    y,
    w: Math.min(b.x + b.w, area.x + area.w) - x,
    h: Math.min(b.y + b.h, area.y + area.h) - y,
  };
}

/** The smallest box that holds both */
function around(a: Rect, b: Rect): Rect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}
