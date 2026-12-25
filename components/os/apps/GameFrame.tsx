"use client";

import { useEffect, useRef, useState } from "react";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { useGameRunner } from "@/hooks/useGameRunner";
import { swipeDir } from "@/lib/games/swipeDir";
import type { Btn, GameDef, PointerKind } from "@/lib/games/types";

/*
 * Both of these live at module scope on purpose. Declared inside GameFrame they
 * were a new component type on every render, so React threw the old ones away
 * and built fresh DOM each time - which for a control you are holding down mid
 * game means the pointer it was tracking belongs to an element that no longer
 * exists.
 *
 * onPointerDown with the default swallowed: a click would pull focus out of the
 * play area, and the runner pauses on blur, so Resume would have paused the game
 * again on the way back.
 */
function PadKey({
  btn,
  label,
  wide,
  toggle,
  onToggle,
  press,
  release,
}: {
  btn?: Btn;
  label: string;
  wide?: boolean;
  /** a flag-pad toggle: shown pressed and announced with aria-pressed */
  toggle?: boolean;
  onToggle?: () => void;
  press?: (b: Btn) => void;
  release?: (b: Btn) => void;
}) {
  return (
    <button
      aria-label={label}
      aria-pressed={toggle}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault();
        if (btn) press?.(btn);
        else onToggle?.();
      }}
      onPointerUp={() => btn && release?.(btn)}
      onPointerLeave={() => btn && release?.(btn)}
      onPointerCancel={() => btn && release?.(btn)}
      style={{ touchAction: "none" }}
      className={`grid h-11 select-none place-items-center bg-secondary text-ui text-secondary-foreground active:bevel-in ${
        toggle ? "bevel-in" : "bevel-out"
      } ${wide ? "flex-1" : "w-12"}`}
    >
      {label}
    </button>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <button
      onPointerDown={(e) => {
        e.preventDefault();
        onPress();
      }}
      className="bevel-out grid h-11 select-none place-items-center bg-secondary px-3 text-ui text-secondary-foreground active:bevel-in"
    >
      {label}
    </button>
  );
}

const digits = (n: number) => String(Math.max(0, Math.floor(n))).padStart(5, "0");

/**
 * The cabinet: canvas, overlay, on-screen controls and a state line.
 *
 * Everything that can take a click deliberately swallows the pointer default so
 * focus never leaves the play area - a game that stops answering the keyboard
 * because a button stole focus is the classic way to get this wrong.
 */
export function GameFrame({ def }: { def: GameDef }) {
  const {
    state,
    score,
    best,
    hud,
    say,
    endLine,
    hostRef,
    canvasRef,
    advance,
    start,
    togglePause,
    press,
    release,
    onKeyDown,
    onKeyUp,
    onBlur,
    toField,
    tapGame,
    dragGame,
  } = useGameRunner(def);

  const touch = useCoarsePointer();

  // The window opens focused, so the game should be ready for the first key
  useEffect(() => {
    hostRef.current?.focus();
  }, [hostRef]);

  // Where a touch finger went down on the board, for 2048 swipes
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);

  const mines = def.id === "mines";
  // The touch pad's FLAG toggle: while on, a tap on the board flags
  const [flagMode, setFlagMode] = useState(false);
  // What last went down on the board of mines, so contextmenu can tell mouse from touch
  const down = useRef<{ pointerType: string; button: number; x: number; y: number } | null>(null);
  // A finger on the board: where it went down, and whether a hold already flagged (mines only)
  const finger = useRef<{ id: number; x: number; y: number; done: boolean } | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearHold = () => {
    if (hold.current !== null) clearTimeout(hold.current);
    hold.current = null;
  };
  useEffect(() => clearHold, []);
  // Leaving mines, or a new run (Restart, R, Play again), starts with the toggle off
  const resetFlags = () => {
    setFlagMode(false);
    clearHold();
    finger.current = null;
    down.current = null;
  };
  useEffect(resetFlags, [state, def.id]);
  const restart = () => {
    resetFlags();
    start();
  };

  // A game with `tap` (mines, memory) is played by clicking or touching the field itself
  const tappable = tapGame() !== null;
  const fieldTap = (clientX: number, clientY: number, flag: boolean) => {
    const at = toField(clientX, clientY);
    if (at) tapGame()?.tap(at[0], at[1], flag);
  };

  // A game with `pointer` (solitaire) follows the press from start to end, off its edges too
  const drag = (kind: PointerKind, clientX: number, clientY: number) => {
    const at = toField(clientX, clientY);
    if (at) dragGame()?.pointer(kind, at[0], at[1]);
  };

  const Key = (p: { btn: Btn; label: string; wide?: boolean }) => (
    <PadKey {...p} press={press} release={release} />
  );

  // The hud trims under 360px where it would push the state line over
  const hudClass = def.id === "2048" || mines || def.id === "memory" || def.id === "tower" || def.id === "solitaire" ? "truncate [@media(max-width:359px)]:hidden" : "truncate";
  const lowest = Boolean(def.lowest);
  const record = lowest ? score <= best : score >= best && score > 0;


  return (
    <div className="flex h-full flex-col bg-card">
      <div
        ref={hostRef}
        tabIndex={0}
        data-autofocus
        role="application"
        aria-label={`${def.title} - ${def.blurb}`}
        onKeyDown={(e) => {
          if (e.code === "KeyR" || e.key?.toLowerCase() === "r") resetFlags();
          onKeyDown(e);
        }}
        onKeyUp={onKeyUp}
        onBlur={onBlur}
        onContextMenu={(e) => {
          if (!mines) return;
          // stop the desktop's own root menu in every state
          e.preventDefault();
          e.stopPropagation();
          if (state !== "playing") return;
          // Right click flags; on touch, a long press already did and the
          // browser's own long-press menu is only being stopped here
          const d = down.current;
          down.current = null;
          if (d?.pointerType === "touch") return;
          fieldTap(e.clientX, e.clientY, true);
        }}
        onPointerDown={(e) => {
          hostRef.current?.focus();
          if (dragGame() && e.button === 0 && state === "playing") {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag("down", e.clientX, e.clientY);
          }
          // A one-button game is played by clicking the field itself
          if (def.pad === "tap" && state === "playing") press("a");
          if (def.id === "2048" && e.pointerType === "touch")
            swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          if (mines) down.current = { pointerType: e.pointerType, button: e.button, x: e.clientX, y: e.clientY };
          if (tappable && e.pointerType === "touch" && state === "playing") {
            const f = { id: e.pointerId, x: e.clientX, y: e.clientY, done: false };
            finger.current = f;
            if (mines) {
              clearHold();
              hold.current = setTimeout(() => {
                hold.current = null;
                if (finger.current !== f) return;
                f.done = true;
                fieldTap(e.clientX, e.clientY, true);
              }, 500);
            }
          }
        }}
        onPointerMove={(e) => {
          if (dragGame() && e.currentTarget.hasPointerCapture(e.pointerId)) drag("move", e.clientX, e.clientY);
          const f = finger.current;
          if (!f || f.id !== e.pointerId || f.done) return;
          if (Math.abs(e.clientX - f.x) > 10 || Math.abs(e.clientY - f.y) > 10) {
            clearHold();
            finger.current = null;
          }
        }}
        onPointerUp={(e) => {
          if (e.button === 0) drag("up", e.clientX, e.clientY);
          const s = swipe.current;
          swipe.current = null;
          if (s && s.id === e.pointerId && state === "playing") {
            const dir = swipeDir(e.clientX - s.x, e.clientY - s.y);
            if (dir) {
              press(dir);
              release(dir);
            }
          }
          const f = finger.current;
          if (f && f.id === e.pointerId) {
            finger.current = null;
            clearHold();
            // A tap opens (or flags, with the pad on); a long press already did
            if (!f.done && state === "playing") fieldTap(e.clientX, e.clientY, flagMode);
            return;
          }
          // Mouse or pen left button opens; right button is the context menu's job
          if (tappable && e.pointerType !== "touch" && e.button === 0 && state === "playing")
            fieldTap(e.clientX, e.clientY, false);
        }}
        onPointerCancel={(e) => {
          drag("cancel", e.clientX, e.clientY);
          swipe.current = null;
          if (finger.current?.id === e.pointerId) {
            finger.current = null;
            clearHold();
          }
        }}
        style={{ touchAction: "none" }}
        className="relative min-h-0 flex-1 focus:outline-none"
      >
        <canvas ref={canvasRef} className="block h-full w-full" />

        {state !== "playing" && (
          <div
            className="absolute inset-0 grid place-items-center p-3"
            style={{ background: "hsl(var(--card) / 0.82)" }}
          >
            <div
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              className="bevel-out w-full max-w-[330px] bg-secondary px-5 py-4 text-center text-secondary-foreground"
            >
              <p className="text-head font-bold text-accent-ink glow">
                {state === "idle" && def.title}
                {state === "paused" && "Paused"}
                {state === "over" && endLine}
              </p>

              {state === "idle" && (
                <p className="mt-2 text-ui text-muted-foreground">{def.blurb}</p>
              )}

              {state === "over" && (
                <p className="mt-2 text-ui text-muted-foreground">
                  {lowest ? "Done in " : "You scored "}
                  <b className="text-secondary-foreground">{score}</b>
                  {lowest && " tries"}
                  {record ? ` - a new ${lowest ? "best" : "record"}.` : `. Best is ${best}.`}
                </p>
              )}

              {!touch && (
                <p className="mt-2 text-ui text-faint">{def.controls}</p>
              )}

              <button
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (state !== "paused") resetFlags();
                  advance();
                }}
                className="bevel-out mt-3 inline-grid h-9 place-items-center bg-secondary px-5 text-ui font-bold coarse:h-11 text-secondary-foreground active:bevel-in"
              >
                {state === "paused" ? "Resume" : state === "over" ? "Play again" : "Start"}
              </button>
            </div>
          </div>
        )}
      </div>

      {((touch && def.pad !== "none") || def.pad === "cards") && (
        <div className="flex shrink-0 items-center gap-2 border-t border-border bg-secondary px-2 py-2">
          {def.pad === "dpad" && (
            <>
              <div className="flex gap-1">
                <Key btn="left" label="←" />
                <div className="flex flex-col gap-1">
                  <Key btn="up" label="↑" />
                  <Key btn="down" label="↓" />
                </div>
                <Key btn="right" label="→" />
              </div>
              <div className="ml-auto flex w-[104px]">
                {def.id === "2048" ? (
                  <Key btn="b" label="UNDO" wide />
                ) : (
                  <Key btn="a" label="GO" wide />
                )}
              </div>
            </>
          )}

          {def.pad === "tap" && <Key btn="a" label="DROP" wide />}

          {def.pad === "cards" && (
            <div className="ml-auto flex w-[216px] gap-2">
              <Key btn="b" label="UNDO" wide />
              <Key btn="hint" label="HINT" wide />
            </div>
          )}

          {def.pad === "flag" && (
            <div className="ml-auto flex w-[104px]">
              <PadKey
                label="FLAG"
                wide
                toggle={flagMode}
                onToggle={() => setFlagMode((f) => !f)}
              />
            </div>
          )}
        </div>
      )}

      {/* Tabular throughout: the score, and the HUD beside it, change every few frames */}
      <div className="flex shrink-0 items-center gap-3 border-t border-border bg-secondary px-3 py-1.5 text-ui tabular-nums text-muted-foreground coarse:py-1.5">
        <span className="shrink-0 text-secondary-foreground">
          {lowest ? "TRIES" : "SCORE"} <b>{lowest ? score : digits(score)}</b>
        </span>
        {!touch &&
          (lowest ? (
            <span className="shrink-0">BEST {best > 0 ? best : "-"}</span>
          ) : (
            <span className="shrink-0">HI {digits(best)}</span>
          ))}
        <span className={hudClass}>{hud}</span>
        {touch ? (
          /*
            Pause and restart were P and R and nothing else, and the line that
            says so is hidden below 640px - so on a phone a game in progress
            could only be stopped by closing the window, and a finished one
            could only be replayed the same way.
          */
          <div className="ml-auto flex shrink-0 gap-1">
            <Chip label={state === "paused" ? "Resume" : "Pause"} onPress={togglePause} />
            <Chip label="Restart" onPress={restart} />
          </div>
        ) : (
          <span className="ml-auto hidden shrink-0 text-faint sm:inline">P pause · R restart</span>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {say}
      </p>
    </div>
  );
}
