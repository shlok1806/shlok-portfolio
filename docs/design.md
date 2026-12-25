# The design

One page. The names in `code` are tokens and classes in `app/globals.css` and `tailwind.config.ts`.

```mermaid
flowchart LR
  P["two photos by Shlok"] -->|scripts/wallpaper.mjs| W["wallpapers"]
  P -->|their colors| T["tokens<br/>:root and .night"]
  T --> C["classes<br/>.window .bar .sheet .bevel-*"]
  S["type steps<br/>tailwind.config.ts"] --> A["windows, menus, /resume"]
  C --> A
  O["older themes<br/>.tango .twm"] -. set every token again .-> T
```

## Idea

Today's look is the starting point. Shlok's words: "current design theme but elevated and better". So ShlokOS stays an old UNIX desktop with his photo behind it, and each part is drawn again with more care.

**Pixels are for pictures, letters are for reading.** Wallpapers, icons and edges are made of hard squares. Text is a clear, smooth typeface at a size nobody has to lean in for.

There are two looks from the two photos. **Manhattan**, a street at sunset, is what a new visitor sees, whatever their system's light or dark setting. **Night**, with a blue Earth, is one click away on the bar, and the choice is remembered.

## Type

Atkinson Hyperlegible (`font-sans`) sets everything. Overpass Mono (`font-mono`) sets the terminal and code.

| Step | Size / line | For |
| --- | --- | --- |
| `text-note` | 15 / 22 | key hints, icon names |
| `text-ui` | 16 / 22 | buttons, menus, dates |
| `text-read` | 17 / 27 | sentences in a window |
| `text-page` | 18 / 29 | sentences on a page |
| `text-lead` | 20 / 30 | the lines under a name |
| `text-head` | 24 / 30 | a heading in a window |
| `text-title` | 32 / 37 | a heading on a page |
| `text-name` | 32 to 64 | the name, once a screen |

There are no other sizes. What does not fit gets more room. Weights are 400 and 700. `.measure` keeps a line under 75 letters. The font files are in `app/fonts`.

## Color

Every color comes from the photo behind the window.

| Token | Manhattan | Night | For |
| --- | --- | --- | --- |
| `--card` | cream | near black | the page in a window |
| `--secondary` | tan | steel | frames, bar, menus |
| `--title` | amber | steel blue | the title of the window in front |
| `--accent-ink` | burnt orange | light blue | dates and links |
| `--sun` | sun yellow | amber | small lights, such as the job that runs |
| `--edge` | dark brown | pale steel | the line round a window |
| `--icon-*` | from the street | from the Earth | icons, the cat and the duck |

- `.screen` is the terminal: dark in every look.
- `--destructive`: errors, and Close under the pointer.
- Sentences have a contrast of 7 or more, small text 4.5, and edges 3 against the wallpaper.
- Components use these names, never a hex value.

## Space

Steps of 4 px. Every edge is 2 px and every corner is square. A window's page has 28 px at the sides and 20 above. `--bar-h` and `--title-h` grow for a finger. Press targets are 24 px for a mouse, 44 for a finger. A missing reading gets no place and no made-up value.

## Windows

`.window` is a frame round a `.window-well`. The title is on the left, `.studs` show where to hold it, three keys of one size are on the right.

- In front (`data-front`): title in `--title` with studs, `--lift-front`. Behind (`.titlebar-idle`): a dull title without studs, `--lift`.
- Moved or resized (`data-held`): `--lift-held`. Full screen (`data-full`): no shadow.
- Shadows are an offset, never a blur.
- The first window leaves the sun free. A new one gets a spot of its own. Without one, a small window lies in the window in front, and a large one covers what is under it whole (`lib/os/freeSpot.ts`).
- On a phone the first window is a card that leaves the sun or the Earth free. Other windows fill the screen.
- A page opens with whole lines only: a strip covers the line or the small button that its lower edge cuts, never a card (`hooks/useWholeLines.ts`).

A window has one name everywhere, and its foot says that name or a plain count. One notice shows at a time, at the lower right above the bar, and never on the title bar of the window in front.

Experience is the model for a document: where, role, dates, then the lines, in one column. The list of projects follows it.

## Icons

Drawn in code on a grid of 32 by 32 (`lib/os/objects.ts`): 64 px on the desktop, 32 in menus and on the bar. On a window of 2200 by 1200 and up the desktop grows one step (`lib/os/bigScreen.ts`): icons to 96 px, type and new windows by a quarter, and the bar and title bars with them. The cat and the duck stand on the bar's edge with their whole feet in view. Light from the upper left, and two outlines: `--icon-ink` inside, `--icon-edge` outside, so an icon stands out on any part of the photo. Signs on keys are 8 by 8 in one color (`SIGNS` in `lib/os/icons.tsx`). The wallpaper shows at a whole multiple of its size, clean, without a dither: 2 CSS pixels up to 2560 wide, 3 beyond. It fills the desktop at every size, with a tall cut for a screen held upright.

## Motion

Things move because someone moved them: an outline grows from the icon to the window, a key goes in. It goes in steps and only with transforms, so nothing on the page shifts. Only the clock moves by itself, and the boot, which any key ends, the cat and the duck, and the corn along the foot of Education, which sways while it can be seen. With reduced motion only the clock does.

## Home page

1. The page at `/` will be a page to read, not a desktop.
2. First screen: the name in shadowed block letters (`lib/ascii/block.ts`), a grid of characters drawn as SVG so that no machine's fonts change it, then the three lines of whoami at `text-lead`. It is a drawing, so it is sized from the window and not by a type step; the plain name stays for screen readers and search.
3. Under it four plain links: Resume, GitHub, LinkedIn, Email.
4. Behind it the street or the Earth, in the same pixels. Text stands on a solid plate with a 2 px edge.
5. The sun stays free, as on the desktop.
6. Then a few projects, one under the other, each with one figure drawn in pixels.
7. A figure shows one real thing the project does, never only a number.
8. Text at `text-page` in one column with `.measure`.
9. The last thing is a small screen with the desktop in it: the way into ShlokOS.
10. It reads whole without scripts.

## Never

- Text under 15 px, a pixel typeface, or grey that needs effort.
- Soft shadows, round corners, glass, purple gradients, pills, emoji.
- A dither or uneven pixels in a picture.
- Big figures as decoration, things that fade in while scrolling.
- A reading that nobody measured, or a line that says how many more lines there are.
- The look of a real product by Apple or Microsoft.
