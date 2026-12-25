"use client";

import { next, toggle } from "@/lib/music/player";
import { useMusic } from "@/hooks/useMusic";
import { useRemix } from "@/hooks/useRemix";
import { PixelIcon } from "@/lib/os/icons";
import { AudioMeter } from "./AudioMeter";

/**
 * The transport that lives in the panel, between the tube selector and the
 * clock.
 *
 * Kept to a play button, a title and a meter. Everything else - the playlist,
 * the volume, the credits a licence might require - is a click away in the
 * player window, because the bar already holds the
 * window list for the whole desktop.
 */
export function MusicWidget({ touch, onOpen }: { touch: boolean; onOpen: () => void }) {
  const { playing, track, error } = useMusic();
  const { preset } = useRemix();
  const empty = !track;

  const key = touch ? "h-full w-11" : "h-[30px] w-[30px]";

  /*
   * The title is not replaced while a track is cueing. It used to be swapped for
   * "loading...", which meant every skip blanked out the one piece of text
   * someone watching the panel is actually reading. An error, which is rare and
   * worth interrupting for, still takes the line.
   */
  const label = error ?? (track ? track.title : "No music");

  return (
    <div
      className={`bar-key bevel-in bg-muted ${touch ? "" : "pl-[3px] pr-2.5"}`}
    >
      <button
        onClick={() => toggle()}
        disabled={empty}
        aria-label={playing ? "Pause music" : "Play music"}
        className={`bevel-thin flex items-center justify-center bg-secondary leading-none active:bevel-in disabled:opacity-40 ${key}`}
      >
        <PixelIcon name={playing ? "pause" : "play"} size={16} />
      </button>

      <button
        onClick={() => next()}
        disabled={empty}
        aria-label="Next track"
        className={`bevel-thin hidden items-center justify-center bg-secondary leading-none active:bevel-in disabled:opacity-40 lg:flex ${key}`}
      >
        <PixelIcon name="next" size={16} />
      </button>

      {/*
        The title doubles as the way into the window. A button rather than a
        click handler on the text, so it is reachable from the keyboard like
        every other control on the panel. At least 44 across for a finger rather
        than exactly 44: a phone on its side is wider than sm, the title comes
        back, and a fixed 44 squeezed it to "F..".
      */}
      <button
        onClick={onOpen}
        title="Music"
        className={`flex h-full max-w-[10.625rem] items-center gap-2 hover:underline ${
          touch ? "min-w-11 justify-center sm:pr-1" : ""
        }`}
      >
        <PixelIcon name="note" size={16} />
        <span className={`hidden truncate lg:block ${error ? "text-accent-ink" : ""}`}>
          {label}
        </span>
      </button>

      {/*
        The play key already says whether anything is playing, so on a phone the
        meter gives its 26px back to the window list.
      */}
      {!touch && (
        <AudioMeter bars={10} height={11} playing={playing} wave={preset.wave} className={`w-[30px] text-primary ${playing ? "" : "invisible"}`} />
      )}
    </div>
  );
}
