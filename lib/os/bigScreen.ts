/**
 * A wide and tall window: the desktop grows one step, so that nothing looks
 * small on it. app/globals.css asks the same question in its media query, which
 * grows the type and the frame; script grows what it places itself.
 */
export const BIG_W = 2200;
export const BIG_H = 1200;
/** how much the type and the windows grow; the icons go from 2x to 3x */
export const BIG_SCALE = 1.25;

export const isBigScreen = () => window.innerWidth >= BIG_W && window.innerHeight >= BIG_H;
