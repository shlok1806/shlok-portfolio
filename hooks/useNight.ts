"use client";

import { useEffect, useState } from "react";

const QUERY = "(prefers-color-scheme: dark)";

/**
 * True when the visitor's setting is dark. The colors follow it in CSS alone;
 * this is for what is not a color, like a name. Starts false, as the server does.
 */
export function useNight(): boolean {
  const [night, setNight] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const sync = () => setNight(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return night;
}
