/**
 * The look of the photos, which everybody gets, and the real UNIX desktops to
 * choose instead. Switching one repaints the whole machine: the window chrome,
 * the bevels, the wallpaper and the document surfaces all come from the same
 * set of tokens.
 *
 * The colour half of each theme lives in globals.css; this file holds what the
 * theme is called and how it behaves.
 */

export interface Preset {
  id: string;
  /** what the selector shows */
  name: string;
  /** the era it comes from */
  code: string;
  swatch: { bg: string; primary: string };
  /** what it is called and shows when the visitor's setting is dark, if it follows that */
  night?: Pick<Preset, "name" | "swatch">;
  /** the root window is light, so backdrop contrast flips */
  desktopLight: boolean;
  /** equalizer character, reused by the audio meter */
  wave: { tempo: number; amplitude: number; jitter: number; bars: number };
  /** chord played on switch when sound is on, in Hz */
  chord: number[];
  timbre: OscillatorType;
}

export const PRESETS: Preset[] = [
  {
    id: "photo",
    desktopLight: false,
    name: "Sunset",
    code: "ShlokOS",
    swatch: { bg: "#371507", primary: "#fbb00f" },
    night: { name: "Night", swatch: { bg: "#030304", primary: "#8fb4e0" } },
    wave: { tempo: 0.8, amplitude: 0.6, jitter: 0.25, bars: 48 },
    chord: [164.81, 246.94, 329.63, 415.3],
    timbre: "triangle",
  },
  {
    id: "tango",
    desktopLight: false,
    name: "Console",
    code: "Tango",
    swatch: { bg: "#1c1f20", primary: "#4e9a06" },
    wave: { tempo: 1.4, amplitude: 0.85, jitter: 0.6, bars: 64 },
    chord: [220.0, 277.18, 329.63, 440.0],
    timbre: "sawtooth",
  },
  {
    id: "twm",
    desktopLight: true,
    name: "twm",
    code: "X11R5",
    swatch: { bg: "#8a8a8a", primary: "#000000" },
    wave: { tempo: 0.5, amplitude: 0.4, jitter: 0.15, bars: 44 },
    chord: [196.0, 246.94, 293.66, 392.0],
    timbre: "sine",
  },
];

export const PRESET_IDS = PRESETS.map((p) => p.id);
export const DEFAULT_PRESET = PRESETS[0];

export function presetById(id: string | null | undefined): Preset {
  return PRESETS.find((p) => p.id === id) ?? DEFAULT_PRESET;
}

/** The preset as it looks now, with its night's name and swatch when the visitor's setting is dark */
export const presetNow = (p: Preset, dark: boolean): Preset => (dark ? { ...p, ...p.night } : p);
