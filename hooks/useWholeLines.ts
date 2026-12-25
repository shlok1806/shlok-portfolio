import { useEffect, type RefObject } from "react";

/** The dark line round a button lies outside its box */
const KEY_LINE = 2;

/** A button as high as a finger needs is a key. A higher one is a card, such as a game: the edge may cut it, text and all */
const KEY_H = 44;

/** How much of the last line or key in sight the edge `under` px above the foot of `box` leaves over: 0 when it cuts none */
function cutLine(box: HTMLElement, under: number) {
  const edge = box.getBoundingClientRect().bottom - under;
  const range = document.createRange();
  const texts = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const buttons = Array.from(box.querySelectorAll("button"), (el) => ({ el, rect: el.getBoundingClientRect() }));
  const cards = buttons.filter(({ rect }) => rect.height > KEY_H);
  const whole = buttons
    .filter(({ rect }) => rect.height <= KEY_H)
    .map(({ rect }) => ({ top: rect.top - KEY_LINE, bottom: rect.bottom + KEY_LINE }));
  while (texts.nextNode()) {
    if (cards.some(({ el }) => el.contains(texts.currentNode))) continue;
    range.selectNodeContents(texts.currentNode);
    whole.push(...Array.from(range.getClientRects()));
  }
  let left = 0;
  for (const { top, bottom } of whole) {
    if (top < edge && bottom > edge) left = Math.max(left, edge - top);
  }
  return Math.ceil(left);
}

/**
 * A page in a window (`data-page`, with a `.cut-line` beside it) opens with whole lines only:
 * the one its lower edge would cut is covered until the visitor scrolls.
 */
export function useWholeLines(windowRef: RefObject<HTMLElement>) {
  useEffect(() => {
    const page = windowRef.current?.querySelector<HTMLElement>("[data-page]");
    const frame = page?.parentElement;
    if (!page || !frame) return;
    const fit = () => {
      // the cover stands where the text ends: at the foot, or on top of the page's scenery
      const cover = frame.querySelector(":scope > .cut-line")!;
      const under = parseFloat(getComputedStyle(cover).bottom);
      frame.style.setProperty("--cut-h", `${page.scrollTop > 0 ? 0 : cutLine(page, under)}px`);
      frame.style.setProperty("--cut-w", `${page.clientWidth}px`);
    };
    const sizes = new ResizeObserver(fit);
    sizes.observe(page);
    // What is on the page can grow and shrink too: a command prints, or clears
    if (page.firstElementChild) sizes.observe(page.firstElementChild);
    page.addEventListener("scroll", fit, { passive: true });
    return () => {
      sizes.disconnect();
      page.removeEventListener("scroll", fit);
    };
  }, [windowRef]);
}
