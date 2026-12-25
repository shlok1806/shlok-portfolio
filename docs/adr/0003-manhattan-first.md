# ADR-0003: Manhattan first, Night one click away

**Status:** accepted, 2026-12-25. Replaces point 1 of ADR-0002.

## Context

The system's light or dark setting picked the photo, so a visitor on a dark Mac
never saw Manhattan. Shlok asked where it was.

## Decision

The two photos are two presets, `photo` (Manhattan, the default, in `:root`) and
`night` (Night, `.night`). The system's setting picks nothing. A key in the bar
switches between the two, and next-themes remembers the choice and puts its class
on `<html>` from a script in `<head>`, so no other look flashes first.

```mermaid
flowchart LR
  V["saved choice?"] -- "none, or no theme" --> M["Manhattan"]
  V -- "night, tango or twm" --> K["that look"]
  M <-->|key in the bar| N["Night"]
```

## Consequences

- There are four themes. A token that Night needs is set in `.night`.
- A screenshot of Night needs `theme` and `remix-chosen`, not a dark browser.
