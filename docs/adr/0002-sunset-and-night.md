# ADR-0002: Sunset and Night, and what they change for the older rules

**Status:** accepted, 2026-12-24. Replaces point 4 of ADR-0001.
Point 1 is replaced by ADR-0003.

## Context

The site picked one of four UNIX themes at random on each visit. The text went
down to 9 px, and the icons were 16x16 in one color. It now needs one look that
reads well, by day and by night, and is still the site people know. A first try,
Slate, kept one cool gray for both photos, and it fitted neither.

## Decision

1. **The colors come from the two photos.** The preset `photo` is the default.
   `:root` holds its tokens, and its night is `@media (prefers-color-scheme: dark)`
   in CSS, so the first paint is right. A visitor reads the names Sunset and
   Night (`presetNow` in `lib/theme/presets.ts`).
2. **Motif and CDE are gone.** Console and twm stay as a choice. Git keeps the old
   code.
3. **A saved name that is no theme is dropped** before next-themes reads it
   (`ChosenThemeScript`), or it would land on the page as a class.
4. **Bevel classes stay, tokens decide.** The default look gives `bevel-out`,
   `bevel-in` and `bevel-thin` a dark outline (`--rim`, `--raised`); the two older
   themes have none.
5. **Shadows only through `--lift*`, and hard.** No `shadow-*`, no `rounded-*`,
   no `backdrop-blur`.
6. **One set of icons for all three themes,** drawn in code at 32x32. Their colors
   are the tokens `--icon-*`, so the icons, the duck, the cat and the pointer
   change with the photo. Signs are 8x8 in one color.
7. **Text sizes are eight named steps.** `theme.fontSize` in
   `tailwind.config.ts` is replaced, not extended, so `text-sm` does not exist.
8. **The wallpapers are cut by `scripts/wallpaper.mjs`** from two photos that are
   not in the repo, and only the cuts are committed.

```mermaid
flowchart LR
  V["saved theme?"] -- "none, or no theme" --> D["Sunset or Night"]
  V -- "Console or twm" --> K["the chosen theme"]
```

## Consequences

- A component works in three themes without knowing which one it is in.
- To cut a wallpaper again, someone needs the photos in `.photo/`.
- A browser without CSS `round()` stretches the wallpaper to the screen, so its
  pixels are not all the same size there.
- `text-*` steps must be listed in `lib/utils.ts` too, or `cn()` takes a size
  for a color and drops one of them.
- `components/site/Mark.tsx`, `app/opengraph-image.tsx` and the boot scene draw
  where CSS cannot reach, so they repeat a few of the colors.
