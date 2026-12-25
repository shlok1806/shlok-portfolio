"use client";

import { useEffect, useRef, useState } from "react";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { useGameRunner } from "@/hooks/useGameRunner";
import { swipeDir } from "@/lib/games/swipeDir";
import type { Btn, GameDef } from "@/lib/games/types";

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
  press,
  release,
}: {
  btn: Btn;
  label: string;
  wide?: boolean;
  press: (b: Btn) => void;
  release: (b: Btn) => void;
}) {
  return (
    <button
      aria-label={label}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault();
        press(btn);
      }}
      onPointerUp={() => release(btn)}
      onPointerLeave={() => release(btn)}
      onPointerCancel={() => release(btn)}
      style={{ touchAction: "none" }}
      className={`bevel-out grid h-11 select-none place-items-center bg-secondary text-ui text-secondary-foreground active:bevel-in ${
        wide ? "flex-1" : "w-12"
      }`}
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
  } = useGameRunner(def);

  const touch = useCoarsePointer();

  // The window opens focused, so the game should be ready for the first key
  useEffect(() => {
    hostRef.current?.focus();
  }, [hostRef]);

  // Where a touch finger went down on the board, for 2048 swipes
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);

  const Key = (p: { btn: Btn; label: string; wide?: boolean }) => (
    <PadKey {...p} press={press} release={release} />
  );


  return (
    <div className="flex h-full flex-col bg-card">
      <div
        ref={hostRef}
        tabIndex={0}
        data-autofocus
        role="application"
        aria-label={`${def.title} - ${def.blurb}`}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={onBlur}
        onPointerDown={(e) => {
          hostRef.current?.focus();
          // A one-button game is played by clicking the field itself
          if (def.pad === "tap" && state === "playing") press("a");
          if (def.id === "2048" && e.pointerType === "touch")
            swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const s = swipe.current;
          swipe.current = null;
          if (!s || s.id !== e.pointerId || state !== "playing") return;
          const dir = swipeDir(e.clientX - s.x, e.clientY - s.y);
          if (dir) {
            press(dir);
            release(dir);
          }
        }}
        onPointerCancel={() => {
          swipe.current = null;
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
                {state === "over" && "Game over"}
              </p>

              {state === "idle" && (
                <p className="mt-2 text-ui text-muted-foreground">{def.blurb}</p>
              )}

              {state === "over" && (
                <p className="mt-2 text-ui text-muted-foreground">
                  You scored <b className="text-secondary-foreground">{score}</b>
                  {score >= best && score > 0 ? " - a new record." : `. Best is ${best}.`}
                </p>
              )}

              {!touch && (
                <p className="mt-2 text-ui text-faint">{def.controls}</p>
              )}

              <button
                onPointerDown={(e) => e.preventDefault()}
                onClick={advance}
                className="bevel-out mt-3 inline-grid h-9 place-items-center bg-secondary px-5 text-ui font-bold coarse:h-11 text-secondary-foreground active:bevel-in"
              >
                {state === "paused" ? "Resume" : state === "over" ? "Play again" : "Start"}
              </button>
            </div>
          </div>
        )}
      </div>

      {touch && (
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

          {def.pad === "ud" && (
            <>
              <div className="flex flex-col gap-1">
                <Key btn="up" label="↑" />
                <Key btn="down" label="↓" />
              </div>
              <div className="ml-auto flex w-[104px]">
                <Key btn="a" label="SERVE" wide />
              </div>
            </>
          )}

          {def.pad === "lr" && (
            <>
              <Key btn="left" label="←" />
              <Key btn="right" label="→" />
              <div className="ml-auto flex w-[104px]">
                <Key btn="a" label="SERVE" wide />
              </div>
            </>
          )}

          {def.pad === "tap" && <Key btn="a" label="FLAP" wide />}
        </div>
      )}

      {/* Tabular throughout: the score, and the HUD beside it, change every few frames */}
      <div className="flex shrink-0 items-center gap-3 border-t border-border bg-secondary px-3 py-1.5 text-ui tabular-nums text-muted-foreground coarse:py-1.5">
        <span className="shrink-0 text-secondary-foreground">
          SCORE <b>{digits(score)}</b>
        </span>
        {!touch && <span className="shrink-0">HI {digits(best)}</span>}
        <span className={def.id === "2048" ? "truncate [@media(max-width:359px)]:hidden" : "truncate"}>{hud}</span>
        {touch ? (
          /*
            Pause and restart were P and R and nothing else, and the line that
            says so is hidden below 640px - so on a phone a game in progress
            could only be stopped by closing the window, and a finished one
            could only be replayed the same way.
          */
          <div className="ml-auto flex shrink-0 gap-1">
            <Chip label={state === "paused" ? "Resume" : "Pause"} onPress={togglePause} />
            <Chip label="Restart" onPress={start} />
          </div>
        ) : (
          <span className="ml-auto hidden shrink-0 text-faint sm:inline">P pause · R restart</span>
        )}
      </div>
    </div>
  );
}
