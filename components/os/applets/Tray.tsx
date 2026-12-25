"use client";

import { useEffect, useState } from "react";
import { PixelIcon } from "@/lib/os/icons";

/**
 * One word on the bar when the machine is offline, and nothing at all when it
 * is not: a bar does not keep a place for news it does not have.
 */
export function Tray() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setOnline(navigator.onLine);
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  if (online) return null;
  return (
    <span data-slot="tray" title="No network" className="bar-key px-1.5 font-bold text-destructive">
      <PixelIcon name="close" size={16} />
      Offline
    </span>
  );
}
