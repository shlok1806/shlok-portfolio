"use client";

import { useEffect, useState } from "react";
import { PiixPal, loadPiixpal } from "piixpal/react";
import { useNight } from "@/hooks/useNight";

/**
 * How far above the panel's top edge the pals draw: they stand 4px over it, Pip
 * is 39px tall and a sleeping Kitty's "Zz" bubble rises to 48px.
 */
export const PAL_REACH = 52;

/** The strip that Panel.tsx lays over the bar's dark edge, so that the feet stand on it and not in it */
const LEDGE = "[data-pal-ledge]";

/* Which of the icons' colors each letter of the library's drawings gets */
const COLORS = {
  kitty: { k: "ink", b: "deep", w: "amber", p: "orange" },
  pip: { k: "ink", y: "sun", W: "amber", w: "paper", o: "orange" },
};

/* What the library's own types leave out of its sprite API */
interface Sprites {
  sprites: Record<string, object>;
  sprite: (name: string, spec: object) => void;
}

/**
 * Two Piixpal creatures that live on the panel: Kitty and Pip, a duck to
 * anyone who sees him, each on its own spot along the top edge of the bar. Pip
 * perches on buttons by nature and flies between them in wide circles, across
 * whatever window is open, so here he sits, as Kitty does.
 *
 * The bar's top edge is also where a window that reaches down to the panel
 * ends, so the desktop only lets them out while no window comes within
 * PAL_REACH of the bar.
 *
 * Piixpal draws on its own overlay; `--piix-z` in globals.css slots that layer
 * just above the panel and below every menu, Spotlight and the screensaver.
 * The library sits still under prefers-reduced-motion and only catches the
 * pointer on its own pixels, so the desktop under it keeps working.
 */
export function DeskPals() {
  const night = useNight();
  /** the light or dark that the sprites are painted for; a pal keeps the paint it was made with */
  const [painted, setPainted] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    void loadPiixpal().then((loaded) => {
      if (!live) return;
      const { sprites, sprite } = loaded as Sprites;
      const css = getComputedStyle(document.documentElement);
      for (const [name, colors] of Object.entries(COLORS)) {
        const palette = Object.fromEntries(
          Object.entries(colors).map(([letter, color]) => [letter, css.getPropertyValue(`--icon-${color}`).trim()]),
        );
        sprite(name, { ...sprites[name], palette });
      }
      setPainted(night);
    });
    return () => {
      live = false;
    };
  }, [night]);

  if (painted !== night) return null;
  return (
    <>
      <PiixPal key={`kitty ${night}`} pal="kitty" on={LEDGE} edge="box" at={0.6} />
      <PiixPal key={`pip ${night}`} pal="pip" do="lounge" on={LEDGE} edge="box" at={0.05} />
    </>
  );
}
