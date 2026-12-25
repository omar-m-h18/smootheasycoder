# smootheasycoder

**Learn to code, one small win at a time.** An interactive, browser-based coding trainer that teaches through short, auto-checked objectives and a real project — HTML, CSS and JavaScript today, grounded in official documentation.

**[Try it live →](https://omar-m-h18.github.io/smootheasycoder/)**

No signup, no backend, no API keys. Progress and code stay in your browser.

## What's inside

**25 objectives · 310 XP** across four units:

- **HTML Foundations** — 7 lessons: headings, paragraphs, links, images, lists, buttons, page structure
- **CSS Foundations** — 6 lessons: rules, classes, box model, typography, flexbox, hover
- **JavaScript Foundations** — 6 lessons: constants and `console.log`, template literals, functions, DOM queries, click events, arrays
- **Project: E-commerce storefront** — 6 steps: header, hero, product cards, styling, footer

Along the way:

- **Placement test** (6 questions) suggests a starting point; you can also pick one yourself.
- **Live workspace** — instructions beside an editor with instant preview, a console for JavaScript, auto-checked objectives, hints, a worked solution, undo after reset/solution, and remembered tabs/hints.
- **Playground** — a free HTML/CSS/JS sandbox with live preview and console. No checks, no XP; saved in this browser and included in backups.
- **Dark mode** — a header control with **Match system**, **Light** and **Dark**. Follows the OS live, remembers your choice, and passes WCAG A/AA contrast in both themes.
- **Game-like progress** — XP levels, 7 ranks, 6 badges, and a daily practice streak.
- **Backup** — export/restore progress as JSON (including playground code).
- **Grounded content** — every lesson links to the MDN (or python.org) page it was written from; nothing is invented. Python is marked "coming soon".

## Run locally

No build step and no runtime dependencies.

```bash
npm run serve        # or: python3 -m http.server 8000
# then open http://localhost:8000/
```

## Deploy to GitHub Pages

Static files on the default branch — no GitHub Actions. Push, then set **Settings → Pages → Deploy from a branch → `main` → `/ (root)`**.

## Project layout

```
index.html        app shell + inline icon sprite
css/app.css       design tokens, components, responsive rules
js/lessons.js     course content, placement test, badges, ranks
js/app.js         router, views, editor, preview, checks, state
assets/           favicon and product SVGs
tests/            end-to-end checks (dev only)
```

Lessons live in `js/lessons.js`; each has `learn`, `steps`, `hints`, `docs` (official sources), `starter`, `solution`, and declarative `checks`. See `tests/README.md` for what the end-to-end suite covers.

## Verification

```bash
npm install
npm test
```

326 end-to-end checks in headless Chromium (Playwright): every lesson solution, placement, project gating, the full path, backup/restore, streak rules, storage failure, mobile at 320–390 px, `file://`, sandbox isolation, the playground, theme switching (system/light/dark, persistence, live OS changes), and axe-core WCAG A/AA scans in both themes with no violations.

## Limits

- Progress is per-browser (backup/restore moves it manually; no accounts or sync).
- Python is planned, not implemented yet.
- An infinite loop in learner JavaScript can freeze the tab until it is closed (in lessons and in the playground).
- The color theme is a per-device preference stored separately from progress — it is not part of the backup file and is kept when you reset progress.
- The live preview shows your own page as written (usually light), even in dark mode.

## About

Built by [Omar](https://github.com/omar-m-h18) — a university student who likes to explore ideas, build things, and learn along the way.
