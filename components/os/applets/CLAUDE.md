# components/os/applets

Things that live in the panel. The contract:

- An applet renders inside the bar (`--bar-h`, more under a finger) and takes
  its height from `.bar-key` like every other panel control, so a row of them
  is always one height.
- An applet has no window of its own. If pressing it should open one, it
  calls the panel's `onLaunch` with an app id that is registered in
  `lib/os/registry.tsx`; the window is that app's, not the applet's.
- Time and network are read on the client only, after mount. The
  server renders a placeholder (`--:--`) so hydration never disagrees.
- **An applet with no reading takes no place.** The weather is `hidden` until it
  has one, the network shows only while offline, and nothing prints a
  placeholder number. They sit at the left end of the group, so nothing a
  visitor presses moves when one arrives. The clock is the exception: its dial
  and `--:--` stand until mount.
- Panel shifts are measured, not eyeballed: a buffered `layout-shift`
  PerformanceObserver after a cold load lists every element that moved.
- The panel drops some applets on a phone (the clock, the speaker). Check
  `Panel.tsx` before assuming an applet is always visible.
