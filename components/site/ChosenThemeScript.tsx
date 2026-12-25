import { DEFAULT_PRESET, PRESET_IDS } from "@/lib/theme/presets";

/**
 * Gives every visitor the same look on every visit, and a visitor who chose
 * another theme that one.
 *
 * Two kinds of saved theme are no choice and are dropped here. The site used to
 * hand out the next theme on each visit and to write it down where next-themes
 * keeps a choice; a real one also set remix-chosen. And next-themes puts any
 * saved name on the page, also that of a theme that is gone.
 *
 * Inline in the head, and it puts the theme on the page itself: next-themes does
 * so from inside the body, which the browser may paint before that.
 */
export function ChosenThemeScript() {
  const js = `{let t;try{t=localStorage.getItem('theme');if(!localStorage.getItem('remix-chosen')||!${JSON.stringify(PRESET_IDS)}.includes(t)){t=null;localStorage.removeItem('theme');localStorage.removeItem('remix-chosen');localStorage.removeItem('remix-visit')}}catch(e){console.warn('The browser gives this page no storage, so a chosen theme cannot be kept.',e)}document.documentElement.classList.add(t||'${DEFAULT_PRESET.id}')}`;

  return <script dangerouslySetInnerHTML={{ __html: js }} />;
}
