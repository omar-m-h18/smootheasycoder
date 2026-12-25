# End-to-end checks

The app itself has no build step and no runtime dependencies. These checks use
`playwright-core` (with your system Chromium) and `axe-core` (WCAG 2.1 A/AA
scans); they are dev-only.

```bash
npm install
npm test        # starts python3 -m http.server, runs the checks (~1 minute)
```

Environment overrides:

- `CHROME_PATH` — Chromium/Chrome binary (default `/usr/bin/chromium`)
- `TEST_PORT` — local port for the static server (default `8893`)
- `SHOTS_DIR` — where failure/reference screenshots go (default `$TMPDIR/smootheasycoder-shots`)

What it covers:

- Home: unit/lesson/badge/streak counts, start options, dynamic copy, axe scan
- Static HTML/CSS lessons: tabs, live preview, hints, solution, reset dialog,
  pass/fail result panels, focus handling, persistence, completion state
- Placement: all six questions, back/next, perfect and low-score results,
  missed-question docs, retake, Route Finder badge
- JavaScript track: sandbox attributes, console output + runtime errors, source
  checks, DOM checks, click simulation, tab buffers, solution for every lesson
- Full path: all 25 lessons via their solutions (310 XP, level 7, project gating,
  finale copy)
- Backup / restore: JSON download, restore, rejection of invalid files, confirm
  guard
- Streak rules: continues from yesterday, ignores same-day repeats, resets after
  a gap, keeps best
- Malformed hashes, localStorage unavailable/corrupt, route canonicalization
- Sandbox isolation: static preview never executes scripts; JS preview cannot
  reach the parent document or its localStorage
- Mobile: 390 px and 320 px overflow checks, sticky action bar, visible header
  nav, jump-to-editor link, sticky placement actions at 320x480, axe scans
- `file://` smoke: home, lesson check and a JS lesson with console
- v1.2 quality-of-life: returning-learner start disclosure, undo after reset or
  solution, remembered tab + hints (cleared by reset all), placement draft
  resume/clear, storage-failure notices, backup buttons in the progress card
- v1.3 theme + playground: System/Light/Dark theme menu (keyboard, Escape,
  outside click, persistence, live OS change, theme-color meta, kept on reset),
  axe scans in dark (home, static + JS lessons, placement, playground, mobile),
  playground sandbox/render/console/edits/persistence/reset+undo/axe/overflow
