# The twenty web-ux details

One line for each detail of the `web-ux` skill: where this site has it and how it was checked, or why it does not. "Tests" are the files in `tests/`. "Code" means it was read and not tried in a browser.

1. Skeleton loaders, n/a: the text of every window is in the page, so nothing waits. The weather gets no place until there is a reading.
2. Optimistic updates, n/a: nothing here is written to a server.
3. Command menu, applies: Spotlight, on Ctrl+K and as the first row of the Applications menu. Tests: `spotlight.test.tsx`.
4. Shortcut hints, applies: beside Spotlight and shortcuts in the Applications menu. Seen in a picture of the menu. Tests: `shortcuts.test.ts`.
5. Undo toasts, applies: a closed window can be taken back from its notice, and older ones with Ctrl+Z. One notice shows at a time. Tests: `useWindowManager.test.ts`, `notify.test.ts`.
6. Stale-while-revalidate, applies: the weather on the bar shows the last reading and asks for a new one behind it. Tests: `weatherApplet.test.tsx`.
7. Pre-rendering, applies: `/` and `/resume` are built as static pages, and each may load the other ahead of the click. Checked in the output of the build. Loading ahead: code.
8. BlurHash placeholders, applies: a project's screenshots show coarse pixels until they load, never a blur. Tests: `placeholders.test.ts`.
9. View transitions, applies: between `/` and `/resume`. Inside the desktop, motion goes in steps. Code.
10. Swipe-to-dismiss sheets, applies: on a phone a window that fills the screen, and a notice. Tests: `swipe.test.ts`.
11. Interruptible animations, applies: a press on a window ends its outline, and a sheet can be caught on its way back. Tests: `transitions.test.ts`, `swipe.test.ts`.
12. Predictive back, applies: on a phone Back closes the menu or the window in front. Tests: `useBackDismiss.test.ts`.
13. Hit slop, applies: targets are 44 px for a finger. Measured at 320 and 390 px wide.
14. Safe area insets, applies: the bar, windows and icons stay clear of the notch and the home indicator. Tests: `useSafeArea.test.ts`.
15. One-time code autofill, n/a: there is no sign-in and no code to type.
16. Tabular numbers, applies: clock, music time, scores and status lines. Each digit of the font files was measured and has one width.
17. Balanced headlines, applies: headings are balanced and sentences are set `pretty`, in `app/globals.css`. Code.
18. Continuous corners, n/a: every corner is square. That is the look.
19. Idempotency keys, n/a: nothing here is sent that could be done twice.
20. Amazon safe triangle, applies: the submenus of the desktop menu. Tests: `menuAim.test.ts`.
