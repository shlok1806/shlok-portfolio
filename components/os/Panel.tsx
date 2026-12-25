"use client";

import { useEffect, useRef } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MENU_APPS, appById } from "@/lib/os/registry";
import { PixelIcon } from "@/lib/os/icons";
import { playSfx } from "@/lib/sfx";
import { WALLPAPERS } from "@/lib/os/wallpapers";
import type { Preset } from "@/lib/theme/presets";
import { appShortcut, ariaShortcut, shortcutFor } from "@/lib/os/shortcuts";
import { useApplePlatform } from "@/hooks/useApplePlatform";
import { usePresets } from "@/hooks/useRemix";
import { useSpeaker } from "@/hooks/useSpeaker";
import type { WindowState } from "@/hooks/useWindowManager";
import { KeyHint } from "./KeyHint";
import { Swatch } from "./Swatch";
import { MusicWidget } from "./MusicWidget";
import { PanelClock } from "./applets/Xclock";
import { Weather } from "./applets/Weather";
import { Tray } from "./applets/Tray";

/**
 * The bar itself, not counting whatever the phone reserves below it: --bar-h
 * in app/globals.css, as a first guess until the desktop has measured it.
 */
export const PANEL_CHROME_H = 52;
export const PANEL_CHROME_H_TOUCH = 60;

interface Props {
  windows: WindowState[];
  focusedId: string | null;
  /** the bar, before the home-indicator strip is added underneath it */
  /** so the desktop can measure what the bar actually came out at */
  barRef?: React.Ref<HTMLDivElement>;
  touch: boolean;
  preset: Preset;
  mounted: boolean;
  soundOn: boolean;
  currentWallpaper: string;
  onLaunch: (appId: string) => void;
  onSelectWindow: (id: string) => void;
  onSelectPreset: (id: string) => void;
  onChooseWallpaper: (id: string) => void;
  onToggleSound: () => void;
  onSpotlight: () => void;
  /** a menu on the bar opened or closed; on a phone, Back closes an open one */
  onMenuOpenChange?: (open: boolean) => void;
}

export function Panel({
  windows,
  focusedId,
  barRef,
  touch,
  preset,
  mounted,
  soundOn,
  currentWallpaper,
  onLaunch,
  onSelectWindow,
  onSelectPreset,
  onChooseWallpaper,
  onToggleSound,
  onSpotlight,
  onMenuOpenChange,
}: Props) {
  const { audible, silence: onSilence } = useSpeaker(soundOn, onToggleSound);
  const apple = useApplePlatform();
  const presets = usePresets();
  const spotlight = shortcutFor("spotlight");
  /*
   * Spotlight opens once the menu has finished closing, not as the row is
   * picked. Opened straight away, its field took focus while the menu's focus
   * trap was still up, which pulled focus back into a menu that then vanished:
   * the dialog came up with nothing to type into.
   */
  const toSpotlight = useRef(false);

  // With more windows than the bar has room for, the key of the one in front is in sight
  useEffect(() => {
    if (focusedId) document.querySelector(`[data-win-id="${focusedId}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [focusedId]);

  /*
   * min-h rather than more padding, so every row is one height whatever is in
   * it, and a finger's is a whole target.
   */
  const item = `row gap-3 px-3 py-0 focus:bg-primary focus:text-primary-foreground ${touch ? "min-h-11" : "min-h-[34px]"}`;
  const heading = "px-3 pb-1 pt-2 text-note text-faint";
  const tickOpen = (open: boolean) => {
    onMenuOpenChange?.(open);
    if (open) playSfx("tick");
  };
  const tickRow = () => playSfx("tick");

  return (
    <div
      ref={barRef}
      // the pals live on this bar: app/globals.css puts their layer just above it
      data-pal-perch
      /*
       * The bar keeps its full height and grows downwards into the strip the
       * phone reserves for the home indicator, padding its contents back out of
       * it. Sitting on top of that strip instead would leave a band of wallpaper
       * under the taskbar; sitting in it without the padding put the clock and
       * the window list under the indicator, where a tap does nothing. The
       * height comes from CSS so a finger never sees a mouse-sized bar first.
       * The sides work the same way in landscape: the bevel runs edge to edge
       * and the controls are padded out from under the notch and the corners.
       */
      className="bar absolute inset-x-0 bottom-0 z-[80] flex h-[calc(var(--bar-h)+var(--safe-bottom))] select-none items-center gap-2 bg-secondary pb-[var(--safe-bottom)] pl-[calc(var(--safe-left)+8px)] pr-[calc(var(--safe-right)+8px)] text-ui text-secondary-foreground"
    >
      {/* Where the pals stand (DeskPals.tsx): over the bar's dark edge of 2px and the light line of 2px round their feet */}
      <div aria-hidden data-pal-ledge className="pointer-events-none absolute inset-x-0 -top-1.5 h-1" />

      {/* Applications menu. Radix supplies roving focus and escape handling;
          the twm look is all ours. */}
      <DropdownMenu onOpenChange={tickOpen}>
        <DropdownMenuTrigger asChild>
          {/*
            The word goes on a phone and the glyph stays. Spelled out it was
            118px of a 375px bar, and the three things competing for that bar -
            this, the window list and the deck - were taking 118, 126 and 128,
            so the list of open windows had a third of the room and showed two.
          */}
          <button
            aria-label={touch ? "Applications" : undefined}
            className={`bar-key bevel-thin bg-secondary font-bold active:bevel-in data-[state=open]:bg-primary data-[state=open]:text-primary-foreground ${
              touch ? "w-11 justify-center" : "pl-1 pr-3"
            }`}
          >
            <PixelIcon name="mark" size={16} />
            {!touch && "Applications"}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="top"
          align="start"
          sideOffset={8}
          /*
           * Not prevented: Radix puts focus back on the trigger straight after
           * this, before Spotlight has rendered, so the dialog finds it there
           * and hands it back there when it closes. Prevented, focus was left
           * on the menu item that had just been removed, and a keyboard went
           * back to the top of the document.
           */
          onCloseAutoFocus={() => {
            if (!toSpotlight.current) return;
            toSpotlight.current = false;
            onSpotlight();
          }}
          className="bevel-out sheet z-[85] max-h-[min(80dvh,var(--radix-dropdown-menu-content-available-height))] min-w-[270px] overflow-y-auto bg-secondary p-1.5 font-sans text-ui text-secondary-foreground"
        >
          {/*
            The same first entry as the root menu. On a phone every window is
            full-screen, so the wallpaper a long press opens the root menu on is
            rarely in sight, and this is the way in to Spotlight that is always
            there.
          */}
          <DropdownMenuItem
            onFocus={tickRow}
            onSelect={() => {
              toSpotlight.current = true;
            }}
            aria-keyshortcuts={!touch && spotlight ? ariaShortcut(spotlight.keys, apple) : undefined}
            className={item}
          >
            <span aria-hidden className="grid w-8 shrink-0 place-items-center">
              <PixelIcon name="search" size={16} />
            </span>
            Spotlight...
            {!touch && spotlight && <KeyHint keys={spotlight.keys} />}
          </DropdownMenuItem>
          <DropdownMenuSeparator className="bg-border" />
          {MENU_APPS.map((app) => {
            const key = appShortcut(app.id);
            return (
              <DropdownMenuItem
                key={app.id}
                onFocus={tickRow}
                onSelect={() => onLaunch(app.id)}
                aria-keyshortcuts={!touch && key ? ariaShortcut(key.keys, apple) : undefined}
                className={item}
              >
                <span aria-hidden className="grid w-8 shrink-0 place-items-center">
                  <PixelIcon name={app.icon} size={16} />
                </span>
                {app.title}
                {!touch && key && <KeyHint keys={key.keys} />}
              </DropdownMenuItem>
            );
          })}

          {/*
            On a phone the tube picker and the speaker move in here. Laid out
            side by side they and the clock took 330px of a 375px bar, which left
            45px for the window list - the one control on the panel that a phone
            visitor actually needs, since there is no other way back to a window
            once it is behind another one.
          */}
          {touch && (
            <>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuLabel className={heading}>
                Theme
              </DropdownMenuLabel>
              {presets.map((p) => (
                <DropdownMenuItem key={p.id} onFocus={tickRow} onSelect={() => onSelectPreset(p.id)} className={item}>
                  {/* In the same slot as the app icons above, so the names line up */}
                  <span aria-hidden className="grid w-8 shrink-0 place-items-center">
                    <Swatch color={p.swatch.primary} />
                  </span>
                  <span className="flex-1">{p.name}</span>
                  {mounted && p.id === preset.id && <PixelIcon name="check" size={16} />}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuLabel className={heading}>
                Background
              </DropdownMenuLabel>
              {WALLPAPERS.map((w) => (
                <DropdownMenuItem
                  key={w.id}
                  onFocus={tickRow}
                  onSelect={() => onChooseWallpaper(w.id)}
                  className={item}
                >
                  <span aria-hidden className="grid w-8 shrink-0 place-items-center">
                    {w.id === currentWallpaper && <PixelIcon name="check" size={16} />}
                  </span>
                  {w.name}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem onSelect={onSilence} className={item}>
                <span aria-hidden className="grid w-8 shrink-0 place-items-center">
                  <PixelIcon name={audible ? "sound" : "mute"} size={16} />
                </span>
                {audible ? "Mute" : "Unmute"}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Window list */}
      <div className="flex h-full min-w-0 flex-1 snap-x items-center gap-2 overflow-x-auto overflow-y-hidden px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {windows.map((w) => (
          <button
            key={w.id}
            data-win-id={w.id}
            onClick={() => onSelectWindow(w.id)}
            aria-label={w.minimized ? `${w.title}, minimized` : w.title}
            // On a phone a key is its icon alone, so each is whole; the window has its title at the top
            className={`bar-key w-11 snap-start justify-center text-left sm:w-auto sm:min-w-11 sm:max-w-[230px] sm:shrink sm:justify-start sm:pl-1.5 sm:pr-3 ${
              w.id === focusedId && !w.minimized
                ? "bevel-in bg-muted font-bold"
                : `bevel-thin bg-secondary ${w.minimized ? "text-muted-foreground" : ""}`
            }`}
          >
            <span aria-hidden className="shrink-0">
              <PixelIcon name={appById(w.appId)?.icon ?? "document"} size={16} />
            </span>
            <span className="hidden truncate sm:block">{w.title}</span>
          </button>
        ))}
      </div>

      {/*
        The weather leads the right-hand group. It is not there until there is
        a reading, and from here its arrival only takes room from the empty end
        of the window list: nothing else on the bar moves.
      */}
      {!touch && (
        <>
          <Weather />
          <Tray />
        </>
      )}

      <MusicWidget touch={touch} onOpen={() => onLaunch("audio")} />

      {/* Tube selector. On touch it lives in the Applications menu instead */}
      {!touch && (
        <DropdownMenu onOpenChange={tickOpen}>
          <DropdownMenuTrigger asChild>
            <button
              title="Change theme"
              className="bar-key bevel-thin bg-secondary px-2.5 data-[state=open]:bevel-in"
            >
              <Swatch color={preset.swatch.primary} />
              <span className="hidden lg:inline">{preset.name}</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="top"
            align="end"
            sideOffset={8}
            className="bevel-out sheet z-[85] min-w-[250px] bg-secondary p-1.5 font-sans text-ui text-secondary-foreground"
          >
            <DropdownMenuLabel className={heading}>
              Theme
            </DropdownMenuLabel>
            {presets.map((p) => (
              <DropdownMenuItem
                key={p.id}
                onFocus={tickRow}
                onSelect={() => onSelectPreset(p.id)}
                className={item}
              >
                <Swatch color={p.swatch.primary} />
                <span className="flex-1">{p.name}</span>
                <span className="text-note opacity-80">{p.code}</span>
                {mounted && p.id === preset.id && <PixelIcon name="check" size={16} />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {/*
        The speaker and the clock also come off the bar on a phone. The speaker
        moves into the Applications menu; the clock is simply dropped, because a
        phone is already showing one two centimetres above this line.
      */}
      {!touch && (
        <>
          <button
            onClick={() => {
              playSfx("button");
              onSilence();
            }}
            aria-pressed={audible}
            aria-label={audible ? "Mute" : "Unmute"}
            className="bar-key bevel-thin w-9 justify-center bg-secondary active:bevel-in"
          >
            <PixelIcon name={audible ? "sound" : "mute"} size={16} />
          </button>

          <PanelClock onOpen={() => onLaunch("xclock")} />
        </>
      )}
    </div>
  );
}
