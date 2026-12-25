import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const axeSource = require('axe-core').source;

// The app itself has no dependencies; this end-to-end check needs dev deps:
//   npm install && npm test
// Override CHROME_PATH if Chromium is not at /usr/bin/chromium.
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.TEST_PORT || 8893);
const BASE = `http://127.0.0.1:${PORT}/`;
const CHROME = process.env.CHROME_PATH || '/usr/bin/chromium';
const SHOTS = process.env.SHOTS_DIR || path.join(os.tmpdir(), 'smootheasycoder-shots');
fs.mkdirSync(SHOTS, { recursive: true });

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: APP, stdio: 'ignore' });
process.on('exit', () => { try { server.kill('SIGKILL'); } catch {} });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(BASE); if (r.ok) return; } catch {}
    await sleep(100);
  }
  throw new Error('server did not start');
}

const failures = [];
const notes = [];
let passCount = 0;
function check(cond, label, detail) {
  if (cond) { passCount++; notes.push('PASS  ' + label); }
  else {
    failures.push('FAIL  ' + label + (detail !== undefined ? ' — ' + String(detail).slice(0, 400) : ''));
    console.log('FAIL', label, detail !== undefined ? String(detail).slice(0, 300) : '');
  }
}
const t0 = Date.now();
function section(name) { console.log('\n--- ' + name + '  (' + Math.round((Date.now() - t0) / 1000) + 's)'); }

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const IGNORABLE = [/Blocked script execution/, /Failed to load resource/, /net::ERR_/, /notDefined is not defined/, /Unexpected token '='/];
async function newPage(opts = {}) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1366, height: 900 } }, opts));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => {
    if (IGNORABLE.some((re) => re.test(e.message))) return;
    errors.push('pageerror: ' + e.message + ' | ' + String(e.stack || '').split('\n').slice(0, 4).join(' / '));
  });
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (IGNORABLE.some((re) => re.test(t))) return;
    errors.push('console: ' + t);
  });
  return { ctx, page, errors };
}

async function runAxe(page, label) {
  try {
    await page.addScriptTag({ content: axeSource });
    const res = await page.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
    });
    if (res.length) {
      check(false, 'axe ' + label + ': no WCAG A/AA violations', JSON.stringify(res));
    } else {
      check(true, 'axe ' + label + ': no WCAG A/AA violations');
    }
  } catch (e) {
    check(false, 'axe ' + label + ' ran', e.message);
  }
}

async function waitResult(page) {
  await page.waitForFunction(() => {
    const c = document.querySelector('#check-result .result-card');
    return c && (c.classList.contains('is-pass') || c.classList.contains('is-fail'));
  }, null, { timeout: 8000 });
  await sleep(80);
  return page.evaluate(() => {
    const c = document.querySelector('#check-result .result-card');
    return { pass: c.classList.contains('is-pass'), text: c.innerText.replace(/\n+/g, ' | ') };
  });
}

async function loadLesson(page, id) {
  await page.goto(BASE + '#/lesson/' + id, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction((h) => location.hash === h, '#/lesson/' + id);
  await page.waitForSelector('#code-editor');
  // A hash-only navigation renders on hashchange; wait one frame so the
  // previous lesson's DOM is replaced before callers interact with it.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function revealSolution(page, id) {
  for (let k = 0; k < 10; k++) {
    const b = page.locator('#hint-btn');
    if (await b.isHidden()) break;
    await b.click();
  }
  const sol = page.locator('#solution-btn');
  if (await sol.isVisible()) {
    await sol.click();
    await page.click('#dialog-confirm');
    await page.waitForFunction(() => /Solution loaded/.test(document.querySelector('#toast-region').textContent), null, { timeout: 4000 });
    await sleep(120);
  }
}

async function solutionCheck(page, id) {
  await loadLesson(page, id);
  await revealSolution(page, id);
  await page.click('[data-action="check"]');
  return waitResult(page);
}

const DATA_INFO = await (async () => {
  const { ctx, page } = await newPage();
  await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
  const info = await page.evaluate(() => {
    const D = window.SEC_DATA;
    const flat = [];
    D.units.forEach((u) => u.lessons.forEach((l) => flat.push({ id: l.id, unit: u.id, xp: l.xp, js: !!l.js, project: !!u.project })));
    return { units: D.units.map((u) => ({ id: u.id, count: u.lessons.length })), flat, totalXp: flat.reduce((s, l) => s + l.xp, 0) };
  });
  await ctx.close();
  return info;
})();

try {
  await waitForServer();

  // ===================================================================== A. home
  section('A. home (fresh)');
  {
    const { ctx, page, errors } = await newPage();
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    check((await page.textContent('#hero-title')).includes('small win'), 'home hero title renders');
    check((await page.locator('.unit-card').count()) === 4, 'home shows 4 unit cards');
    check((await page.locator('a.lesson-row').count()) === 20, 'home shows 20 open lesson links', await page.locator('a.lesson-row').count());
    check((await page.locator('.lesson-row.is-locked').count()) === 5, 'home shows 5 locked project steps');
    check((await page.locator('.badge-card').count()) === 6, 'home shows 6 badge cards');
    check((await page.locator('.start-option').count()) === 5, 'home shows 5 start options (4 picks + placement)');
    check((await page.locator('.start-option.is-placement').count()) === 1, 'placement option is present');
    check((await page.textContent('.level-stats')).includes('Streak'), 'home level card shows streak stat');
    check(/0\s*days/.test((await page.locator('.level-stats').innerText()).replace(/\n+/g, ' ')), 'fresh streak is 0 days', (await page.locator('.level-stats').innerText()).replace(/\n+/g, ' '));
    check((await page.textContent('#path-title')).length > 0 && (await page.locator('#path-title').locator('xpath=..').innerText()).includes('25 short wins across 4 units'), 'path copy uses dynamic counts', await page.locator('#path-title').locator('xpath=..').innerText());
    check((await page.locator('.footer-tools .btn').count()) === 0, 'home footer no longer duplicates the backup tools');
    check((await page.locator('.level-tools .btn').count()) === 2, 'progress card has backup and restore buttons');
    check((await page.locator('.page-footer .footer-reset').count()) === 1, 'reset all stays in the footer');
    check((await page.locator('.upcoming-card').count()) === 1 && (await page.textContent('.upcoming-card')).includes('Python'), 'whats next lists Python only');
    check((await page.textContent('#header-status')).includes('LV 1'), 'header shows LV 1');
    check((await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), 'desktop home has no horizontal overflow');
    await page.screenshot({ path: SHOTS + '/home-fresh.png', fullPage: true });
    await runAxe(page, 'home fresh');
    check(errors.length === 0, 'home fresh: no page/console errors', errors.join(' ;; '));
    await ctx.close();
  }

  // ===================================================================== B. static lesson flow
  section('B. static lesson flow');
  {
    const { ctx, page, errors } = await newPage();
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.click('a.lesson-row >> nth=0');
    await page.waitForSelector('#code-editor');
    const def = await page.evaluate(() => ({ hash: location.hash, title: document.querySelector('#lesson-title').textContent, tabs: Array.from(document.querySelectorAll('.editor-tabs .tab')).map((t) => t.textContent + (t.getAttribute('aria-selected') === 'true' ? '*' : '')) }));
    check(def.title === 'Your first heading', 'lesson 1 opens', def.title);
    check(def.tabs.join(',') === 'HTML*,CSS', 'static lesson shows 2 tabs, HTML selected', def.tabs.join(','));
    check((await page.getAttribute('#preview', 'sandbox')) === 'allow-same-origin', 'static preview iframe sandbox is allow-same-origin');
    check((await page.locator('.console-pane').count()) === 0, 'static lesson has no console pane');
    check((await page.locator('.docs-list .doc-link').count()) >= 1, 'lesson links official docs');
    check((await page.getAttribute('.docs-list .doc-link', 'rel')) === 'noopener noreferrer', 'docs links use rel=noopener noreferrer');
    check((await page.getAttribute('.docs-list .doc-link', 'target')) === '_blank', 'docs open in a new tab');
    check(await page.locator('#preview-empty').isVisible(), 'preview empty overlay shows for a blank starter');
    // tab keyboard
    await page.focus('#tab-html');
    await page.keyboard.press('ArrowRight');
    check((await page.getAttribute('#tab-css', 'aria-selected')) === 'true' && (await page.textContent('#editor-label')) === 'CSS code editor', 'ArrowRight selects CSS tab and updates editor label');
    check((await page.textContent('#editor-lang')) === 'CSS', 'editor language label follows tab');
    await page.keyboard.press('ArrowLeft');
    check((await page.getAttribute('#tab-html', 'aria-selected')) === 'true', 'ArrowLeft returns to HTML tab');
    // wrong code
    await page.fill('#code-editor', '<h1></h1>');
    await page.click('[data-action="check"]');
    let r = await waitResult(page);
    check(!r.pass && r.text.includes('to fix') && r.text.includes('h1'), 'empty heading fails with a clear message', r.text);
    // touch live preview? preview does not show empty text
    // editor typing → line numbers & highlight
    await page.fill('#code-editor', '<h1>Circuit &amp; Co.</h1>\n<p>Hello</p>');
    await sleep(450);
    check(await page.locator('#preview-empty').isHidden(), 'preview empty overlay hides once content renders');
    check((await page.locator('#editor-gutter span').count()) === 2, 'gutter shows 2 lines after typing', await page.locator('#editor-gutter span').count());
    check((await page.locator('#code-highlight-code .tok-tag').count()) >= 2, 'syntax highlight marks tags');
    // hints
    check(await page.locator('#hint-list').isHidden(), 'hints start hidden');
    await page.click('#hint-btn');
    check((await page.locator('#hint-list li').count()) === 1, 'first hint shown');
    await page.click('#hint-btn');
    check((await page.locator('#hint-list li').count()) === 2, 'second hint shown');
    check(await page.locator('#hint-btn').isHidden(), 'hint button hides after all hints');
    check(await page.locator('#hint-foot').isVisible(), 'hint footnote appears');
    check(await page.locator('#solution-btn').isVisible(), 'solution button offered after all hints');
    // pass
    await page.click('[data-action="check"]');
    r = await waitResult(page);
    check(r.pass && r.text.includes('+10 XP'), 'correct code passes and awards +10 XP', r.text);
    check((await page.textContent('#header-status')).includes('10 XP'), 'header XP updates to 10');
    check(await page.locator('.done-note').count() === 1, 'completion note appears in the info pane');
    const state1 = await page.evaluate(() => JSON.parse(localStorage.getItem('smootheasycoder:v1') || 'null'));
    check(state1 && state1.completed && state1.completed['html-heading'], 'completion persisted to localStorage');
    check(state1.streak && state1.streak.count === 1, 'first win starts a 1-day streak', state1.streak);
    check((await page.locator('#check-result').innerText()).includes('Win unlocked'), 'pass panel says win unlocked');
    const nextHref = await page.getAttribute('#action-buttons a.btn-primary', 'href');
    check(nextHref === '#/lesson/html-paragraph', 'primary next button points to next lesson', nextHref);
    // focus stays on primary after keyboard check? (clicked with mouse → keepFocus true since focus inside action bar)
    const focusAfterPass = await page.evaluate(() => document.activeElement && document.activeElement.textContent.trim());
    check(/Next:/.test(focusAfterPass), 'focus moves to the primary next button after a passed check', focusAfterPass);
    // edit after pass brings check button back
    await page.fill('#code-editor', '<h1>Edited again</h1>');
    check((await page.locator('#action-buttons [data-action="check"]').count()) === 1, 'editing a completed lesson brings Check my work back');
    await sleep(450);
    // preview reflects the edited heading
    const previewText = await page.evaluate(() => { const f = document.querySelector('#preview'); return f.contentDocument && f.contentDocument.body ? f.contentDocument.body.textContent : ''; });
    check(previewText.includes('Edited again'), 'live preview updates after debounce', previewText);
    // reload → persisted code + completion + XP
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#code-editor');
    check((await page.inputValue('#code-editor')).includes('Edited again'), 'saved code restored after reload');
    check((await page.textContent('#header-status')).includes('10 XP'), 'XP persists after reload');
    check(await page.locator('.done-note').count() === 1, 'completed note shows on revisit');
    await page.click('[data-action="check"]');
    r = await waitResult(page);
    check(r.pass && r.text.includes('Still passing'), 're-check shows still-passing state and no second XP', r.text);
    const xpAfter = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('smootheasycoder:v1')); return Object.keys(s.completed).length; });
    check(xpAfter === 1, 're-check does not double count completions');
    // reset code: cancel then confirm
    await page.click('#reset-code');
    await sleep(120);
    await page.keyboard.press('Escape');
    await sleep(150);
    check((await page.inputValue('#code-editor')).includes('Edited again'), 'reset dialog cancel keeps code');
    await page.click('#reset-code');
    await page.click('#dialog-confirm');
    await page.waitForFunction(() => /Starter code restored/.test(document.querySelector('#toast-region').textContent), null, { timeout: 3000 });
    check((await page.inputValue('#code-editor')).includes('Write your heading below'), 'reset dialog confirm restores starter', await page.inputValue('#code-editor'));
    // shortcut: Ctrl+Enter from editor fails (starter) and keeps focus
    await page.focus('#code-editor');
    await page.keyboard.press('Control+Enter');
    r = await waitResult(page);
    check(!r.pass, 'Ctrl+Enter runs the check from the editor');
    check((await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'code-editor', 'focus stays in editor after keyboard check');
    // Esc then Tab leaves editor
    await page.keyboard.press('Escape');
    await page.keyboard.press('Tab');
    check((await page.evaluate(() => document.activeElement && document.activeElement.id)) !== 'code-editor', 'Esc then Tab moves focus out of editor');
    await runAxe(page, 'lesson static');
    check(errors.length === 0, 'static lesson: no page/console errors', errors.join(' ;; '));
    await ctx.close();
  }

  // ===================================================================== C. placement (fresh contexts)
  section('C. placement');
  {
    const { ctx, page } = await newPage();
    await page.goto(BASE + '#/placement', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#placement-start');
    check((await page.locator('#placement-title').count()) === 1, 'placement intro renders');
    await page.click('#placement-start');
    const answers = await page.evaluate(() => window.SEC_DATA.placement.questions.map((q) => q.answer));
    for (let i = 0; i < answers.length; i++) {
      await page.waitForSelector('#placement-form');
      check((await page.locator('#placement-next').isDisabled()), 'next disabled before choosing on Q' + (i + 1));
      await page.click(`.choice:nth-child(${answers[i] + 1}) input`);
      check(!(await page.locator('#placement-next').isDisabled()), 'next enabled after choosing on Q' + (i + 1));
      if (i === 2) {
        await page.click('#placement-back');
        await page.waitForSelector('#placement-form');
        check((await page.locator('.choice.is-selected').count()) === 1, 'back keeps the previous answer selected');
        await page.click('#placement-next');
      }
      await page.click('#placement-next');
    }
    await page.waitForSelector('#result-title');
    check((await page.textContent('#result-title')) === 'JavaScript Foundations', 'perfect score suggests JavaScript Foundations', await page.textContent('#result-title'));
    check((await page.locator('.score-line').innerText()).includes('6 of 6'), 'score line shows 6 of 6');
    check((await page.locator('.review-list').count()) === 0, 'perfect score has no missed-question review');
    const earlier = page.locator('.result-actions a', { hasText: 'One step earlier' });
    check((await earlier.count()) === 1 && (await earlier.textContent()).includes('Your first CSS rule'), 'one-step-earlier link points at CSS Foundations');
    await page.click('.result-actions a.btn-primary');
    await page.waitForSelector('#code-editor');
    check((await page.evaluate(() => location.hash)) === '#/lesson/js-console', 'start link opens the JS lesson', await page.evaluate(() => location.hash));
    check((await page.locator('#action-buttons [data-action="check"]').count()) === 1, 'JS lesson check button present');
    check((await page.evaluate(() => JSON.parse(localStorage.getItem('smootheasycoder:v1')).placement.lessonId)) === 'js-console', 'placement result stored');
    // route-finder badge check after going home (choseStart or placement done)
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    const earned = await page.evaluate(() => Array.from(document.querySelectorAll('.badge-card.is-earned .badge-title')).map((e) => e.textContent));
    check(earned.includes('Route Finder'), 'Route Finder badge earned after placement/start', earned.join(','));
    await runAxe(page, 'home after placement');
    await ctx.close();

    const low = await newPage();
    await low.page.goto(BASE + '#/placement', { waitUntil: 'domcontentloaded' });
    await low.page.click('#placement-start');
    for (let i = 0; i < 6; i++) {
      await low.page.waitForSelector('#placement-form');
      const answers2 = await low.page.evaluate(() => window.SEC_DATA.placement.questions.map((q) => q.answer));
      const wrong = (answers2[i] + 1) % 4;
      await low.page.click(`.choice:nth-child(${wrong + 1}) input`);
      await low.page.click('#placement-next');
    }
    await low.page.waitForSelector('#result-title');
    check((await low.page.textContent('#result-title')) === 'HTML Foundations', 'low score suggests HTML Foundations');
    check((await low.page.locator('.review-list li').count()) === 6, 'low score review lists all missed questions');
    check((await low.page.locator('.review-list .doc-link').count()) === 6, 'every missed question links official docs');
    check((await low.page.locator('.result-actions a', { hasText: 'One step earlier' }).count()) === 0, 'no earlier-step link for the first band');
    await low.page.click('#placement-retake');
    await low.page.waitForSelector('#placement-form');
    check((await low.page.inputValue('.choice input')) !== null && !(await low.page.locator('.choice.is-selected').count()), 'retake restarts with cleared answers');
    await runAxe(low.page, 'placement question');
    await low.ctx.close();
  }

  // ===================================================================== D. JS track
  section('D. JavaScript track');
  {
    const { ctx, page, errors } = await newPage();
    await loadLesson(page, 'js-console');
    check((await page.locator('.editor-tabs .tab').allTextContents()).join(',') === 'HTML,CSS,JS', 'JS lessons have HTML, CSS and JS tabs');
    check((await page.getAttribute('#tab-js', 'aria-selected')) === 'true', 'JS tab selected by default on a JS lesson');
    check((await page.textContent('#editor-label')) === 'JavaScript code editor', 'editor label names JavaScript');
    check((await page.textContent('#editor-lang')) === 'JS', 'editor footer shows JS');
    check((await page.getAttribute('#preview', 'sandbox')) === 'allow-scripts', 'JS preview sandbox is allow-scripts only (opaque origin)');
    check((await page.locator('.console-pane').count()) === 1, 'JS lesson renders the console pane');
    check((await page.locator('#console-output .console-empty').count()) === 1, 'console starts with an empty hint');
    check((await page.locator('#code-editor').getAttribute('placeholder')).includes('JavaScript'), 'JS editor placeholder is JS-specific');
    // starter check fails with 2 things
    await page.click('[data-action="check"]');
    let r = await waitResult(page);
    check(!r.pass && r.text.includes('2 things to fix'), 'JS starter fails with 2 checks to fix', r.text);
    // live console as you type
    await page.fill('#code-editor', 'console.log("Hello from the console");\n');
    await page.waitForFunction(() => document.querySelector('#console-output').textContent.includes('Hello from the console'), null, { timeout: 4000 }).catch(() => {});
    check((await page.locator('#console-output').innerText()).includes('Hello from the console'), 'console.log output appears live in the console pane', await page.locator('#console-output').innerText());
    // runtime error shows in console
    await page.fill('#code-editor', 'notDefined.foo();\n');
    await page.waitForFunction(() => !!document.querySelector('#console-output .is-error'), null, { timeout: 4000 }).catch(() => {});
    const errLine = await page.locator('#console-output .is-error').first().innerText().catch(() => '');
    check(/notDefined|ReferenceError/.test(errLine), 'runtime errors are shown in the console', errLine);
    // learner code cannot reach parent / localStorage (opaque origin)
    await page.fill('#code-editor', 'try { localStorage.setItem("pwned", "1"); console.log("LEAK"); } catch (e) { console.log("blocked: " + e.name); }\n');
    await page.waitForFunction(() => document.querySelector('#console-output').textContent.includes('blocked'), null, { timeout: 4000 }).catch(() => {});
    check(!(await page.locator('#console-output').innerText()).includes('LEAK'), 'sandboxed JS cannot write the parent origin localStorage', await page.locator('#console-output').innerText());
    check((await page.evaluate(() => localStorage.getItem('pwned'))) === null, 'no leaked storage key');
    // syntax error
    await page.fill('#code-editor', 'const = ;\n');
    await sleep(500);
    await page.click('[data-action="check"]');
    r = await waitResult(page);
    check(!r.pass, 'syntax error fails the check');
    // tab switching keeps buffers and cycles with arrows
    await page.click('#tab-html');
    await sleep(150);
    const htmlTabValue = await page.inputValue('#code-editor');
    check(htmlTabValue.includes('<h1>Circuit & Co.</h1>'), 'HTML tab shows the HTML starter', JSON.stringify(htmlTabValue));
    await page.focus('#tab-html');
    await page.keyboard.press('ArrowRight');
    check((await page.getAttribute('#tab-css', 'aria-selected')) === 'true', 'ArrowRight goes HTML → CSS');
    await page.keyboard.press('ArrowRight');
    check((await page.getAttribute('#tab-js', 'aria-selected')) === 'true', 'ArrowRight goes CSS → JS');
    check((await page.inputValue('#code-editor')) === 'const = ;\n', 'JS buffer is preserved across tab switches', await page.inputValue('#code-editor'));
    await page.keyboard.press('ArrowRight');
    check((await page.getAttribute('#tab-html', 'aria-selected')) === 'true', 'tab arrow navigation wraps around');
    await page.keyboard.press('End');
    check((await page.getAttribute('#tab-js', 'aria-selected')) === 'true', 'End selects the last tab');

    // each JS lesson solution passes
    for (const l of DATA_INFO.flat.filter((x) => x.js)) {
      const res = await solutionCheck(page, l.id);
      check(res.pass, `${l.id}: solution passes its checks`, res.text);
    }
    // after all six: badge + XP + console outputs
    const afterJs = await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('smootheasycoder:v1'));
      return { done: Object.keys(s.completed).filter((k) => k.startsWith('js-')), xp: Object.values(s.completed).reduce((a, b) => a + b.xp, 0), streak: s.streak };
    });
    check(afterJs.done.length === 6, 'all six JS lessons completed', afterJs.done.join(','));
    check(afterJs.xp === 60, 'JS unit awards 60 XP', afterJs.xp);
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    const earnedJs = await page.evaluate(() => Array.from(document.querySelectorAll('.badge-card.is-earned .badge-title')).map((e) => e.textContent));
    check(earnedJs.includes('Script Runner'), 'Script Runner badge earned after JS unit', earnedJs.join(','));
    // js-events: the frame really changed after the harness click
    await loadLesson(page, 'js-events');
    await revealSolution(page, 'js-events');
    await page.click('[data-action="check"]');
    r = await waitResult(page);
    check(r.pass, 'js-events solution passes');
    const frame = page.frames().find((f) => f !== page.mainFrame());
    const frameStatus = frame ? await frame.evaluate(() => document.querySelector('#status') ? document.querySelector('#status').textContent : '').catch(() => '') : '';
    check(frameStatus === 'Cart: 1 item', 'js-events: harness clicked the button and the status text changed', frameStatus);
    // js-template: console printed the template sentence; learn text shows literal backticks
    await loadLesson(page, 'js-template');
    const learnText = await page.locator('.lesson-info-inner').innerText();
    check(learnText.includes('backticks (`${...}`)'), 'template literal prose shows literal backticks', learnText.slice(0, 300));
    await revealSolution(page, 'js-template');
    await page.waitForFunction(() => document.querySelector('#console-output').textContent.includes('Desk Lamp costs $24'), null, { timeout: 4000 }).catch(() => {});
    check((await page.locator('#console-output').innerText()).includes('Desk Lamp costs $24'), 'js-template prints "Desk Lamp costs $24"');
    await page.click('[data-action="check"]');
    r = await waitResult(page);
    check(r.pass, 'js-template solution passes');
    // js-array: 3 list items in preview
    await loadLesson(page, 'js-array');
    await revealSolution(page, 'js-array');
    await page.click('[data-action="check"]');
    r = await waitResult(page);
    check(r.pass, 'js-array solution passes');
    const frame2 = page.frames().find((f) => f !== page.mainFrame());
    const liCount = frame2 ? await frame2.evaluate(() => document.querySelectorAll('#product-list li').length).catch(() => -1) : -1;
    check(liCount === 3, 'js-array renders three list items in the preview', liCount);
    // reset/solution on JS lesson restores JS starter too
    await loadLesson(page, 'js-console');
    await page.fill('#code-editor', 'console.log("custom");');
    await page.click('#reset-code');
    await page.click('#dialog-confirm');
    await page.waitForFunction(() => /Starter code restored/.test(document.querySelector('#toast-region').textContent), null, { timeout: 3000 });
    check((await page.inputValue('#code-editor')).includes('Store the store name'), 'JS reset restores the JS starter', await page.inputValue('#code-editor'));
    check((await page.locator('.done-note').count()) === 1, 'completed JS lesson still remembers completion after reset');
    await runAxe(page, 'lesson JS');
    check(errors.length === 0, 'JS track: no page/console errors', errors.join(' ;; '));
    await page.screenshot({ path: SHOTS + '/js-console.png', fullPage: false });
    await ctx.close();
  }

  // ===================================================================== E. full path completion (all 25)
  section('E. full path (all 25 lessons, project gating, finale)');
  {
    const { ctx, page, errors } = await newPage();
    // fresh home stats
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    // project gating before starting
    await page.goto(BASE + '#/lesson/project-footer', { waitUntil: 'domcontentloaded' });
    await sleep(350);
    check((await page.evaluate(() => location.hash)) === '#/lesson/project-header', 'locked project step redirects to the active step');
    check(/Finish step 1/.test(await page.textContent('#toast-region')), 'locked step shows a toast', await page.textContent('#toast-region'));
    // complete all lessons in DATA order (project steps unlock as we go)
    let projectSolved = 0;
    for (const l of DATA_INFO.flat) {
      const res = await solutionCheck(page, l.id);
      check(res.pass, `${l.id} completes via solution`, res.text);
      if (l.id === 'project-one-card') {
        // after step 3, step 5 still locked → redirect to active step 4
        await page.goto(BASE + '#/lesson/project-style', { waitUntil: 'domcontentloaded' });
        await sleep(350);
        check((await page.evaluate(() => location.hash)) === '#/lesson/project-three-cards', 'later project step still redirects to the active step', await page.evaluate(() => location.hash));
      }
      if (l.project) projectSolved++;
    }
    const endState = await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('smootheasycoder:v1'));
      return { completed: Object.keys(s.completed).length, xp: Object.values(s.completed).reduce((a, b) => a + b.xp, 0), streak: s.streak };
    });
    check(endState.completed === 25, 'all 25 lessons completed', endState.completed);
    check(endState.xp === 310 && DATA_INFO.totalXp === 310, 'total XP equals 310', endState.xp);
    check(endState.streak.count === 1, 'same-day completions count as a 1-day streak', JSON.stringify(endState.streak));
    // final pass panel content on project-footer
    const footerResult = await page.locator('#check-result').innerText();
    check(/Storefront launched!/.test(footerResult) && /Next on the roadmap: Python/.test(footerResult), 'final project step shows launch + Python roadmap note', footerResult);
    // course complete home
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    const statText = (await page.locator('.level-stats').innerText()).replace(/\n+/g, ' ');
    check(/25\s*\/\s*25/.test(statText), 'home shows 25 of 25 wins', statText);
    check(/5\s*\/\s*6/.test(statText), 'home shows 5 of 6 badges (no placement yet)', statText);
    check(/7\s*\/\s*7/.test(statText), 'home shows level 7 of 7', statText);
    check((await page.textContent('#header-status')).includes('LV 7'), 'header shows LV 7', await page.textContent('#header-status'));
    check((await page.locator('.upcoming-card').innerText()).includes('Python'), 'Python still shown as planned');
    const earnedAll = await page.evaluate(() => Array.from(document.querySelectorAll('.badge-card.is-earned .badge-title')).map((e) => e.textContent).sort());
    check(earnedAll.length === 5 && !earnedAll.includes('Route Finder'), '5 of 6 badges earned without placement', earnedAll.join(','));
    const cta = await page.getAttribute('.hero-actions a.btn-primary', 'href');
    check(cta === '#/lesson/project-footer', 'course-complete CTA points at the storefront review', cta);
    await runAxe(page, 'home complete');
    check(errors.length === 0, 'full path: no page/console errors', errors.join(' ;; '));
    await page.screenshot({ path: SHOTS + '/home-complete.png', fullPage: false });
    await ctx.close();
  }

  // ===================================================================== F. backup / restore
  section('F. backup / restore');
  {
    const { ctx, page, errors } = await newPage();
    const first = await solutionCheck(page, 'html-heading');
    check(first.pass, 'seeded one win for backup');
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    const dlPromise = page.waitForEvent('download');
    await page.click('[data-action="export-progress"]');
    const download = await dlPromise;
    const dlPath = await download.path();
    const backupPath = path.join(os.tmpdir(), 'smootheasycoder-backup-test.json');
    fs.copyFileSync(dlPath, backupPath);
    check(download.suggestedFilename() === 'smootheasycoder-progress.json', 'backup filename is smootheasycoder-progress.json', download.suggestedFilename());
    const exported = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    check(exported.v === 1 && exported.completed['html-heading'] && exported.streak && exported.streak.count === 1, 'backup JSON contains progress and streak', JSON.stringify(exported).slice(0, 200));
    check(/Backup downloaded/.test(await page.textContent('#toast-region')), 'backup toast shown');
    // reset all then restore
    await page.click('[data-action="reset-all"]');
    await page.click('#dialog-confirm');
    await page.waitForFunction(() => document.querySelector('#header-status').textContent.includes('0 XP'), null, { timeout: 4000 });
    check((await page.locator('.done-note').count()) === 0 && (await page.locator('a.lesson-row.is-done').count()) === 0, 'reset all clears progress');
    await page.setInputFiles('#import-file', backupPath);
    await sleep(400);
    check((await page.textContent('#header-status')).includes('10 XP'), 'restore brings back 10 XP', await page.textContent('#header-status'));
    check((await page.locator('a.lesson-row.is-done').count()) === 1, 'restore brings back the completed lesson');
    check(/Progress restored/.test(await page.textContent('#toast-region')), 'restore toast shown');
    // invalid file
    const badPath = path.join(os.tmpdir(), 'smootheasycoder-not-a-backup.json');
    fs.writeFileSync(badPath, '{"hello":"world"}');
    await page.setInputFiles('#import-file', badPath);
    await sleep(350);
    check(/isn't a smootheasycoder backup/.test(await page.textContent('#toast-region')), 'invalid backup file is rejected with a toast', await page.textContent('#toast-region'));
    check((await page.textContent('#header-status')).includes('10 XP'), 'invalid file does not change progress');
    // restoring over existing progress asks first; cancel keeps current progress
    await page.setInputFiles('#import-file', backupPath);
    await sleep(250);
    check(await page.locator('#confirm-dialog').evaluate((d) => d.open), 'restoring over existing progress opens a confirm dialog');
    await page.keyboard.press('Escape');
    await sleep(200);
    check((await page.textContent('#header-status')).includes('10 XP'), 'cancelled restore keeps progress');
    await ctx.close();
  }

  // ===================================================================== G. streak rules
  section('G. streak rules');
  {
    // Seed: two-day streak ending yesterday (via init script so beforeunload flush can't overwrite it)
    const { ctx, page } = await newPage();
    await page.addInitScript(() => {
      if (sessionStorage.getItem('__seeded1')) return;
      sessionStorage.setItem('__seeded1', '1');
      function key(d) { const m = d.getMonth() + 1, day = d.getDate(); return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day; }
      const now = new Date();
      const yest = key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
      const s = { v: 1, completed: { 'html-heading': { xp: 10, at: new Date().toISOString() } }, code: {}, project: null, placement: null, startAt: 'html-heading', choseStart: false, lastLessonId: 'html-heading', streak: { count: 2, best: 2, last: yest } };
      localStorage.setItem('smootheasycoder:v1', JSON.stringify(s));
    });
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    check(/2\s*days/.test((await page.locator('.level-stats').innerText()).replace(/\n+/g, ' ')), 'yesterday-ending streak still shows 2 days today');
    const res = await solutionCheck(page, 'html-paragraph');
    check(res.pass, 'second win completed for streak test');
    const st = await page.evaluate(() => JSON.parse(localStorage.getItem('smootheasycoder:v1')).streak);
    check(st.count === 3 && st.best === 3, 'completing a win today extends the streak to 3', JSON.stringify(st));
    // same day second completion keeps count
    const res2 = await solutionCheck(page, 'html-link');
    check(res2.pass, 'third win completed');
    const st2 = await page.evaluate(() => JSON.parse(localStorage.getItem('smootheasycoder:v1')).streak);
    check(st2.count === 3, 'a second win the same day does not inflate the streak', JSON.stringify(st2));
    await ctx.close();

    // Gap: last practice in 2020 → count resets to 1, best stays
    const g = await newPage();
    await g.page.addInitScript(() => {
      if (sessionStorage.getItem('__seeded2')) return;
      sessionStorage.setItem('__seeded2', '1');
      const s = { v: 1, completed: { 'html-heading': { xp: 10, at: new Date().toISOString() } }, code: {}, project: null, placement: null, startAt: 'html-heading', choseStart: false, lastLessonId: 'html-heading', streak: { count: 5, best: 5, last: '2020-01-01' } };
      localStorage.setItem('smootheasycoder:v1', JSON.stringify(s));
    });
    await g.page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await g.page.waitForSelector('#hero-title');
    check(/0\s*days/.test((await g.page.locator('.level-stats').innerText()).replace(/\n+/g, ' ')), 'stale streak shows 0 days', (await g.page.locator('.level-stats').innerText()).replace(/\n+/g, ' '));
    const res3 = await solutionCheck(g.page, 'html-image');
    check(res3.pass, 'win after a gap completes');
    const st3 = await g.page.evaluate(() => JSON.parse(localStorage.getItem('smootheasycoder:v1')).streak);
    check(st3.count === 1 && st3.best === 5, 'completing after a gap resets the streak to 1, keeping the best', JSON.stringify(st3));
    await g.ctx.close();
  }

  // ===================================================================== H. routes + robustness
  section('H. routes + robustness');
  {
    const { ctx, page, errors } = await newPage();
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    const routes = ['#/lesson/%E0%A4', '#/nope', '#/lesson/unknown-id', '#/lesson/html-heading/extra', '#/placement/extra', '#/playground/extra', '#/lesson/'];
    for (const h of routes) {
      await page.evaluate((hh) => { location.hash = hh; }, h);
      await sleep(300);
      const cur = await page.evaluate(() => location.hash);
      check(cur === '#/' && (await page.locator('#hero-title').count()) === 1, 'bad route ' + h + ' lands on home', cur);
    }
    check(errors.length === 0, 'bad routes do not throw', errors.join(' ;; '));
    // storage unavailable
    const ctx2 = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const p2 = await ctx2.newPage();
    await p2.addInitScript(() => { Storage.prototype.setItem = function () { throw new DOMException('QuotaExceededError'); }; });
    await p2.goto(BASE + '#/lesson/html-heading', { waitUntil: 'domcontentloaded' });
    await p2.waitForSelector('#code-editor');
    await p2.fill('#code-editor', '<h1>No storage</h1>');
    await p2.click('[data-action="check"]');
    const r2 = await waitResult(p2);
    check(r2.pass, 'works when localStorage is unavailable (in-memory)');
    await sleep(400);
    check(/Not saved/.test(await p2.innerText('#save-state')), 'storage failure shows a Not saved status in the editor footer', await p2.innerText('#save-state'));
    check(await p2.locator('#save-state').evaluate((el) => el.classList.contains('is-error')), 'unsaved status is marked as an error state');
    await p2.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await p2.waitForSelector('#hero-title');
    check(await p2.locator('#storage-warning').isVisible(), 'home shows a storage warning when saving is blocked');
    check(/isn't being saved/.test(await p2.innerText('#storage-warning')), 'storage warning explains that saving is off', await p2.innerText('#storage-warning'));
    await ctx2.close();
    // corrupt storage
    const ctx3 = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const p3 = await ctx3.newPage();
    await p3.addInitScript(() => { localStorage.setItem('smootheasycoder:v1', '{not json'); });
    await p3.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    check((await p3.locator('#hero-title').count()) === 1, 'corrupt localStorage falls back to a fresh home');
    await ctx3.close();
    await ctx.close();
  }

  // ===================================================================== I. safety / sandbox
  section('I. sandbox safety');
  {
    const { ctx, page } = await newPage();
    await loadLesson(page, 'html-heading');
    await page.fill('#code-editor', '<h1>Hi</h1><img src="x" onerror="window.parent.__pwned=1"><script>window.parent.__pwned=2;</' + 'script>');
    await page.click('[data-action="check"]');
    await sleep(700);
    check((await page.evaluate(() => window.__pwned)) === undefined, 'static preview never runs inline scripts or handlers');
    const body = await page.evaluate(() => { const f = document.querySelector('#preview'); return f.contentDocument ? f.contentDocument.body.innerHTML : ''; });
    check(body.includes('onerror'), 'static preview still shows the raw markup (no execution)');
    // JS mode cannot touch the parent
    await loadLesson(page, 'js-console');
    await page.fill('#code-editor', 'try { parent.document.body.innerHTML = "HACKED"; console.log("PARENT_LEAK"); } catch (e) { console.log("parent blocked"); }\n');
    await sleep(600);
    const con = await page.locator('#console-output').innerText();
    check(!con.includes('PARENT_LEAK') && con.includes('parent blocked'), 'JS preview cannot reach parent.document', con);
    check((await page.locator('#hero-title, #lesson-title').count()) === 1, 'parent DOM untouched by JS preview');
    await ctx.close();
  }

  // ===================================================================== J. mobile + a11y
  section('J. mobile + accessibility');
  {
    const { ctx, page, errors } = await newPage({ viewport: { width: 390, height: 844 } });
    for (const h of ['#/', '#/placement', '#/playground', '#/lesson/html-image', '#/lesson/js-events', '#/lesson/project-header']) {
      await page.goto(BASE + h, { waitUntil: 'domcontentloaded' });
      await sleep(350);
      const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      check(ov.sw <= ov.iw + 1, '390px ' + h + ' has no horizontal overflow', JSON.stringify(ov));
    }
    await page.goto(BASE + '#/lesson/html-heading', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#code-editor');
    check(await page.locator('.header-nav').isVisible(), '390px header nav is visible (not hidden)');
    check((await page.locator('.header-nav .nav-link:visible').count()) === 2 && await page.locator('.header-nav a[href="#/placement"]').isVisible(), '390px Path and Placement header links stay reachable');
    check(await page.locator('#theme-btn').isVisible(), '390px header keeps the color theme control');
    const navHs = await page.locator('.header-nav .nav-link:visible').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    check(navHs.every((h) => h >= 40), '390px header nav links are at least 40px tall', JSON.stringify(navHs));
    check(await page.locator('#jump-to-editor').isVisible(), '390px lesson shows a Jump to code editor link');
    await page.click('#jump-to-editor');
    check((await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'code-editor', 'Jump to code editor focuses the editor');
    const btnH = await page.locator('#action-buttons .btn').first().evaluate((el) => el.getBoundingClientRect().height);
    check(btnH >= 44, '390px action buttons are at least 44px tall', btnH);
    await page.fill('#code-editor', '<h1>Mobile win</h1>');
    await page.click('[data-action="check"]');
    const mr = await waitResult(page);
    check(mr.pass, 'mobile check works');
    check(await page.locator('#action-bar').evaluate((el) => getComputedStyle(el).position === 'sticky'), 'mobile action bar is sticky');
    await runAxe(page, 'mobile lesson');
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    await runAxe(page, 'mobile home');
    check(errors.length === 0, 'mobile: no page/console errors', errors.join(' ;; '));
    await page.screenshot({ path: SHOTS + '/mobile-home.png', fullPage: false });
    await ctx.close();

    // 320px overflow
    const s = await newPage({ viewport: { width: 320, height: 640 } });
    for (const h of ['#/', '#/placement', '#/playground', '#/lesson/js-console']) {
      await s.page.goto(BASE + h, { waitUntil: 'domcontentloaded' });
      await sleep(350);
      const ov = await s.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      check(ov.sw <= ov.iw + 1, '320px ' + h + ' has no horizontal overflow', JSON.stringify(ov));
    }
    check(await s.page.locator('.header-nav').isVisible() && await s.page.locator('.header-nav a[href="#/placement"]').isVisible(), '320px header navigation stays visible');
    check(await s.page.locator('#jump-to-editor').isVisible(), '320px lesson shows Jump to code editor');
    await s.ctx.close();

    // 320x480: placement actions stay reachable (sticky) while choosing
    const tiny = await newPage({ viewport: { width: 320, height: 480 } });
    await tiny.page.goto(BASE + '#/placement', { waitUntil: 'domcontentloaded' });
    await tiny.page.click('#placement-start');
    await tiny.page.waitForSelector('#placement-next');
    const sticky = await tiny.page.evaluate(() => {
      const b = document.querySelector('#placement-next').getBoundingClientRect();
      return { pos: getComputedStyle(document.querySelector('.placement-actions')).position, bottom: Math.round(b.bottom), vh: innerHeight };
    });
    check(sticky.pos === 'sticky', '320x480 placement actions are sticky', JSON.stringify(sticky));
    check(sticky.bottom <= sticky.vh + 1, '320x480 placement Next button is within the viewport', JSON.stringify(sticky));
    await tiny.ctx.close();
  }

  // ===================================================================== K. file:// smoke
  section('K. file:// smoke');
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto('file://' + APP + '/index.html#/', { waitUntil: 'load' });
    await page.waitForSelector('#hero-title');
    check((await page.locator('.unit-card').count()) === 4, 'file:// home renders');
    await page.click('a.lesson-row >> nth=0');
    await page.waitForSelector('#code-editor');
    await page.fill('#code-editor', '<h1>File win</h1>');
    await page.click('[data-action="check"]');
    const fr = await waitResult(page);
    check(fr.pass, 'file:// lesson check passes');
    await page.goto('file://' + APP + '/index.html#/lesson/js-console', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#code-editor');
    await sleep(500);
    check((await page.locator('#console-output').count()) === 1, 'file:// JS lesson renders with console');
    check(errs.length === 0, 'file:// has no page errors', errs.join(' ;; '));
    await ctx.close();
  }

  // ===================================================================== L. v1.2 quality-of-life
  section('L. v1.2 quality-of-life');
  {
    const { ctx, page, errors } = await newPage({ viewport: { width: 1366, height: 900 } });
    // fresh home: start grid shown directly
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    check(await page.locator('.start-grid').first().isVisible(), 'fresh home shows the starting-point grid directly');
    check((await page.locator('.start-details').count()) === 0, 'fresh home has no collapsed start disclosure');
    // seed a win
    await loadLesson(page, 'html-heading');
    await page.fill('#code-editor', '<h1>My first heading</h1>');
    await page.click('[data-action="check"]');
    let r = await waitResult(page);
    check(r.pass, 'seeded a win for returning-learner checks');
    // returning home: start options collapse behind a labelled disclosure
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    check((await page.locator('.start-details summary').count()) === 1, 'returning learner gets a collapsed Change starting point disclosure');
    check(/Change starting point/.test(await page.locator('.start-details summary').innerText()), 'disclosure is labelled Change starting point', await page.locator('.start-details summary').innerText());
    check(await page.locator('.start-details .start-grid').isHidden(), 'start options are collapsed for returning learners');
    await page.click('.start-details summary');
    check(await page.locator('.start-details .start-option').first().isVisible() && (await page.locator('.start-details .start-option').count()) === 5, 'expanding shows all 5 start options');
    check(await page.locator('.header-nav a[href="#/placement"]').isVisible(), 'desktop header keeps Placement visible');
    await runAxe(page, 'home returning');
    // undo code reset
    await loadLesson(page, 'html-heading');
    await page.fill('#code-editor', '<h1>My own work</h1>');
    await page.click('#reset-code');
    await page.click('#dialog-confirm');
    await page.waitForFunction(() => /Starter code restored/.test(document.querySelector('#toast-region').textContent), null, { timeout: 3000 });
    check((await page.inputValue('#code-editor')).includes('Write your heading below'), 'reset returns the starter');
    check(await page.locator('#undo-replace').isVisible() && /Undo reset/.test(await page.locator('#undo-replace').innerText()), 'reset offers an Undo reset button');
    await page.click('#undo-replace');
    check((await page.inputValue('#code-editor')) === '<h1>My own work</h1>', 'Undo reset restores the previous code', await page.inputValue('#code-editor'));
    check(await page.locator('#undo-replace').isHidden(), 'undo button hides after use');
    // undo solution replacement
    await revealSolution(page, 'html-heading');
    check(await page.locator('#undo-replace').isVisible() && /Undo solution/.test(await page.locator('#undo-replace').innerText()), 'loading a solution offers Undo solution');
    await page.click('#undo-replace');
    check((await page.inputValue('#code-editor')) === '<h1>My own work</h1>', 'Undo solution restores the previous code', await page.inputValue('#code-editor'));
    // typing clears the pending undo
    await page.fill('#code-editor', '<h1>Edited after undo</h1>');
    check(await page.locator('#undo-replace').isHidden(), 'editing clears the pending undo');
    // remembered hints + editor tab
    await loadLesson(page, 'html-paragraph');
    await page.click('#hint-btn');
    await page.click('#tab-css');
    await sleep(450);
    const ctxBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('smootheasycoder:v1')).context['html-paragraph']);
    check(ctxBefore && ctxBefore.hints === 1 && ctxBefore.tab === 'css', 'hint count and active tab persist in state.context', JSON.stringify(ctxBefore));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#code-editor');
    check((await page.getAttribute('#tab-css', 'aria-selected')) === 'true', 'reload restores the last editor tab (CSS)');
    check((await page.locator('#hint-list li').count()) === 1 && await page.locator('#hint-list').isVisible(), 'reload restores 1 revealed hint');
    check((await page.locator('#hint-btn').innerText()).includes('Show another hint'), 'hint button continues from the restored count');
    // reset all clears remembered context and returns lesson defaults
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    await page.click('.page-footer .footer-reset');
    await page.click('#dialog-confirm');
    await page.waitForFunction(() => /All progress cleared/.test(document.querySelector('#toast-region').textContent), null, { timeout: 3000 });
    const afterReset = await page.evaluate(() => JSON.parse(localStorage.getItem('smootheasycoder:v1')));
    check(afterReset && Object.keys(afterReset.context || {}).length === 0 && Object.keys(afterReset.completed).length === 0, 'reset all clears remembered lesson context', JSON.stringify(afterReset && afterReset.context));
    await loadLesson(page, 'html-paragraph');
    check((await page.getAttribute('#tab-html', 'aria-selected')) === 'true' && (await page.locator('#hint-list li').count()) === 0, 'lesson defaults return after reset all');
    // placement draft survives reload / leaving and is cleared on completion
    await page.goto(BASE + '#/placement', { waitUntil: 'domcontentloaded' });
    await page.click('#placement-start');
    await page.waitForSelector('#placement-form');
    const answers = await page.evaluate(() => window.SEC_DATA.placement.questions.map((q) => q.answer));
    await page.click(`.choice:nth-child(${answers[0] + 1}) input`);
    await page.click('#placement-next');
    await page.waitForFunction(() => /Question 2 of 6/.test(document.querySelector('.placement-count').textContent), null, { timeout: 3000 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#placement-form');
    await sleep(150);
    check(/Question 2 of 6/.test(await page.locator('.placement-count').innerText()), 'reload mid-test resumes the placement draft at question 2', await page.locator('.placement-count').innerText());
    check(/resumed where you left off/.test(await page.locator('#toast-region').innerText()), 'resuming shows a toast', await page.locator('#toast-region').innerText());
    await page.click('.placement-top .back-link');
    await page.waitForSelector('#hero-title');
    await page.goto(BASE + '#/placement', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#placement-form');
    await sleep(150);
    check(/Question 2 of 6/.test(await page.locator('.placement-count').innerText()), 'leaving and returning resumes the placement draft');
    check(await page.evaluate(() => !!sessionStorage.getItem('smootheasycoder:v1:placement-draft')), 'draft is kept in sessionStorage');
    await page.click('#placement-back');
    await page.waitForSelector('#placement-form');
    check((await page.locator('.choice.is-selected').count()) === 1, 'draft keeps the earlier answer after going back');
    await page.click('#placement-next');
    for (let i = 1; i < 6; i++) {
      await page.waitForSelector('#placement-form');
      await page.click(`.choice:nth-child(${answers[i] + 1}) input`);
      await page.click('#placement-next');
    }
    await page.waitForSelector('#result-title');
    check(await page.evaluate(() => sessionStorage.getItem('smootheasycoder:v1:placement-draft')) === null, 'draft is cleared once the test is submitted');
    await runAxe(page, 'placement result after draft');
    check(errors.length === 0, 'v1.2 QoL: no page/console errors', errors.join(' ;; '));
    await page.screenshot({ path: SHOTS + '/home-returning.png', fullPage: false });
    await ctx.close();
  }

  // ===================================================================== M. theme + playground (v1.3)
  section('M. color theme + playground (v1.3)');
  {
    // --- theme: default follows the OS (light here)
    const { ctx, page, errors } = await newPage({ colorScheme: 'light' });
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    check((await page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'light', 'theme defaults to light when the OS prefers light');
    check((await page.evaluate(() => localStorage.getItem('smootheasycoder:theme'))) === null, 'no theme override is stored until the learner chooses one');
    check((await page.locator('meta[name="theme-color"]').getAttribute('content')) === '#faf8f5', 'theme-color meta matches the light background');
    check((await page.getAttribute('#theme-btn', 'aria-label')) === 'Color theme: Match system', 'theme button exposes the current mode');
    await page.focus('#theme-btn');
    await page.keyboard.press('Enter');
    check(await page.locator('#theme-menu').evaluate((el) => el.open), 'Enter on the theme button opens the menu');
    await page.focus('input[name="theme-choice"][value="dark"]');
    await page.keyboard.press('Space');
    await sleep(150);
    check((await page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark', 'choosing Dark applies the dark theme');
    check((await page.evaluate(() => localStorage.getItem('smootheasycoder:theme'))) === 'dark', 'the explicit dark choice is stored');
    check(!(await page.locator('#theme-menu').evaluate((el) => el.open)), 'choosing an option closes the menu');
    check((await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'theme-btn', 'focus returns to the theme button after choosing');
    check((await page.locator('meta[name="theme-color"]').getAttribute('content')) === '#121110', 'theme-color meta follows the dark theme');
    check((await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(18, 17, 16)', 'dark theme paints the dark background');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    check((await page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark', 'dark theme persists across reload');
    check((await page.getAttribute('#theme-btn', 'aria-label')) === 'Color theme: Dark', 'theme button label updates after reload');
    await page.screenshot({ path: SHOTS + '/home-dark.png', fullPage: false });
    await runAxe(page, 'home dark');
    await loadLesson(page, 'html-paragraph');
    check((await page.evaluate(() => getComputedStyle(document.querySelector('.lesson-info')).backgroundColor)) === 'rgb(28, 26, 24)', 'dark lesson paints dark surfaces');
    await runAxe(page, 'lesson static dark');
    await loadLesson(page, 'js-console');
    await page.fill('#code-editor', 'console.log("dark console");\n');
    await sleep(700);
    await runAxe(page, 'lesson JS dark');
    await page.screenshot({ path: SHOTS + '/lesson-dark.png', fullPage: false });
    await page.goto(BASE + '#/placement', { waitUntil: 'domcontentloaded' });
    await page.click('#placement-start');
    await page.waitForSelector('#placement-form');
    await runAxe(page, 'placement dark');
    // Reset all progress keeps the device theme choice
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    await page.click('.page-footer .footer-reset');
    await page.click('#dialog-confirm');
    await sleep(300);
    check((await page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark' && (await page.evaluate(() => localStorage.getItem('smootheasycoder:theme'))) === 'dark', 'Reset all progress keeps the chosen color theme');
    // Escape closes the menu and returns focus; outside click closes it
    await page.click('#theme-btn');
    check(await page.locator('#theme-menu').evaluate((el) => el.open), 'theme menu opens on click');
    await page.keyboard.press('Escape');
    check(!(await page.locator('#theme-menu').evaluate((el) => el.open)) && (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'theme-btn', 'Escape closes the theme menu and returns focus to its button');
    await page.click('#theme-btn');
    await page.click('#hero-title');
    check(!(await page.locator('#theme-menu').evaluate((el) => el.open)), 'clicking outside closes the theme menu');
    check(errors.length === 0, 'dark theme: no page/console errors', errors.join(' ;; '));
    await ctx.close();

    // --- system mode follows OS changes live
    const sys = await newPage({ colorScheme: 'light' });
    await sys.page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await sys.page.waitForSelector('#hero-title');
    check((await sys.page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'light', 'system mode resolves light under a light OS');
    await sys.page.emulateMedia({ colorScheme: 'dark' });
    await sys.page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark', null, { timeout: 2000 }).catch(() => {});
    check((await sys.page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark', 'system mode follows an OS switch to dark without reload');
    await sys.page.emulateMedia({ colorScheme: 'light' });
    await sys.page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'light', null, { timeout: 2000 }).catch(() => {});
    check((await sys.page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'light', 'system mode follows the OS back to light');
    await sys.page.click('#theme-btn');
    await sys.page.locator('input[name="theme-choice"][value="light"]').check();
    await sleep(120);
    check((await sys.page.locator('meta[name="theme-color"]').getAttribute('content')) === '#faf8f5', 'explicit light overrides the theme-color meta');
    await sys.page.emulateMedia({ colorScheme: 'dark' });
    await sleep(250);
    check((await sys.page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'light', 'an explicit Light choice ignores OS changes');
    await sys.ctx.close();

    // --- dark on mobile
    const md = await newPage({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
    await md.page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await md.page.waitForSelector('#hero-title');
    check((await md.page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark', 'mobile follows the dark OS preference on first load');
    check((await md.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), '390px dark home has no horizontal overflow');
    await runAxe(md.page, 'mobile home dark');
    await md.page.screenshot({ path: SHOTS + '/mobile-dark.png', fullPage: false });
    await md.ctx.close();
  }

  // --- playground
  section('M2. playground');
  {
    const { ctx, page, errors } = await newPage();
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    check((await page.locator('#playground-cta-title').innerText()).includes('experiment'), 'home promotes the playground');
    check((await page.getAttribute('.playground-cta-card a.btn', 'href')) === '#/playground', 'home playground card links to #/playground');
    check(await page.locator('.header-nav a[href="#/playground"]').isVisible(), 'desktop header nav includes Playground');
    await page.click('.playground-cta-card a.btn');
    await page.waitForSelector('#code-editor');
    check((await page.locator('#playground-title').innerText()) === 'Playground', 'playground route renders');
    check((await page.getAttribute('#preview', 'sandbox')) === 'allow-scripts', 'playground preview sandbox is allow-scripts only');
    check((await page.locator('.editor-tabs .tab').allTextContents()).join(',') === 'HTML,CSS,JS', 'playground has HTML, CSS and JS tabs');
    check((await page.evaluate(() => document.body.classList.contains('is-lesson'))), 'playground uses the workspace body mode');
    await sleep(600);
    check((await page.locator('#console-output').innerText()).includes('Playground ready'), 'playground runs starter JS and logs to the console');
    const frame = page.frameLocator('#preview');
    check((await frame.locator('h1').innerText()) === 'Playground', 'playground preview renders the starter HTML');
    await frame.locator('#counter').click();
    check((await frame.locator('#counter').innerText()) === 'Clicked 1 times', 'playground JS runs: clicking the starter button counts');
    // edit CSS, JS then HTML (JS first so temporary HTML never breaks the demo script)
    await page.click('#tab-css'); await sleep(80);
    check((await page.inputValue('#code-editor')).includes('body {'), 'CSS tab holds the starter CSS');
    await page.fill('#code-editor', 'body { background-color: rgb(240, 240, 255); }');
    await page.click('#tab-js'); await sleep(80);
    await page.fill('#code-editor', 'console.log("sandbox-log");\n');
    await sleep(600);
    check((await page.locator('#console-output').innerText()).includes('sandbox-log'), 'playground console shows new console.log output');
    await page.focus('#tab-js');
    await page.keyboard.press('ArrowRight');
    check((await page.getAttribute('#tab-html', 'aria-selected')) === 'true' && (await page.textContent('#editor-lang')) === 'HTML', 'playground tabs cycle with arrow keys and update the footer');
    await page.fill('#code-editor', '<h1>Sandbox</h1><p id="out">hello</p>');
    await sleep(650);
    check((await frame.locator('h1').innerText()) === 'Sandbox', 'playground preview updates after edits');
    check((await frame.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor)) === 'rgb(240, 240, 255)', 'playground CSS applies to the preview');
    await sleep(450);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#code-editor');
    await sleep(500);
    check((await page.inputValue('#code-editor')) === '<h1>Sandbox</h1><p id="out">hello</p>', 'playground HTML persists across reload', await page.inputValue('#code-editor'));
    check((await page.locator('#console-output').innerText()).includes('sandbox-log'), 'playground JS re-runs after reload');
    const pgState = await page.evaluate(() => JSON.parse(localStorage.getItem('smootheasycoder:v1')).playground);
    check(pgState && pgState.html.includes('Sandbox') && pgState.js.includes('sandbox-log') && pgState.css.includes('240, 240, 255'), 'playground buffers are stored in state.playground', JSON.stringify(pgState).slice(0, 120));
    await page.click('#reset-code');
    await page.click('#dialog-confirm');
    await page.waitForFunction(() => /Playground reset/.test(document.querySelector('#toast-region').textContent), null, { timeout: 3000 });
    check((await page.inputValue('#code-editor')).includes('Edit anything and watch'), 'Reset playground restores the starter');
    check(await page.locator('#undo-replace').isVisible() && /Undo reset/.test(await page.locator('#undo-replace').innerText()), 'Reset playground offers Undo');
    await page.click('#undo-replace');
    check((await page.inputValue('#code-editor')) === '<h1>Sandbox</h1><p id="out">hello</p>', 'Undo reset restores the playground code');
    await runAxe(page, 'playground light');
    await page.screenshot({ path: SHOTS + '/playground-light.png', fullPage: false });
    // Reset all progress resets the playground too
    await page.goto(BASE + '#/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    await page.click('.page-footer .footer-reset');
    await page.click('#dialog-confirm');
    await sleep(350);
    const pgAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('smootheasycoder:v1')).playground);
    check(pgAfter && pgAfter.html.includes('<h1>Playground</h1>'), 'Reset all progress resets the playground to its starter', pgAfter && pgAfter.html.slice(0, 40));
    // dark playground
    await page.evaluate(() => localStorage.setItem('smootheasycoder:theme', 'dark'));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-title');
    await page.goto(BASE + '#/playground', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#code-editor');
    await sleep(500);
    check((await page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark', 'playground renders in dark theme');
    await runAxe(page, 'playground dark');
    await page.screenshot({ path: SHOTS + '/playground-dark.png', fullPage: false });
    check(errors.length === 0, 'playground: no page/console errors', errors.join(' ;; '));
    await ctx.close();
  }
} catch (e) {
  console.error('TEST CRASH', e);
  failures.push('CRASH ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e));
} finally {
  await browser.close();
}

console.log('\n================ SUMMARY ================');
console.log('passed: ' + passCount);
if (failures.length) {
  console.log('\nFAILURES (' + failures.length + '):');
  failures.forEach((f) => console.log(f));
} else {
  console.log('\nALL CHECKS PASSED');
}
try { server.kill('SIGKILL'); } catch {}
process.exit(failures.length ? 1 : 0);
