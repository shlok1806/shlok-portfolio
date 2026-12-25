# Third-party notices

## Opensource UI

Parts of this site are adapted from [Opensource UI](https://opensourceui.in)
([github.com/bidyut10/opensourceui](https://github.com/bidyut10/opensourceui)),
copyright (c) 2026 Bidyut Kundu, MIT License. Each adapted file carries a header
naming the source path. The adaptation rules are in
`docs/adr/0001-vendor-opensourceui-through-the-token-layer.md`.

```
MIT License

Copyright (c) 2026 Bidyut Kundu

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Adapted files

The PR that adds an adapted file adds its row here.

| In this repo | Source in opensourceui |
| --- | --- |
| `components/os/applets/Xclock.tsx` | `components/widgets/analog-clock-widget.tsx` |
| `lib/os/wallpapers.ts` (the tile patterns) | `components/background-pattern/*` |
| `components/os/apps/ShortcutsApp.tsx` | `components/text/keyboard-shortcuts-card.tsx` |
| `components/os/CopyButton.tsx` | `components/buttons/copy-button.tsx` |
| `components/os/DownloadButton.tsx` | `components/buttons/download-button.tsx` |
| `components/os/Spotlight.tsx` | `components/docks/spotlight-bar.tsx` |
| `components/os/Notifications.tsx`, `lib/os/notify.ts` | `components/notifications/system-alert-banner.tsx`, `toast-notification-banner.tsx` |
| `components/os/apps/RepoFacts.tsx` | `components/socials/github-repo-card.tsx` |
| `components/os/apps/GitLogApp.tsx` | `components/socials/github-contribution.tsx` |
| `components/os/applets/Weather.tsx`, `lib/os/weather.ts` | `components/others/weather-snapshot-card.tsx` |
| `components/os/applets/Tray.tsx` | `components/widgets/battery-face-widget.tsx`, `wifi-toggle-widget.tsx` |
| `components/os/apps/ScreenFrame.tsx` | `components/mockups/laptop-mockup-card.tsx`, `phone-mockup-card.tsx` |

## Models

Macintosh Classic by Charlie, CC-BY 3.0, modified. From
[Poly Pizza](https://poly.pizza/m/goeJLARWbs), licensed under
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The file is
`public/boot/macintosh.glb`; the intro hides its desk set and changes its
materials, shading and screen as it draws it.

## Fonts

Both fonts are in `app/fonts`, under the SIL Open Font License 1.1. The license
text of each is beside it.

| Font | Copyright | License |
| --- | --- | --- |
| Atkinson Hyperlegible | 2020 Braille Institute of America, Inc. | `app/fonts/atkinsonhyperlegible-OFL.txt` |
| Overpass Mono | 2021 The Overpass Project Authors | `app/fonts/overpassmono-OFL.txt` |

## 2048

The rules of the 2048 game in `lib/games/g2048.ts` are adapted from
[2048](https://github.com/gabrielecirulli/2048) at commit `478b6ec`
(`js/grid.js`, `js/tile.js`, `js/game_manager.js`), MIT License, copyright (c) 2014
Gabriele Cirulli. Only the game logic is taken; the font and styles are not.

```
The MIT License (MIT)

Copyright (c) 2014 Gabriele Cirulli

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

| In this repo | Source in gabrielecirulli/2048 |
| --- | --- |
| `lib/games/g2048.ts` | `js/grid.js`, `js/tile.js`, `js/game_manager.js` |

## emoji-minesweeper

The rules of the Minesweeper game in `lib/games/mines.ts` are adapted from
[emoji-minesweeper](https://github.com/muan/emoji-minesweeper) at commit `2187e37`
(`game.js`), MIT License, Copyright (c) 2019 Mu-An Chiou. Only the game logic is
taken; the emoji, images and twemoji are not.

```
MIT License

Copyright (c) 2019 Mu-An Chiou

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

| In this repo | Source in muan/emoji-minesweeper |
| --- | --- |
| `lib/games/mines.ts` | `game.js` |

## memory

The rules of the Memory game in `lib/games/memory.ts` are adapted from
[memory](https://github.com/taniarascia/memory) at commit `4c991dd`
(`js/script.babel.js`), MIT License, Copyright (c) 2018 Tania Rascia. Only the
game logic is taken; the pictures and styles are not.

```
MIT License

Copyright (c) 2018 Tania Rascia

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

| In this repo | Source in taniarascia/memory |
| --- | --- |
| `lib/games/memory.ts` | `js/script.babel.js` |

## tower

The rules of the Tower game in `lib/games/tower.ts` are adapted from
[tower_game](https://github.com/iamkun/tower_game) at commit `c6fa84a`, MIT
License, Copyright (c) 2018 BMQB, Inc. Only the game logic is taken; the
pictures, sounds, music and analytics tag are not.

```
MIT License

Copyright (c) 2018 BMQB, Inc

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

| In this repo | Source in iamkun/tower_game |
| --- | --- |
| `lib/games/tower.ts` | `src/block.js`, `src/utils.js`, `src/animateFuncs.js` |

## solitaire

The rules of the Solitaire game in `lib/games/solitaire.ts` are adapted from
[js-solitaire](https://github.com/rjanjic/js-solitaire) at commit `f67a187`,
MIT License, Copyright (c) 2021 Radovan Janjic. Only the game logic is taken;
the card pictures and styles are not.

```
MIT License

Copyright (c) 2021 Radovan Janjic

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

| In this repo | Source in rjanjic/js-solitaire |
| --- | --- |
| `lib/games/solitaire.ts` | `src/index.js` |
