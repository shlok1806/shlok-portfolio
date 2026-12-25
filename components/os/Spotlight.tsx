"use client";
// Adapted from opensourceui.in components/docks/spotlight-bar.tsx (MIT). See THIRD_PARTY_NOTICES.md.

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PixelIcon } from "@/lib/os/icons";
import {
  itemKey,
  loadRecent,
  remember,
  saveRecent,
  spotlightSections,
  type SpotlightItem,
} from "@/lib/os/spotlight";
import { ariaShortcut } from "@/lib/os/shortcuts";
import { playSfx } from "@/lib/sfx";
import { useApplePlatform } from "@/hooks/useApplePlatform";
import { KeyHint } from "./KeyHint";
import { Swatch } from "./Swatch";

interface Props {
  items: SpotlightItem[];
  touch: boolean;
  onRun: (item: SpotlightItem) => void;
  onClose: () => void;
}

/**
 * Spotlight: a sheet made like the windows, near the top of the
 * screen, with a field and a list. It runs commands as well as opening
 * things, and the list has the same faint headings as the menus.
 */
export function Spotlight({ items, touch, onRun, onClose }: Props) {
  const inputId = useId();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const apple = useApplePlatform();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  // Only ever mounted by a key or a click, never on the server, so storage is safe to read here
  const [recent] = useState(loadRecent);
  const sections = useMemo(() => spotlightSections(items, query, recent), [items, query, recent]);
  const results = useMemo(() => sections.flatMap((s) => s.items), [sections]);
  const current = results[Math.min(active, results.length - 1)];
  const optionId = (item: SpotlightItem) => `${listId}-${item.kind}-${item.id}`;

  useEffect(() => {
    playSfx("tick");
    inputRef.current?.focus();
  }, []);

  /*
   * Hand focus back on the way out. Ctrl+K is a chord so that it works from
   * inside the shell, and an Escape that left the prompt with no focus meant
   * clicking back into it before the next command. A window opened from here
   * takes focus for itself when it lands, which is after this.
   */
  useLayoutEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    return () => {
      if (dialog?.contains(document.activeElement) && before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  /*
   * With nothing typed the list is longer than the box. A highlight walked
   * past the bottom by the arrow keys is scrolled to; one under the mouse is
   * already in view, and scrolling it would move the row out from under the
   * pointer.
   */
  const follow = useRef(false);

  /*
   * The list stops where the keyboard starts. iOS draws its soft keyboard over
   * the page without resizing it, so dvh does not shrink: the bottom half of a
   * 56dvh list sat under the keys, and the last commands could only be reached
   * by dismissing the keyboard first. The visual viewport is the part of the
   * page still showing; on a desktop it is the whole window and this changes
   * nothing.
   */
  const [room, setRoom] = useState<number | null>(null);
  useLayoutEffect(() => {
    const vv = window.visualViewport;
    const list = listRef.current;
    if (!vv || !list) return;
    const fit = () => setRoom(Math.max(120, Math.floor(vv.offsetTop + vv.height - list.getBoundingClientRect().top - 8)));
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
    };
  }, []);

  useEffect(() => {
    if (!follow.current || !current) return;
    follow.current = false;
    document.getElementById(optionId(current))?.scrollIntoView?.({ block: "nearest" });
  });

  const move = (step: number) => {
    if (results.length === 0) return;
    playSfx("tick");
    follow.current = true;
    setActive((i) => (Math.min(i, results.length - 1) + step + results.length) % results.length);
  };

  const run = (item: SpotlightItem | undefined) => {
    if (!item) return;
    saveRecent(remember(recent, itemKey(item)));
    onRun(item);
    onClose();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || (e.key === "Tab" && !e.shiftKey)) {
      e.preventDefault();
      move(1);
    } else if (e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey)) {
      e.preventDefault();
      move(-1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(current);
    } else if (e.key === "Escape") {
      // preventDefault, or the desktop reads the same Escape and closes a window
      e.preventDefault();
      onClose();
    }
  };

  return (
    <>
      {/* Anything outside the dialog dismisses it. No scrim: twm never dimmed the root window. */}
      <div aria-hidden className="absolute inset-0 z-[86]" onPointerDown={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-label="Spotlight"
        data-slot="spotlight"
        onPointerDown={(e) => e.stopPropagation()}
        className="bevel-out sheet absolute left-1/2 top-[max(12%,calc(var(--safe-top)+8px))] z-[87] w-[min(640px,calc(100vw-24px-var(--safe-left)-var(--safe-right)))] -translate-x-1/2 bg-secondary p-2 text-ui text-secondary-foreground"
      >
        <div className="bevel-in flex items-center gap-3 bg-card px-2 text-card-foreground">
          <PixelIcon name="search" size={16} />
          <label htmlFor={inputId} className="sr-only">
            Run a command, or search apps, projects, games, backgrounds and tubes
          </label>
          <input
            ref={inputRef}
            id={inputId}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              listRef.current?.scrollTo?.({ top: 0 });
            }}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-activedescendant={current ? optionId(current) : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            // Short enough for a 320px phone; the list underneath says what there is
            placeholder="Open or run anything"
            className="h-12 min-w-0 flex-1 bg-transparent text-lead outline-none placeholder:text-faint"
          />
        </div>

        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Results"
          className="mt-1.5 max-h-[min(56dvh,428px)] overflow-y-auto"
          style={room === null ? undefined : { maxHeight: `min(56dvh, 440px, ${room}px)` }}
        >
          {results.length === 0 && (
            <p className="px-3 py-2 text-muted-foreground">
              {query.trim() ? `Nothing matches "${query.trim()}"` : "Nothing to show"}
            </p>
          )}
          {sections.map((section) => (
            <div key={section.title} role="group" aria-labelledby={`${listId}-${section.title}`}>
              <p
                id={`${listId}-${section.title}`}
                role="presentation"
                className="px-3 pb-1 pt-2 text-note text-faint"
              >
                {section.title}
              </p>
              {section.items.map((item) => {
                const i = results.indexOf(item);
                const isActive = item === current;
                return (
                  <div
                    key={itemKey(item)}
                    id={optionId(item)}
                    role="option"
                    aria-selected={isActive}
                    aria-keyshortcuts={item.keys && !touch ? ariaShortcut(item.keys, apple) : undefined}
                    data-slot="spotlight-option"
                    /*
                     * Moves, not enters. The browser sends an enter to a row
                     * that appears under a resting mouse, so a dialog opened
                     * from the keyboard came up with whatever row was under the
                     * pointer highlighted, and Enter ran that instead of the
                     * top one.
                     */
                    onPointerMove={(e) => {
                      if (e.pointerType === "mouse" && !isActive) setActive(i);
                    }}
                    onClick={() => run(item)}
                    className={`row flex cursor-default items-center gap-3 px-3 ${touch ? "min-h-11" : "min-h-9"} ${
                      isActive ? "bg-primary text-primary-foreground" : ""
                    }`}
                  >
                    <span aria-hidden className="grid w-8 shrink-0 place-items-center">
                      {item.swatch ? (
                        <Swatch color={item.swatch} />
                      ) : (
                        <PixelIcon name={item.icon} size={16} />
                      )}
                    </span>
                    {/*
                      The name keeps its width and the hint gives way. A 0 basis
                      here left the name whatever the hint did not take, and on a
                      phone "Copy email address" came out as "Copy em..." beside
                      the address in full.
                    */}
                    <span className="max-w-full shrink-0 grow truncate">{item.label}</span>
                    {item.keys && !touch ? (
                      <KeyHint keys={item.keys} />
                    ) : (
                      item.hint && (
                        <span className={`min-w-0 shrink truncate text-note ${isActive ? "opacity-80" : "text-faint"}`}>
                          {item.hint}
                        </span>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {!touch && (
          <p className="mt-1.5 border-t border-border px-3 pb-0.5 pt-2 text-note text-faint">
            ↑↓ move&nbsp;· Enter run&nbsp;· Esc close
          </p>
        )}
      </div>
    </>
  );
}
