# smootheasycoder

An interactive, attention-engaging coding trainer that teaches through small objectives, quick wins, and a real project. Write code in the browser, see it run instantly, and collect wins as you go. Every teaching point links to the official documentation it comes from.

- **Primary audience:** students, plus learners at any experience level — including AI-assisted "vibe coders" who want to understand the code they use.
- **Path in v1.2:** HTML Foundations → CSS Foundations → JavaScript Foundations → the e-commerce storefront project. **25 objectives, 310 XP.** Python is the next planned track (docs linked, nothing claimed yet).
- **No signup, no backend, no API keys, no live AI.** Progress and code live in the browser's `localStorage`; a backup/restore file lets you keep them safe.

## Run it locally

No build step and no runtime dependencies.

```bash
# Option 1: just open the file
xdg-open index.html

# Option 2: serve it (recommended, matches production)
npm run serve        # or: python3 -m http.server 8000
# then open http://localhost:8000/
```

Keep `index.html`, `css/`, `js/` and `assets/` together; relative paths are used everywhere.

## Deploy to GitHub Pages (no GitHub Actions)

1. Create a repository and push this folder to the default branch (`main`).
2. In the repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
3. Choose branch `main` and folder `/ (root)`, then **Save**.
4. The app is served at `https://<user>.github.io/<repo>/`.

`.nojekyll` is included so Pages serves files as-is. Because the app uses hash routing (`#/lesson/...`) and relative asset paths, it works from any subpath without configuration.

## What's in v1.2

| Unit | Objectives | XP | What you learn |
| --- | --- | --- | --- |
| HTML Foundations | 7 lessons | 70 | `h1`, `p`, `a`, `img`, `ul`/`li`, `button`, `header`/`nav`/`main`/`footer` |
| CSS Foundations | 6 lessons | 60 | first rule, classes, box model, typography, flexbox, `:hover` |
| JavaScript Foundations | 6 lessons | 60 | `const` + `console.log`, template literals, functions, `querySelector` + `textContent`, `addEventListener("click")`, arrays with `map`/`join` + `innerHTML` |
| Project: E-commerce storefront | 6 steps | 120 | header, hero, product card, three products, flex/wrap styling, footer |

- **Placement test:** 6 HTML/CSS questions; suggests HTML Foundations, CSS Foundations, or JavaScript Foundations. Retake anytime; missed questions link to the official docs. It autosaves a draft in `sessionStorage` — a reload, an accidental Exit, or leaving the page resumes the test where you left off; the draft is cleared when you finish, retake, or reset all, and naturally goes away when the tab closes.
- **Pick your own starting point:** four one-click starts (HTML / CSS / JavaScript / storefront project) or the placement test. Every lesson stays open, so you can revisit; project steps unlock in order. Once you've started, these collapse behind a labelled **Change starting point** disclosure so "Continue" stays the primary action.
- **Learning workspace:** split instructions + editor with live preview, auto-checked objectives, per-lesson starter code, progressive hints, a worked solution once every hint is revealed, "Reset code", line numbers, syntax highlighting for HTML/CSS/JS, and persistent code/progress.
- **v1.2 quality-of-life:** an **Undo** appears after Reset code or loading a solution (cleared as soon as you type); each lesson remembers your last editor tab and how many hints you'd revealed (Reset all clears both); a small **Saved / Saving… / Not saved** status sits in the editor footer — if the browser blocks storage, it says so instead of silently losing progress, and the home page shows a warning banner with a backup button; backup/restore buttons sit right in the progress card next to the rest of your stats.
- **JavaScript lessons really run:** a JS tab, a Console panel under the preview showing `console.log()` output and runtime errors, DOM checks that inspect the running page, click simulation for the events lesson, and source checks for the syntax each lesson teaches.
- **Game-like progression:** levels every 50 XP with 7 rank titles, 6 badges, a practice streak (days in a row with a newly completed win), and success panels with XP, level-up and badge feedback.
- **Progress backup:** download a JSON backup and restore it on the same or another browser (validated, with confirmation before replacing existing progress).
- **Strict content grounding:** every "Official docs" list links the pages the lesson was written from (MDN for HTML/CSS/JS, python.org for the planned Python track). No hints are generated at runtime; they are curated in `js/lessons.js`.

## UI / UX notes

- Accessible landmarks, skip link, focus moved to the heading on route changes, visible focus rings, AA color contrast, `aria-live` check results, native `<dialog>` confirmations, `prefers-reduced-motion` support.
- Editor: `Tab` inserts two spaces, `Esc` then `Tab` leaves the editor, `Ctrl`/`Cmd` + `Enter` runs the check; HTML / CSS / JS tabs follow the WAI-ARIA tabs pattern with arrow/Home/End keys.
- Mobile: single column, sticky action bar, no horizontal overflow down to 320 px. Header nav (Path · Placement) stays visible at every width — the wordmark shortens to its mark below 440 px instead of hiding navigation. Lessons get a **Jump to code editor** link where the layout stacks, action buttons are 44 px tall on touch widths, and result cards expand to 220 px so failed checks stay readable. Placement's Next/Back bar is sticky on small or short screens.
- Safety: HTML/CSS lessons render in `<iframe sandbox="allow-same-origin">` with no `allow-scripts`, so scripts never run and checks can read the DOM. JavaScript lessons use `<iframe sandbox="allow-scripts">` **only** — an opaque origin that can't touch the parent page or its `localStorage`; a small trusted harness inside the frame evaluates output/DOM checks and replies via `postMessage`.
- No living creatures appear anywhere; visuals are geometric icons, a bot logo, and inanimate product illustrations. UI is hand-written CSS with system fonts and inline SVG — no external network requests except doc links you choose to open.

## Project layout

```
index.html              app shell + inline SVG icon sprite
css/app.css             design tokens, components, responsive rules
js/lessons.js           course content, placement test, badges, ranks
js/app.js               hash router, views, editor, preview, checks, state
assets/favicon.svg      robot logo mark
assets/products/*.svg   product illustrations used in lessons/project
tests/                  end-to-end checks (dev only — see tests/README.md)
package.json            dev dependencies for tests only (no runtime deps)
.nojekyll               disable Jekyll processing on GitHub Pages
```

## Adding or editing content

All course content lives in `js/lessons.js`. A lesson has:

- `learn` (paragraphs; `` ~code~ `` renders as inline code, `**text**` as bold).
  Inside prose, a backslash-escaped backtick (`` \` ``) renders as a literal
  backtick, so template-literal syntax can be shown inside `` ~...~ ``.
- `steps`, `hints`, `docs` (`{ title, url }` pointing at official docs), `xp`
- `starter` / `solution` (`{ html, css }`; JavaScript lessons add `"js": true`,
  `defaultTab: 'js'` and a `js` buffer; project steps share `projectBase` and a
  single persisted buffer)
- `checks`: declarative checks evaluated against the preview:
  - HTML/CSS lessons (parent reads the DOM): `exists`, `count`, `text`, `attr`,
    `allAttr`, `imagesLoaded`, `cssRule` (selector + property via CSSOM),
    `cssComputed`, `order`
  - JavaScript lessons (sandboxed frame + parent): `source` (substring checks on
    the JS buffer), `output` (console text contains), `domText`, `domCount`,
    `domExists` (evaluated inside the frame), plus an optional lesson-level
    `clicks: ['#selector']` that the harness clicks before evaluating.

If you add a teaching claim, link the official page that states it. Keep sources to MDN Web Docs / WHATWG for HTML, CSS and JavaScript, and python.org for Python.

## Verification

Run the checks yourself:

```bash
npm install
npm test
```

Verified on 2026-12-25 with headless Chromium (Playwright) against a local static server and `file://`:

- **265 checks passed** across home, static lessons, JavaScript lessons (console, errors, source/DOM/output checks, click events, sandbox isolation), placement (including draft resume), project gating, the full 25-lesson path (310 XP, level 7, all badges reachable), backup/restore, streak rules, malformed routes, storage failures (including the "Not saved" status and home warning), mobile (390 px, 320 px and 320×480), the v1.2 quality-of-life features, and `file://`.
- Every lesson's solution passes its own checks; axe-core WCAG 2.1 A/AA scans report no violations on home (fresh, returning and complete), static and JavaScript lessons, placement, and mobile views.

## Known limits (v1.2)

- Progress is per-browser. Backup/restore moves it manually; there is no account or sync.
- Python is shown as "coming soon" with its official source link only.
- Learner JavaScript runs in the page's renderer; an infinite loop in learner code can freeze the tab until it is closed (same as most in-browser editors).
- There is no free-play playground yet — experimentation happens inside lessons (code and CSS/JS tabs are editable in every lesson).
- Images are local SVGs; lessons expect the `assets/products/` paths shown in the tasks.
- Undo for Reset code / Load solution covers only the most recent replacement in the current visit; it is not a full version history. Remembered tabs/hints live in `localStorage` alongside progress and are wiped by Reset all.
- When the browser blocks `localStorage`, progress still works for the visit in memory, but the backup file lives only in that tab — the UI warns about this but cannot save it for you.
