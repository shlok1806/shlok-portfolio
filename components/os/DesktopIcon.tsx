"use client";

import { useCallback, useRef } from "react";
import { PixelIcon, type IconName } from "@/lib/os/icons";
import { readSafeArea, type Insets } from "@/lib/os/safeArea";
import type { IconPos } from "@/lib/os/iconLayout";

interface Props {
  id: string;
  title: string;
  icon: IconName;
  pos: IconPos;
  selected: boolean;
  touch: boolean;
  big: boolean;
  labelStyle: React.CSSProperties;
  panelHeight: number;
  onSelect: () => void;
  onLaunch: () => void;
  /** takes a drop and returns where the icon came to rest */
  onMove: (pos: IconPos) => IconPos;
}

const DRAG_THRESHOLD = 4;
/*
 * An icon's box, the vertical pitch of the default grid, the height one more
 * line of label adds (the note step's line) and the label's type size. Two
 * columns of the usual one fit a 320px phone.
 */
export const iconBox = (big: boolean) =>
  big ? { w: 170, h: 138, pitch: 148, line: 28, font: 18.75 } : { w: 136, h: 100, pitch: 106, line: 22, font: 15 };

let measure: CanvasRenderingContext2D | null | undefined;

/**
 * How many lines a label sets on. The grid's pitch leaves room for one, so a name
 * that wraps needs the icons under it moved down,
 * or its second line sits on the next icon.
 */
export function labelLines(title: string, big: boolean): number {
  if (typeof document === "undefined") return 1;
  measure ??= document.createElement("canvas").getContext("2d");
  if (!measure) return 1;
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-ui").trim() || "sans-serif";
  const { w, font } = iconBox(big);
  measure.font = `${font}px ${family}`;
  // the label's room inside the button's and its own padding
  return Math.max(1, Math.ceil(measure.measureText(title).width / (w - 24)));
}

/** an icon lands on this grid when dropped, the way X11 desktops arranged them */
const SNAP = 8;

interface Drag {
  startX: number;
  startY: number;
  ox: number;
  oy: number;
  moved: boolean;
  /** where the icon is now, while it moves */
  x: number;
  y: number;
  /** an icon dropped under the notch could never be picked up again */
  safe: Insets;
  off: () => void;
}

/**
 * One desktop icon: a pixel object with its name on a plate under it,
 * draggable, remembered.
 *
 * During a drag the icon moves by a transform, on a layer of its own and with
 * no filter on the moving box: moving `left` and `top` under a filter left torn
 * copies of it all over the desktop in Safari. The position is written straight
 * to the element and handed to React only on release, so a drag never round-trips through a render. The
 * three window listeners a drag needs are registered when it starts and torn
 * down when it ends, rather than living for the icon's whole life.
 */
export function DesktopIcon({
  id,
  title,
  icon,
  pos,
  selected,
  touch,
  big,
  labelStyle,
  panelHeight,
  onSelect,
  onLaunch,
  onMove,
}: Props) {
  const box = iconBox(big);
  const ref = useRef<HTMLLIElement>(null);
  const drag = useRef<Drag | null>(null);

  const end = useCallback(() => {
    const el = ref.current;
    const g = drag.current;
    if (!el || !g) return;
    g.off();
    drag.current = null;
    el.removeAttribute("data-dragging");
    if (!g.moved) return;
    // Snap to the grid, then let React own the position again
    const { top, right, left } = g.safe;
    const maxX = window.innerWidth - right - box.w;
    const maxY = window.innerHeight - panelHeight - box.h;
    const x = Math.min(Math.max(Math.round(g.x / SNAP) * SNAP, left), Math.max(left, maxX));
    const y = Math.min(Math.max(Math.round(g.y / SNAP) * SNAP, top), Math.max(top, maxY));
    const spot = onMove({ x, y });
    // Set here too: React leaves the style alone when the spot is the one it last drew
    el.style.transform = "";
    el.style.left = `${spot.x}px`;
    el.style.top = `${spot.y}px`;
    el.style.animation = "icon-settle 80ms steps(2)";
  }, [onMove, panelHeight, box.w, box.h]);

  const start = useCallback(
    (e: React.PointerEvent) => {
      e.stopPropagation();
      const el = ref.current;
      if (!el) return;

      const onMoveEvt = (ev: PointerEvent) => {
        const g = drag.current;
        if (!g) return;
        const dx = ev.clientX - g.startX;
        const dy = ev.clientY - g.startY;
        if (!g.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        if (!g.moved) {
          g.moved = true;
          el.setAttribute("data-dragging", "");
          el.style.animation = "";
        }
        ev.preventDefault();
        const { top, right, left } = g.safe;
        const maxX = window.innerWidth - right - box.w;
        const maxY = window.innerHeight - panelHeight - box.h;
        g.x = Math.min(Math.max(g.ox + dx, left), Math.max(left, maxX));
        g.y = Math.min(Math.max(g.oy + dy, top), Math.max(top, maxY));
        el.style.transform = `translate3d(${g.x - g.ox}px, ${g.y - g.oy}px, 0)`;
      };

      window.addEventListener("pointermove", onMoveEvt, { passive: false });
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
      drag.current = {
        startX: e.clientX,
        startY: e.clientY,
        ox: el.offsetLeft,
        oy: el.offsetTop,
        x: el.offsetLeft,
        y: el.offsetTop,
        moved: false,
        safe: readSafeArea(),
        off: () => {
          window.removeEventListener("pointermove", onMoveEvt);
          window.removeEventListener("pointerup", end);
          window.removeEventListener("pointercancel", end);
        },
      };
    },
    [end, panelHeight, box.w, box.h],
  );

  return (
    <li
      ref={ref}
      // select-none so a long press drags the icon rather than selecting its label
      data-icon-id={id}
      className="absolute z-[1] select-none data-[dragging]:z-[2] data-[dragging]:will-change-transform"
      // touch-action:none for the same reason the title bar sets it: a pan the
      // browser has claimed cannot be handed back from a pointermove handler
      style={{ left: pos.x, top: pos.y, width: box.w, touchAction: "none" }}
      onPointerDown={start}
    >
      <button
        // A drag ends on the icon, so suppress the click it would otherwise fire
        onClick={() => {
          if (drag.current?.moved) return;
          if (touch) onLaunch();
          else onSelect();
        }}
        onDoubleClick={() => onLaunch()}
        onKeyDown={(e) => e.key === "Enter" && onLaunch()}
        aria-label={`Open ${title}`}
        aria-pressed={selected}
        className="group flex w-full cursor-default flex-col items-center gap-1.5 px-1 py-1 text-center text-note focus:outline-none"
      >
        {/* the 32 by 32 drawing at exactly 2x, or 3x on a big screen */}
        <span className={`group-active:translate-y-0.5 ${big ? "[&>svg]:size-[96px]" : ""}`}>
          <PixelIcon name={icon} size={32} />
        </span>
        <span
          className={`max-w-full break-words px-1.5 group-hover:underline group-focus-visible:outline group-focus-visible:outline-[3px] group-focus-visible:outline-offset-1 group-focus-visible:outline-[hsl(var(--sun))] ${
            selected ? "bg-primary text-primary-foreground" : ""
          }`}
          style={selected ? undefined : labelStyle}
        >
          {title}
        </span>
      </button>
    </li>
  );
}
