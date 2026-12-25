"use client";

import { useEffect } from "react";

/**
 * Keeps <meta name="theme-color"> pointing at the root window's colour.
 *
 * On a phone the browser paints its own chrome - the status bar, the area behind
 * the home indicator - in this colour, and with viewportFit: cover that chrome
 * sits directly against the desktop. The layout sends the default theme's day
 * and night; this reads --desktop back out of the cascade for a chosen theme,
 * follows next-themes when it swaps the class on <html>, and follows the
 * visitor's own light or dark.
 *
 * Same shape as PixelCursor, and for the same reason: a custom property is the
 * only place the themes agree on where their colours live.
 */
export function ThemeColorMeta() {
  useEffect(() => {
    const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
    const dark = window.matchMedia("(prefers-color-scheme: dark)");

    const apply = () => {
      const raw = getComputedStyle(document.documentElement).getPropertyValue("--desktop").trim();
      metas.forEach((m) => (m.content = `hsl(${raw})`));
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    dark.addEventListener("change", apply);
    return () => {
      observer.disconnect();
      dark.removeEventListener("change", apply);
    };
  }, []);

  return null;
}
