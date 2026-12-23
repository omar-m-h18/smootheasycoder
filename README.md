# smootheasycoder

An interactive, attention-engaging coding trainer that teaches through small objectives, quick wins, and a real project. Write code in the browser, see it run instantly, and collect wins as you go. Every teaching point links to the official documentation it comes from.

- **Primary audience:** students, plus learners at any experience level — including AI-assisted "vibe coders" who want to understand the code they use.
- **v1 track:** HTML & CSS end-to-end (19 objectives, 250 XP), with a real-world e-commerce storefront project as the capstone. JavaScript and Python are planned next and already sourced from official documentation (MDN JS Guide, python.org tutorial).
- **No signup, no backend, no API keys, no live AI.** Progress and code live in the browser's `localStorage`.

## Run it locally

No build step, no npm install, no dependencies.

```bash
# Option 1: just open the file
xdg-open index.html

# Option 2: serve it (recommended, matches production)
python3 -m http.server 8000
# then open http://localhost:8000/
```

Keep `index.html`, `css/`, `js/` and `assets/` together, relative paths are used everywhere.

## Deploy to GitHub Pages (no GitHub Actions)

1. Create a repository and push this folder to the default branch (`main`).
2. In the repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
3. Choose branch `main` and folder `/ (root)`, then **Save**.
4. The app is served at `https://<user>.github.io/<repo>/`.

`.nojekyll` is included so Pages serves files as-is. Because the app uses hash routing (`#/lesson/...`) and relative asset paths, it works from any subpath without configuration.

## What's in v1

| Unit | Objectives | XP | What you learn |
| --- | --- | --- | --- |
| HTML Foundations | 7 lessons | 70 | `h1`, `p`, `a`, `img`, `ul`/`li`, `button`, `header`/`nav`/`main`/`footer` |
| CSS Foundations | 6 lessons | 60 | first rule, classes, box model, typography, flexbox, `:hover` |
| Project: E-commerce storefront | 6 steps | 120 | header, hero, product card, three products, flex/wrap styling, footer |

- **Placement test:** 6 questions, suggests a starting point (HTML Foundations / CSS Foundations / Storefront project). Retake anytime; review links to the docs for missed questions.
- **Pick your own starting point:** hero CTA reflects your choice; every lesson is open, project steps unlock in order.
- **Learning workspace:** split instructions + HTML/CSS editor with live preview (sandboxed iframe, scripts disabled), auto-checked objectives, per-lesson starter code, progressive hints, "Reset code", and persistent code/progress.
- **Game-like progression:** levels every 50 XP with rank titles, 5 badges, success panels with XP and level-up feedback.
- **Strict content grounding:** every "Official docs" list links the pages the lesson was written from. No hints are generated at runtime; they are curated in `js/lessons.js` and match the docs.

## UI / UX notes

- Accessible landmarks, skip link, focus moved to the heading on route changes, visible focus rings, AA color contrast, `aria-live` check results, native `<dialog>` confirmations, `prefers-reduced-motion` support.
- Editor: `Tab` inserts two spaces, `Esc` then `Tab` leaves the editor, `Ctrl`/`Cmd` + `Enter` runs the check; HTML/CSS tabs follow the WAI-ARIA tabs pattern with arrow keys.
- Mobile: single column, sticky action bar, no horizontal overflow at 390 px.
- Safety: learner code runs in `<iframe sandbox="allow-same-origin">` with no `allow-scripts`, so only HTML/CSS renders and checks can inspect the DOM.
- No living creatures appear anywhere; visuals are geometric icons, a bot logo, and inanimate product illustrations. UI is hand-written CSS with system fonts and inline SVG — no external network requests except doc links you choose to open.

## Project layout

```
index.html              app shell + inline SVG icon sprite
css/app.css             design tokens, components, responsive rules
js/lessons.js           course content, placement test, badges, ranks
js/app.js               hash router, views, editor, preview, checks, state
assets/favicon.svg      robot logo mark
assets/products/*.svg   product illustrations used in lessons/project
.nojekyll               disable Jekyll processing on GitHub Pages
```

## Adding or editing content

All course content lives in `js/lessons.js`. A lesson has:

- `learn` (paragraphs; `` ~code~ `` renders as inline code, `**text**` as bold)
- `steps`, `hints`, `docs` (`{ title, url }` pointing at official docs), `xp`
- `starter` / `solution` (`{ html, css }`; project steps share `projectBase` and a single persisted buffer)
- `checks`: declarative checks evaluated against the preview iframe DOM:
  - `exists`, `count`, `text`, `attr`, `allAttr` (HTML/DOM)
  - `cssRule` (selector + property exists in a stylesheet rule via CSSOM), `cssComputed` (computed value), `order` (document order)

If you add a teaching claim, link the official page that states it. Keep sources to MDN Web Docs / WHATWG for HTML & CSS and python.org for Python.

## Verification

Verified on 2026-12-23 with headless Chromium (Playwright) against a local static server and `file://`:

- 144 checks passed across home, lessons, placement, project, reset flow, mobile (390 px) and persistence — including every lesson's solution passing its own checks, XP total 250, level 6, badge states, locked-step redirects, preview reload keeping scroll position, and no console errors or failed requests.
- axe-core WCAG 2.1 A/AA scans returned no violations on home, a lesson, placement result, completed home, and mobile home/lesson.

## Known limits (v1)

- Progress is per-browser; clearing site data or another device starts fresh.
- JavaScript and Python tracks are shown as "coming soon" with official source links only.
- Images are local SVGs; lessons expect the `assets/products/` paths shown in the tasks.
