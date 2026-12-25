"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBackDismiss } from "@/hooks/useBackDismiss";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { useRemix } from "@/hooks/useRemix";
import { PRESETS } from "@/lib/theme/presets";
import { useSafeArea } from "@/hooks/useSafeArea";
import { useSpeaker } from "@/hooks/useSpeaker";
import {
  SMALL_W,
  desktopArea,
  useWindowManager,
  type OpenOptions,
  type Transition,
  type WindowState,
} from "@/hooks/useWindowManager";
import { zoom, type Rect } from "@/lib/os/zoom";
import { prefersReducedMotion } from "@/hooks/useReducedMotion";
import { armAudio, playSfx } from "@/lib/sfx";
import { APPS, DESKTOP_APPS, MENU_APPS, appById } from "@/lib/os/registry";
import { LINKS, PROJECTS } from "@/lib/content";
import { gameById, GAMES } from "@/lib/games/registry";
import { notify } from "@/lib/os/notify";
import { NO_REACH, cornerReach } from "@/lib/os/cornerReach";
import { layoutIcons, nearestFree, type IconPos } from "@/lib/os/iconLayout";
import { boardSpot, freeSpot } from "@/lib/os/freeSpot";
import { copyText } from "@/lib/os/clipboard";
import { saveFile } from "@/lib/os/download";
import { event } from "@/lib/analytics";
import { spotlightItems, type CommandId, type SpotlightItem } from "@/lib/os/spotlight";
import { WALLPAPERS, shownWallpaper, wallpaperStyle } from "@/lib/os/wallpapers";
import { Spotlight } from "./Spotlight";
import { NOTICE_REACH, NotificationTray } from "./Notifications";
import { MacBoot, type BootEnd } from "./MacBoot";
import { DesktopIcon, iconBox, labelLines } from "./DesktopIcon";
import { BIG_H, BIG_SCALE, BIG_W, isBigScreen } from "@/lib/os/bigScreen";
import { RootMenu } from "./RootMenu";
import { Screensaver } from "./Screensaver";
import { Window } from "./Window";
import { Panel, PANEL_CHROME_H, PANEL_CHROME_H_TOUCH } from "./Panel";
import { PlasmaWallpaper } from "./PlasmaWallpaper";
import { ZoomOutline } from "./ZoomOutline";
import { CrtPowerOn } from "./CrtPowerOn";
import { DeskPals, PAL_REACH } from "./DeskPals";

const EMAIL = LINKS.find((l) => l.label === "email")?.value ?? "";

/** The tallest title bar, a finger's: --title-h in app/globals.css, and the frame */
const TITLE_H = 52;

interface RootMenuPos {
  x: number;
  y: number;
}

export function Desktop() {
  /*
   * boot: the desktop is running under the boot overlay, inert;
   * on: the boot was cut short and the tube warms up over it; up: running
   */
  const [phase, setPhase] = useState<"boot" | "on" | "up">("boot");
  const booted = phase !== "boot";
  const powerDone = useCallback(() => setPhase("up"), []);
  // The first press on the page is what lets it make a sound
  useEffect(() => armAudio(), []);
  const rootRef = useRef<HTMLDivElement>(null);
  const [rootMenu, setRootMenu] = useState<RootMenuPos | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  /** touch has no double-click and no right-click, so the desktop adapts */
  const touch = useCoarsePointer();
  const [wallpaperId, setWallpaperId] = useState<string | null>(null);
  const [iconPos, setIconPos] = useState<Record<string, IconPos>>({});
  const [idle, setIdle] = useState(false);
  const [viewport, setViewport] = useState<{ w: number; h: number } | null>(null);
  const big = viewport !== null && viewport.w >= BIG_W && viewport.h >= BIG_H;
  const icon = iconBox(big);
  /*
   * Extra height each desktop icon's label takes past one line. Measured after
   * mount (the server has no font to measure with), and again once the UI font
   * has loaded.
   */
  const [labelExtra, setLabelExtra] = useState<number[] | null>(null);
  useEffect(() => {
    let live = true;
    const run = () => {
      if (live) setLabelExtra(DESKTOP_APPS.map((a) => (labelLines(a.title, big) - 1) * iconBox(big).line));
    };
    run();
    document.fonts?.ready.then(run);
    return () => {
      live = false;
    };
  }, [big]);

  useEffect(() => {
    try {
      setWallpaperId(localStorage.getItem("os-wallpaper"));
      const saved = localStorage.getItem("os-icons");
      if (!saved) return;
      // Anything can be in storage; only keep entries that are actually points
      const parsed: unknown = JSON.parse(saved);
      if (!parsed || typeof parsed !== "object") return;
      const clean: Record<string, IconPos> = {};
      for (const [id, v] of Object.entries(parsed as Record<string, unknown>)) {
        const p = v as Partial<IconPos>;
        if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) {
          clean[id] = { x: p.x as number, y: p.y as number };
        }
      }
      setIconPos(clean);
    } catch (e) {
      console.warn("saved desktop not read: storage is blocked or corrupt", e);
    }
  }, []);

  const chooseWallpaper = useCallback((id: string) => {
    event("wallpaper", { id });
    setWallpaperId(id);
    try {
      localStorage.setItem("os-wallpaper", id);
    } catch {
      /* ignore */
    }
  }, []);

  /*
   * Icon placement has to know the viewport, and has to be recomputed when it
   * changes: a position saved on a wide monitor is off the side of a phone, and
   * the desktop does not scroll, so a stranded icon can never be reached again.
   */
  useEffect(() => {
    const sync = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  /*
   * The desktop owns the viewport, so lock page scrolling while it is mounted
   * rather than on <body> globally - /resume is a normal scrolling document.
   */
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevBounce = document.documentElement.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    /*
     * overflow:hidden stops the page scrolling but not iOS rubber-banding, which
     * drags the whole desktop down off the top of the screen and lets go of it -
     * the taskbar visibly detaches from the bottom edge for the length of the
     * gesture. This is what actually refuses the overscroll.
     */
    document.documentElement.style.overscrollBehavior = "none";
    return () => {
      document.body.style.overflow = prevOverflow;
      document.documentElement.style.overscrollBehavior = prevBounce;
    };
  }, []);

  /*
   * Put the document back where it belongs after the soft keyboard leaves.
   *
   * overflow:hidden does not stop iOS scrolling the page itself to bring a
   * focused input into view, and it does not undo it either: typing a command in
   * the terminal left the whole desktop shifted up by the height of the status
   * bar, so the title bar of the front window was drawn underneath the clock and
   * the Dynamic Island, and stayed there.
   */
  useEffect(() => {
    if (!booted) return;
    const vv = window.visualViewport;
    if (!vv) return;
    const settle = () => {
      // Only once the keyboard is fully gone; mid-animation this fights it
      if (Math.round(window.innerHeight - vv.height - vv.offsetTop) > 0) return;
      if (window.scrollY !== 0 || vv.offsetTop !== 0) window.scrollTo(0, 0);
    };
    vv.addEventListener("resize", settle);
    vv.addEventListener("scroll", settle);
    return () => {
      vv.removeEventListener("resize", settle);
      vv.removeEventListener("scroll", settle);
    };
  }, [booted]);

  /*
   * How tall the taskbar actually came out. It is one number on a mouse, a
   * taller one for a finger, and taller again on a phone that reserves a strip
   * for its home indicator - and only the browser knows that last part, since
   * env(safe-area-inset-bottom) is not readable from script. So the bar sizes
   * itself in CSS and the desktop measures the result, rather than the two
   * trying to compute the same number twice and disagreeing.
   */
  /*
   * Long-press opens the root menu.
   *
   * iOS Safari never fires `contextmenu`, and that event was the only way into
   * this menu - so on an iPhone the wallpaper picker and the full application
   * list simply did not exist. Android does synthesize it on long-press, but
   * doing the timer ourselves means one behaviour on both rather than two.
   */
  const pressRef = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(
    null,
  );
  const cancelPress = useCallback(() => {
    if (!pressRef.current) return;
    clearTimeout(pressRef.current.timer);
    pressRef.current = null;
  }, []);
  useEffect(() => cancelPress, [cancelPress]);

  const barRef = useRef<HTMLDivElement>(null);
  const [panelH, setPanelH] = useState(touch ? PANEL_CHROME_H_TOUCH : PANEL_CHROME_H);

  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const measure = () => setPanelH(el.getBoundingClientRect().height);
    measure();
    /*
     * The border box, not the default content box. The home-indicator strip is
     * padding, so when it changes - every rotation of a phone, 34px to 21px -
     * the height and the padding move together and the content box does not
     * change at all; observing that, the windows kept sizing against the old bar.
     */
    const ro = new ResizeObserver(measure);
    ro.observe(el, { box: "border-box" });
    return () => ro.disconnect();
  }, [booted, touch]);

  const { preset, mounted, select, soundOn, toggleSound } = useRemix();
  const { audible, silence } = useSpeaker(soundOn, toggleSound);
  const wallpaper = shownWallpaper(wallpaperId, preset.id);

  /*
   * The generated backdrops are built by string-concatenating an SVG - the
   * starfield alone is 267 circles run through encodeURIComponent - so this is
   * memoised. It used to be rebuilt inline on every render of the desktop,
   * which is every window focus, every drag commit and every clock tick.
   */
  const backdrop = useMemo(
    () =>
      wallpaperStyle(wallpaper, {
        bg: preset.swatch.bg,
        ink: preset.swatch.primary,
        light: preset.desktopLight,
      }),
    [wallpaper, preset.swatch.bg, preset.swatch.primary, preset.desktopLight],
  );

  /*
   * Generated backdrops know their own contrast, so labels can follow the theme.
   * A photo does not, so over one a label gets a dark plate, which reads over
   * the sun and the buildings alike; box-decoration-break gives a wrapped line
   * its own.
   */
  const labelStyle: React.CSSProperties =
    wallpaper.css || wallpaper.animated
      ? {
          color: "#ffffff",
          backgroundColor: "hsl(var(--plate))",
          boxDecorationBreak: "clone",
          WebkitBoxDecorationBreak: "clone",
        }
      : {
          color: "hsl(var(--on-desktop))",
          textShadow: "1px 1px 0 hsl(var(--on-desktop-shadow) / 0.55)",
        };

  /*
   * Where the last press landed. A window opened from an icon, a menu row, a
   * panel button or a prompt zooms out of that spot, which is how twm drew it
   * and also how a visitor knows which click did what.
   */
  const originRef = useRef<Rect | null>(null);
  useEffect(() => {
    const rectOf = (el: Element | null): Rect | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    };
    const onDown = (e: PointerEvent) =>
      (originRef.current = rectOf((e.target as Element).closest("button, a, [role='button'], li")));
    const onKey = () => (originRef.current = rectOf(document.activeElement));
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, []);

  /*
   * Windows whose outline is still zooming; held invisible until it lands.
   * Each hold carries its own token, so the zoom that ends one hold can never
   * end a later hold on the same window - an outline cut short resolves a
   * beat after the one that replaced it has already started.
   */
  const [arriving, setArriving] = useState<Record<string, number>>({});
  const holdSeq = useRef(0);
  /* One line for screen readers: what the window manager just did */
  const [announcement, setAnnouncement] = useState("");
  const onTransition = useCallback((t: Transition) => {
    const rectOf = (el: Element | null): Rect | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    };
    const iconAnchor = (appId: string): Rect =>
      rectOf(document.querySelector(`[data-icon-id="${appId}"]`)) ??
      rectOf(document.querySelector('[aria-label="Applications"]')) ?? {
        x: 8,
        y: window.innerHeight - 8,
        w: 1,
        h: 1,
      };
    const panelAnchor = (id: string): Rect =>
      rectOf(document.querySelector(`[data-win-id="${id}"]`)) ?? {
        x: window.innerWidth / 2,
        y: window.innerHeight,
        w: 1,
        h: 1,
      };

    const say = (what: string, id: string) => {
      const title = document.querySelector(`[data-win-id="${id}"]`)?.textContent?.replace(/[[\]]/g, "");
      setAnnouncement(`${what} ${title ?? ""}`.trim());
    };

    const holdUntil = (id: string, landed: Promise<void>) => {
      holdSeq.current += 1;
      const token = holdSeq.current;
      setArriving((a) => ({ ...a, [id]: token }));
      void landed.then(() =>
        setArriving((a) => {
          if (a[id] !== token) return a;
          const next = { ...a };
          delete next[id];
          return next;
        }),
      );
    };

    switch (t.type) {
      case "open": {
        playSfx("open");
        setAnnouncement(`opened ${appById(t.appId)?.title}`);
        holdUntil(t.id, zoom(originRef.current ?? iconAnchor(t.appId), t.to));
        return;
      }
      case "reopen": {
        // Undo: back out of the icon the close sent it into, the reverse of that outline
        playSfx("restore");
        setAnnouncement(`reopened ${t.title}`);
        event("undo", { app: t.appId });
        holdUntil(t.id, zoom(iconAnchor(t.appId), t.to));
        return;
      }
      case "close": {
        // Not announced here: the notice offering Undo says it, once
        playSfx("close");
        void zoom(t.from, iconAnchor(t.appId));
        // Hand focus back to where the app lives on the desktop
        const home =
          document.querySelector<HTMLElement>(`[data-icon-id="${t.appId}"] button`) ??
          document.querySelector<HTMLElement>('[aria-label="Applications"]');
        home?.focus({ preventScroll: true });
        return;
      }
      case "minimize":
        playSfx("minimize");
        say("minimised", t.id);
        void zoom(t.from, panelAnchor(t.id));
        return;
      case "restore":
        playSfx("restore");
        say("restored", t.id);
        void zoom(panelAnchor(t.id), t.to);
        return;
      case "maximize":
        void zoom(t.from, t.to);
        return;
    }
  }, []);

  /*
   * The notch, the status bar and the home indicator of an installed phone
   * copy, by the same arrangement as the panel: CSS decides, this measures.
   */
  const safe = useSafeArea();
  const wm = useWindowManager(panelH, onTransition, safe);
  const { open: wmOpen, windows, focusedId, PANEL_H } = wm;

  /*
   * The pals stand on the panel and draw over whatever sits against it. On a
   * phone every window is full-screen, so the cat lay across the status line
   * of whatever was open. They come out only while no window reaches down to
   * them.
   */
  const palsFit =
    viewport !== null &&
    !windows.some((w) => !w.minimized && w.y + w.h > viewport.h - PANEL_H - PAL_REACH);

  /*
   * Switching tubes degausses the screen: a flash and a wobble, 180ms, then
   * the stepped colour transition the body already does. Imperative, so it
   * never re-renders the desktop to play.
   */
  const degaussing = useRef<Animation | null>(null);
  const degauss = useCallback(() => {
    const el = rootRef.current;
    if (!el || prefersReducedMotion() || typeof el.animate !== "function") return;
    // Switched again mid-wobble: start this one clean rather than layering two
    degaussing.current?.cancel();
    degaussing.current = el.animate(
      [
        { filter: "brightness(2.4)", transform: "translateX(0)" },
        { filter: "brightness(1.5)", transform: "translateX(3px)" },
        { filter: "brightness(1)", transform: "translateX(-2px)" },
        { filter: "brightness(1)", transform: "translateX(1px)" },
        { filter: "brightness(1)", transform: "translateX(0)" },
      ],
      { duration: 180, easing: "steps(4, end)" },
    );
  }, []);

  // Every tube picker - the panel, the root menu, Spotlight - switches through here
  const choosePreset = useCallback(
    (id: string) => {
      select(id);
      degauss();
    },
    [select, degauss],
  );


  /*
   * A phone has no room for icons beside a window, so there they are what is
   * left when none is up. The card of the first screen leaves a part of the
   * photo free, and app/globals.css moves the sun or the Earth into it.
   */
  const small = viewport !== null && viewport.w < SMALL_W;
  const up = windows.filter((w) => !w.minimized);
  /** the window in front has its title bar at the foot of the screen, where a notice would lie */
  const front = up.reduce<WindowState | null>((a, w) => (!a || w.z > a.z ? w : a), null);
  const titleLow = !!front && !!viewport && front.y + TITLE_H > viewport.h - PANEL_H - NOTICE_REACH;
  const card = small ? up.find((w) => w.card && !w.maximized) : undefined;

  /** Columns of icons: a phone gets two short ones rather than one that runs the full height */
  const columns = useMemo(() => {
    if (!viewport) return 1;
    const tall = DESKTOP_APPS.length * icon.pitch + (labelExtra ?? []).reduce((a, b) => a + b, 0);
    return Math.max(viewport.w < SMALL_W ? 2 : 1, Math.ceil(tall / (viewport.h - PANEL_H - safe.top - 12)));
  }, [viewport, labelExtra, PANEL_H, safe, icon.pitch]);

  /*
   * Where each icon is drawn (lib/os/iconLayout.ts). What is saved is the
   * visitor's intent and is left alone, so a layout arranged on a large monitor
   * survives a visit on a phone.
   */
  const iconArea = useMemo(
    // Inside the safe area as well as the screen: an icon under the notch cannot be tapped
    () =>
      viewport && { left: safe.left, top: safe.top, right: viewport.w - safe.right, bottom: viewport.h - PANEL_H },
    [viewport, safe, PANEL_H],
  );

  const iconSpots = useMemo(() => {
    if (!iconArea || !labelExtra) return null;
    /*
     * Default layout: columns down the left, filled top to bottom the way an
     * X11 desktop fills them, but balanced rather than packed: 4 and 4, not 7
     * and one icon stranded in a second column.
     */
    const perColumn = Math.ceil(DESKTOP_APPS.length / columns);
    const fallback: Record<string, IconPos> = {};
    const sizes = DESKTOP_APPS.map((app, i) => {
      // A row is as tall as its tallest label, so the rows of all columns line up
      let y = safe.top + 12;
      for (let row = 0; row < i % perColumn; row++) {
        y += icon.pitch + Math.max(0, ...labelExtra.filter((_, j) => j % perColumn === row));
      }
      fallback[app.id] = { x: safe.left + 12 + Math.floor(i / perColumn) * (icon.w + 8), y };
      return { id: app.id, w: icon.w, h: icon.h + labelExtra[i] };
    });
    const spots = layoutIcons(sizes, iconPos, fallback, iconArea);
    const out = DESKTOP_APPS.filter((a) => !spots[a.id]).map((a) => a.title);
    if (out.length) console.warn(`window too small for the desktop icons: ${out.join(", ")} only in the menu`);
    return spots;
  }, [iconArea, labelExtra, columns, safe, iconPos, icon.w, icon.h, icon.pitch]);

  /** A drop on another icon lands beside it; returns where it came to rest */
  const moveIcon = useCallback(
    (id: string, pos: IconPos): IconPos => {
      const { [id]: own, ...others } = iconSpots!;
      // A place exists: the icon has just come from one
      const spot = nearestFree(pos, own, iconArea!, Object.values(others)) ?? { x: own.x, y: own.y };
      setIconPos((prev) => {
        // Last in the object is placed last, so the others never give way to it
        const rest = { ...prev };
        delete rest[id];
        const next = { ...rest, [id]: spot };
        try {
          localStorage.setItem("os-icons", JSON.stringify(next));
        } catch (e) {
          console.warn("desktop icon position not saved: storage is blocked or full", e);
        }
        return next;
      });
      return spot;
    },
    [iconSpots, iconArea],
  );

  // Through a ref, so opening a window does not give `open` a new identity
  const shownRef = useRef<WindowState[]>([]);
  shownRef.current = windows;
  const panelRef = useRef(PANEL_H);
  panelRef.current = PANEL_H;
  const safeRef = useRef(safe);
  safeRef.current = safe;
  /** Where the icons end; a window looks for a free spot to the right of them */
  const iconsEndRef = useRef(0);
  iconsEndRef.current = safe.left + 12 + columns * (icon.w + 8);

  /*
   * Every window on the desktop is asked for through here, so this is where
   * an open becomes an event. The window manager itself stays unaware.
   */
  const open = useCallback(
    (opts: OpenOptions) => {
      event("open", { app: opts.appId, ...(opts.arg ? { arg: opts.arg } : {}) });
      const taken = shownRef.current.filter((w) => !w.minimized);
      const grow = isBigScreen() ? BIG_SCALE : 1;
      const sized = { ...opts, w: opts.w * grow, h: opts.h * grow };
      const area = desktopArea(panelRef.current, safeRef.current);
      const game = opts.appId === "game" ? gameById(opts.arg) : undefined;
      const at = game?.snug
        ? boardSpot({ w: game.w, h: game.h, bezel: game.bezel!, keys: game.pad === "cards" }, area, window.devicePixelRatio, grow)
        : freeSpot(sized, taken, area, iconsEndRef.current);
      return wmOpen({ ...sized, at });
    },
    [wmOpen],
  );

  const launch = useCallback(
    (appId: string) => {
      const app = appById(appId);
      if (!app) {
        playSfx("bell");
        return;
      }
      // Some entries are documents rather than programs
      if (app.download) {
        // A tap opens on a phone, so a double tap was two downloads and two notices
        if (saveFile(app.download)) playSfx("launch");
        return;
      }
      playSfx("launch");
      open({ appId: app.id, title: app.title, w: app.w, h: app.h, card: app.card });
    },
    [open],
  );

  /*
   * Spotlight: everything that can be opened by name, and the commands. Running
   * an item goes through the same paths a click would, so a project window from
   * here is the same window the file manager opens, and closing every window
   * is the close button pressed on each of them.
   */
  const [spotlight, setSpotlight] = useState(false);
  const visible = windows.filter((w) => !w.minimized).length;
  const spotlightList = useMemo(
    () =>
      spotlightItems({
        apps: MENU_APPS,
        projects: PROJECTS,
        games: GAMES,
        wallpapers: WALLPAPERS,
        presets: PRESETS,
        email: EMAIL,
        desk: { windows: windows.length, visible, audible },
      }),
    [windows.length, visible, audible],
  );

  const { closeMany, minimize: minimizeWindow } = wm;
  const runCommand = useCallback(
    (id: CommandId) => {
      switch (id) {
        case "copy-email":
          // What the copy button in Contact does, plus a notice, since the dialog that ran it is gone
          void copyText(EMAIL).then((ok) => {
            if (!ok) {
              notify("warn", "The clipboard said no", EMAIL);
              return;
            }
            event("copy", { label: "email" });
            notify("ok", "Email address copied", EMAIL);
          });
          return;
        case "printable-resume":
          // The same full navigation as the "text version" link in Resume
          window.location.assign("/resume");
          return;
        case "close-all":
          closeMany(windows.map((w) => w.id));
          return;
        case "minimize-all":
          windows.filter((w) => !w.minimized).forEach((w) => minimizeWindow(w.id));
          return;
        case "sound":
          playSfx("button");
          silence();
          return;
      }
    },
    [windows, closeMany, minimizeWindow, silence],
  );

  const runSpotlight = useCallback(
    (item: SpotlightItem) => {
      event("spotlight", { kind: item.kind, id: item.id });
      switch (item.kind) {
        case "command":
          runCommand(item.id as CommandId);
          return;
        case "app":
        case "download":
          launch(item.id);
          return;
        case "project": {
          const app = appById("project");
          if (app) {
            playSfx("launch");
            open({ appId: app.id, title: item.label, arg: item.id, w: app.w, h: app.h });
          }
          return;
        }
        case "game": {
          const app = appById("game");
          const game = GAMES.find((g) => g.id === item.id);
          if (app && game) {
            playSfx("launch");
            open({ appId: app.id, title: game.title, arg: game.id, w: game.winW, h: game.winH });
          }
          return;
        }
        case "wallpaper":
          chooseWallpaper(item.id);
          return;
        case "tube":
          choosePreset(item.id);
          return;
      }
    },
    [runCommand, launch, open, chooseWallpaper, choosePreset],
  );

  /*
   * What the machine shows when you log in: a shell, with whoami already run.
   * The same on a phone, where it is a card over the photo - a grid of icons
   * with no name on it is a worse first screen than a card you can close.
   *
   * It opens under the boot rather than after it, so the screen the camera
   * flies into already has it.
   */
  useEffect(() => {
    const t = setTimeout(() => launch("xterm"), 260);
    return () => clearTimeout(t);
  }, [launch]);

  /*
   * Screensaver after a stretch of nothing. Listeners are passive and only
   * reset a timer, so they cost nothing on a busy desktop.
   */
  useEffect(() => {
    if (!booted) return;
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), 90_000);
    };
    reset();
    /*
     * Reading counts as using the machine, and on a phone none of the first four
     * events say so: pointermove only fires while a finger is down, wheel never
     * fires for touch scrolling at all, and a visitor holding still to read the
     * README got the starfield thrown over it after ninety seconds. touchstart,
     * touchmove and scroll are what that person actually generates.
     */
    const events: (keyof WindowEventMap)[] = [
      "pointermove",
      "pointerdown",
      "pointerup",
      "keydown",
      "wheel",
      "touchstart",
      "touchmove",
      "scroll",
    ];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [booted]);

  /*
   * The system Back closes what is on top before it leaves the site:
   * Spotlight, an open panel menu, the root menu, then the full-screen
   * windows one at a time, iconified the way pulling one down does it -
   * nothing is lost.
   *
   * Only for a finger. That is where windows are full-screen, where there is
   * no Escape key, and where Back is the reflex for "close this" in every
   * other app on the device. On a desk the Back button is the browser's own
   * and means "leave this page", and taking that over would be a trap.
   */
  const topSheet = useMemo(
    () =>
      windows
        .filter((w) => w.maximized && !w.minimized)
        .reduce<WindowState | null>((top, w) => (!top || w.z > top.z ? w : top), null),
    [windows],
  );
  /*
   * Whether a panel menu is open, as the panel reports it. Read off the DOM
   * instead, a menu closed by picking an item still looked open to the render
   * that item caused, and Back was left armed for a menu that was gone.
   */
  const [panelMenu, setPanelMenu] = useState(false);
  useBackDismiss(touch && booted, [
    { open: spotlight, dismiss: () => setSpotlight(false) },
    // The menu keeps its own state; Escape is how it is asked to close
    {
      open: panelMenu,
      dismiss: () =>
        document
          .querySelector("[role='menu'][data-state='open']")
          ?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    },
    { open: rootMenu !== null, dismiss: () => setRootMenu(null) },
    { open: topSheet !== null, dismiss: () => topSheet && wm.minimize(topSheet.id) },
  ]);

  /*
   * Alt+Tab cycles and moves keyboard focus with it. Escape dismisses the root
   * menu if it is up; otherwise it closes the focused window - unless a menu
   * or something inside the window already used it. Ctrl+Z takes the last
   * close back, except in a field with text, where it belongs to the field. An
   * empty one lets it through: Undo returns the shell with focus in its prompt,
   * and the next Ctrl+Z is for the window closed before it. `?` opens the
   * shortcuts list, except while typing, where it is just a character.
   * The list itself is lib/os/shortcuts.ts; keep the two in step.
   */
  const rootMenuRef = useRef(rootMenu);
  rootMenuRef.current = rootMenu;
  const focusedRef = useRef(focusedId);
  focusedRef.current = focusedId;
  useEffect(() => {
    if (!booted) return;
    const typing = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const hasText = (t: EventTarget | null) => typing(t) && !(t instanceof HTMLInputElement && t.value === "");
    const onKey = (e: KeyboardEvent) => {
      // A chord, so it works from inside the shell too
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSpotlight((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "z" && !hasText(e.target)) {
        if (wm.undoClose()) e.preventDefault();
        return;
      }
      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)) {
        e.preventDefault();
        launch("shortcuts");
        return;
      }
      if (e.key === "Tab" && e.altKey) {
        e.preventDefault();
        const id = wm.cycle();
        if (id) {
          requestAnimationFrame(() =>
            document.querySelector<HTMLElement>(`[data-win-content="${id}"]`)?.focus({ preventScroll: true }),
          );
        }
        return;
      }
      if (e.key !== "Escape" || e.defaultPrevented) return;
      /*
       * An Escape that did something is spent. Chrome reads an Escape that
       * nothing cancelled as a close request, and a phone with a keyboard
       * plugged in has a close watcher armed for Back: the same key would
       * close a second thing.
       */
      if (rootMenuRef.current) {
        e.preventDefault();
        setRootMenu(null);
        return;
      }
      if (document.querySelector("[role='menu'][data-state='open']")) return;
      const id = focusedRef.current;
      if (!id) return;
      e.preventDefault();
      wm.close(id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [booted, wm, launch]);

  /*
   * Nothing under the boot overlay can be reached until it is gone. The shell
   * tried to take focus when it opened and could not, so it gets it now -
   * where there is a keyboard to type with, as the terminal itself decides.
   */
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    el.inert = !booted;
    if (!booted || touch) return;
    const id = focusedRef.current;
    const win = id ? el.querySelector<HTMLElement>(`[data-win-content="${id}"]`) : null;
    (win?.querySelector<HTMLElement>("[data-autofocus]") ?? win)?.focus({ preventScroll: true });
  }, [booted, touch]);

  /* Arrow keys walk the desktop icons, the way an X11 file manager did */
  const onIconKeys = useCallback((e: React.KeyboardEvent<HTMLUListElement>) => {
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("li button"));
    const i = buttons.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    const step = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 1;
    buttons[(i + step + buttons.length) % buttons.length]?.focus();
  }, []);

  const bootDone = useCallback(
    (how: BootEnd) => {
      event("boot", { skipped: how !== "played", touch });
      // The push-in through the screen was the power-on; cut short, the tube still warms up
      setPhase(how === "played" ? "up" : "on");
      playSfx("boot");
    },
    [touch],
  );

  return (
    <main className="scanlines vignette">
      {/*
        overflow-clip, not overflow-hidden: `hidden` still makes this a
        scrollport, so anything inside a window - a focused input, an element
        scrolled into view - could scroll the entire desktop out from under the
        panel. `clip` refuses to scroll at all.
      */}
      <div
        /*
         * select-none on the root window, select-text back on inside a window.
         *
         * -webkit-touch-callout only suppresses the callout iOS puts on links
         * and images; the long press that opens this menu still ran the
         * selection engine over whatever was under the finger, so the menu came
         * up wearing a Copy / Look Up bar and a pair of drag handles. None of
         * the chrome is text anyone means to select. A document is.
         */
        ref={rootRef}
        className="relative h-dvh w-screen select-none overflow-clip"
        onPointerDown={(e) => {
          setRootMenu(null);
          setSelected(null);
          if (e.pointerType === "mouse") return;
          // Only the root window itself. Icons and windows bubble through here
          if (e.target !== e.currentTarget) return;
          const { clientX: x, clientY: y } = e;
          const timer = setTimeout(() => {
            pressRef.current = null;
            setRootMenu({ x, y });
          }, 500);
          pressRef.current = { timer, x, y };
        }}
        // A press that travels is a drag or a scroll, and neither wants a menu
        onPointerMove={(e) => {
          const p = pressRef.current;
          if (!p) return;
          if (Math.abs(e.clientX - p.x) > 8 || Math.abs(e.clientY - p.y) > 8) cancelPress();
        }}
        onPointerUp={cancelPress}
        onPointerCancel={cancelPress}
        onContextMenu={(e) => {
          e.preventDefault();
          // Raw pointer position; the menu measures itself and clamps from there
          setRootMenu({ x: e.clientX, y: e.clientY });
        }}
        // Otherwise iOS answers the long press with its own selection callout
        data-card={card ? "" : undefined}
        style={{ ...backdrop, WebkitTouchCallout: "none", ...(card && { "--card-h": `${card.h}px` }) }}
      >
        {wallpaper.animated && (
          <PlasmaWallpaper bg={preset.swatch.bg} ink={preset.swatch.primary} light={preset.desktopLight} />
        )}

        {/* Desktop icons, draggable and remembered */}
        {/* Placed only once the viewport and label sizes are known: hydration keeps
            whatever position the server drew, which was a guess */}
        <ul onKeyDown={onIconKeys}>
          {iconSpots && !(small && up.length > 0) && DESKTOP_APPS.filter((a) => iconSpots[a.id]).map((app) => (
            <DesktopIcon
              key={app.id}
              id={app.id}
              title={app.title}
              icon={app.icon}
              pos={iconSpots[app.id]}
              selected={selected === app.id}
              touch={touch}
              labelStyle={labelStyle}
              big={big}
              panelHeight={PANEL_H}
              onSelect={() => {
                if (selected !== app.id) playSfx("select");
                setSelected(app.id);
              }}
              onLaunch={() => launch(app.id)}
              onMove={(pos) => moveIcon(app.id, pos)}
            />
          ))}
        </ul>

        {/* Root menu, the twm way */}
        {rootMenu && (
          <RootMenu
            x={rootMenu.x}
            y={rootMenu.y}
            panelHeight={PANEL_H}
            touch={touch}
            currentWallpaper={wallpaper.id}
            presets={PRESETS}
            currentPreset={mounted ? preset.id : null}
            onLaunch={launch}
            onChooseWallpaper={chooseWallpaper}
            onSelectPreset={choosePreset}
            onSpotlight={() => setSpotlight(true)}
            onDismiss={() => setRootMenu(null)}
          />
        )}

        {spotlight && (
          <Spotlight
            items={spotlightList}
            touch={touch}
            onRun={runSpotlight}
            onClose={() => setSpotlight(false)}
          />
        )}

        <NotificationTray touch={touch} high={titleLow} />

        {/* Windows, including closed ones still waiting on their Undo */}
        {wm.mounted.map((win) => {
          const app = APPS.find((a) => a.id === win.appId);
          if (!app) return null;
          const { Component } = app;
          return (
            <Window
              key={win.id}
              win={win}
              focused={win.id === focusedId}
              reach={win.id === focusedId ? cornerReach(win, windows, touch) : NO_REACH}
              hidden={!!arriving[win.id]}
              panelHeight={PANEL_H}
              touch={touch}
              fits={app.id === "xterm" || app.id === "education"}
              onFocus={() => wm.focus(win.id)}
              onClose={() => wm.close(win.id)}
              onMinimize={(from) => wm.minimize(win.id, from)}
              onToggleMaximize={() => wm.toggleMaximize(win.id)}
              onCommit={(geo) => wm.setGeometry(win.id, geo)}
            >
              <Component arg={win.arg} open={open} close={() => wm.close(win.id)} />
            </Window>
          );
        })}

        <Panel
          windows={windows}
          focusedId={focusedId}
          barRef={barRef}
          compact={touch || small}
          preset={preset}
          mounted={mounted}
          soundOn={soundOn}
          currentWallpaper={wallpaper.id}
          onLaunch={launch}
          onSelectWindow={(id) => wm.toggleMinimize(id)}
          onSelectPreset={choosePreset}
          onChooseWallpaper={chooseWallpaper}
          onToggleSound={toggleSound}
          onSpotlight={() => setSpotlight(true)}
          onMenuOpenChange={setPanelMenu}
        />
      </div>

      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
      <ZoomOutline />
      {phase === "boot" && <MacBoot onDone={bootDone} />}
      {phase === "on" && <CrtPowerOn onDone={powerDone} />}
      {phase === "up" && !idle && palsFit && <DeskPals theme={preset.id} />}
      {idle && <Screensaver label="ShlokOS" onWake={() => setIdle(false)} />}
    </main>
  );
}
