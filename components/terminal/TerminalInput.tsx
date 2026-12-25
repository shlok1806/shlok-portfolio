"use client";

import { useRef, useEffect, useLayoutEffect } from "react";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { Prompt } from "./TerminalHistory";

interface Props {
  value: string;
  onChange: (val: string) => void;
  onSubmit: () => void;
  onArrowUp: () => void;
  onArrowDown: () => void;
  onTab: () => void;
  onKey: () => void;         // called on every keystroke (for sound)
  disabled?: boolean;
}

export function TerminalInput({
  value,
  onChange,
  onSubmit,
  onArrowUp,
  onArrowDown,
  onTab,
  onKey,
  disabled = false,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const touch = useCoarsePointer();

  /*
   * Keep focus on mount, but only where a keyboard is already on the desk.
   * iOS ignores a programmatic focus outside a gesture anyway, so on a phone
   * this only ever fought the tap that does work.
   */
  useEffect(() => {
    if (!disabled && !touch) inputRef.current?.focus({ preventScroll: true });
  }, [disabled, touch]);

  // History and Tab put the caret at the end but do not scroll the box to it
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (el && el.selectionEnd === value.length) el.scrollLeft = el.scrollWidth;
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp")   { e.preventDefault(); onArrowUp(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); onArrowDown(); return; }
    if (e.key === "Enter") { onSubmit(); return; }
    if (e.key === "Tab")   { e.preventDefault(); onTab(); return; }
    onKey();
  };

  if (disabled) return null;

  return (
    <div>
      <div
        // A finger gets 44 px, and the space above and below gives most of it back
        className="flex h-[1lh] cursor-text items-center coarse:-my-2 coarse:h-11"
        onClick={() => inputRef.current?.focus()}
      >
        <Prompt />

        <div className="min-w-0 flex-1">
          <input
            ref={inputRef}
            data-autofocus
            type="text"
            name="command"
            value={value}
            onChange={e => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            // Over 16px: under that, Safari zooms the page into a field it focuses
            className="block h-[1lh] w-full coarse:h-11 bg-transparent font-bold text-foreground caret-primary outline-none"
            inputMode="text"
            enterKeyHint="go"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-label="Terminal input"
          />
        </div>
      </div>

      {/*
        The keys a phone does not have.
        
        Command history lives on the up and down arrows and Enter runs the line,
        which between them is most of what makes this a shell rather than a
        search box - and a soft keyboard offers none of the three reliably. The
        run key is the important one: iOS labels its return key from
        enterKeyHint, but a visitor who has dismissed the keyboard to read the
        output has no way back to it without this row.
      */}
      {touch && (
        <div className="mt-3 flex items-center gap-2 text-ui">
          <PadKey label="Previous command" onPress={onArrowUp}>
            ↑
          </PadKey>
          <PadKey label="Next command" onPress={onArrowDown}>
            ↓
          </PadKey>
          <PadKey label="Run command" onPress={onSubmit} wide>
            run
          </PadKey>
        </div>
      )}
    </div>
  );
}

/**
 * One key on the touch row.
 *
 * onPointerDown with the default swallowed, not onClick: a tap that lands as a
 * click has already blurred the input by the time the handler runs, so the
 * keyboard slid away on every press of the history keys.
 */
function PadKey({
  label,
  onPress,
  wide,
  children,
}: {
  label: string;
  onPress: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        onPress();
      }}
      className={`bevel-out grid h-11 place-items-center bg-secondary leading-none text-secondary-foreground active:bevel-in ${
        wide ? "px-5" : "w-11"
      }`}
    >
      {children}
    </button>
  );
}
