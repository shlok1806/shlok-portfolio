"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { macintosh } from "@/lib/ascii/macintosh";

/** a little to one side, so it reads as a thing and not as a flat face */
const START = -0.5;
const FRAME_MS = 90;
/** radians a frame: a full turn in about 11 s */
const STEP = 0.05;

/** A Macintosh in characters, turning while it can be seen */
export function AsciiMacintosh({ className }: { className?: string }) {
  const ref = useRef<HTMLPreElement>(null);
  const [yaw, setYaw] = useState(START);
  const still = useReducedMotion();

  useEffect(() => {
    if (still) {
      setYaw(START);
      return;
    }
    let onScreen = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const run = () => {
      clearInterval(timer);
      if (onScreen && !document.hidden) timer = setInterval(() => setYaw((a) => a + STEP), FRAME_MS);
    };
    // a closed window is hidden, not unmounted: it stops intersecting
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      run();
    });
    seen.observe(ref.current!);
    document.addEventListener("visibilitychange", run);
    return () => {
      seen.disconnect();
      document.removeEventListener("visibilitychange", run);
      clearInterval(timer);
    };
  }, [still]);

  return (
    <pre ref={ref} role="img" aria-label="A Macintosh drawn in text characters" className={className}>
      {macintosh(yaw)}
    </pre>
  );
}
