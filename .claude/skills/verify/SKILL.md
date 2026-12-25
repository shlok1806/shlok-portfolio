---
name: verify
description: Build, run and drive the ShlokOS portfolio desktop to observe a change at its real surface (the browser). Use when verifying a diff in this repo.
---

# Verifying shlok-portfolio

The surface is **pixels in a browser**. Everything user-facing is a client-rendered
window manager, so nothing is observable from stdout: you have to boot the desktop
and drive it.

## Build and serve

Verify against a **production** build. The dev server is fine for iterating but it
recompiles under you and has burned a session already.

```sh
cd /Users/shlokthakkar/shlok-portfolio
pkill -9 -f next-server          # see gotcha below
rm -rf .next && npm run build
(npm run start -- -p 3005 &)     # any free port; 3000/3001 collide with dev
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3005/
```

**Gotcha that will cost you 20 minutes:** the running process is named
`next-server`, *not* `next start`. `pkill -f "next start"` silently matches
nothing, the old server keeps the port, and it serves a `.next` that the new build
has overwritten. The symptom is an **unstyled page and HTTP 400 on the CSS** — it
looks like the build dropped its stylesheet. Always `pkill -9 -f next-server` and
confirm with `curl` on the `/_next/static/css/...` href from the page HTML.

## Drive it

`chrome-devtools-axi` works well here:

```sh
npx -y chrome-devtools-axi emulate --viewport "1440x900x1"
npx -y chrome-devtools-axi open http://localhost:3005
npx -y chrome-devtools-axi screenshot shot.png
```

- **Screenshot paths resolve against the bridge's own cwd**, not yours. `cd` to a
  scratch dir and use a bare filename; absolute paths report success and write
  nothing.
- **Take snapshot refs fresh.** Refs (`uid=g227:35_3`) go stale on reload and a
  stale click silently lands on a different element — a tube-selector click looked
  like an off-by-one bug until re-tested with fresh refs.
- The boot (a 3D Macintosh being plugged in, about 2.3s, on every page load) skips on any key, click or tap, on reduced motion, when
  the tab is hidden, without WebGL, or when the scene is not ready in 4s. It also fades
  out after 5s, or at once on a machine that draws it too slowly, which headless Chrome's
  SwiftShader does: use `?boot-at` to look at it there. The console says which.
- **`?boot-at=<seconds>`** holds the boot on one frame of its performance, e.g.
  `?boot-at=0.65` as the plug goes home or `?boot-at=2.25` for the last frame before the handoff,
  which should match the live desktop pixel for pixel. Headless Chrome renders it
  with SwiftShader, in the boot worker (`components/os/boot/scene.worker.tsx`);
  browsers without OffscreenCanvas get the main-thread stage and a grey boot screen.

## State that changes what you see

All in `localStorage`; set it, then `location.reload()`:

| key | effect |
|---|---|
| `theme` + `remix-chosen` | pins a tube (`photo`, `night`, `tango`, `twm`); a `theme` without `remix-chosen` is **dropped**, and every visit gets the default look |
| `os-wallpaper` | `street` (Shlok's photos, the default), `stipple`, `horizon`, `contour`, `stars`, `plasma`; unset = the tube's own default |
| `os-icons` | saved icon positions, JSON `{id:{x,y}}` |

`remix-chosen` matters: forget it and the reload drops your theme and shows
Manhattan. The system's light or dark setting changes nothing.

## Flows worth driving

- **All four tubes** (Manhattan, Night, Console and twm) — every token repaints; a change
  that reads fine on the default look can vanish on Console.
- **Photo vs generated wallpaper** — desktop icon labels take a different treatment
  over a photograph (a plate) than over a generated backdrop (theme colours).
- **Touch layout** — `emulate --viewport "390x844x3,mobile,touch"`. `useCoarsePointer`
  keys off `(pointer: coarse)`, so a plain resize does *not* exercise it.
- **/resume** — server-rendered, deliberately unthemed, printable.

## Measuring instead of eyeballing

Geometry and computed style are stronger evidence than a screenshot:

```sh
npx -y chrome-devtools-axi eval "() => [...document.querySelectorAll('[data-window]')]
  .map(w => { const r = w.getBoundingClientRect();
    return w.getAttribute('aria-label') + ' ' + Math.round(r.y) + '..' + Math.round(r.bottom) })"
```

Good probes: stale off-screen `os-icons` (must clamp inside the viewport), short
viewports (window auto-layout must fall back), and non-integer icon scales.

**Safe-area insets** cannot be emulated by a viewport alone; override the
properties the layout reads, then tell the desktop:

```sh
npx -y chrome-devtools-axi eval "() => { const s = document.documentElement.style;
  s.setProperty('--safe-top', '47px'); s.setProperty('--safe-bottom', '34px');
  window.dispatchEvent(new Event('resize')) }"
```

Landscape on a notched phone is `0 47 21 47` (top right bottom left).

**Target size**: hit-test, do not trust the drawn box - `.hit-slop` grows a
target with an invisible `::after`, and the resize corners are clipped to an L.
Scan `document.elementFromPoint` around each control. Chrome answers for a
box up to a pixel before its top and left edges, so a scan reads every target
one pixel larger than it is; compare before and after with the same scan.
