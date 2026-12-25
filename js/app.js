/*
 * smootheasycoder — static single-page app
 * No build step, no frameworks, no network calls, no API keys.
 * Progress lives in localStorage.
 * HTML/CSS lessons: learner code renders in a sandboxed iframe
 * (allow-same-origin, scripts disabled) so checks can inspect the DOM.
 * JavaScript lessons: the preview iframe runs with allow-scripts only
 * (opaque origin); a trusted harness inside the frame evaluates checks and
 * replies over postMessage.
 */
(function () {
  'use strict';

  const DATA = window.SEC_DATA;
  const STORAGE_KEY = DATA.meta.storageKey;
  const XP_PER_LEVEL = DATA.meta.xpPerLevel;

  // ---------------------------------------------------------------------------
  // DOM + text helpers
  // ---------------------------------------------------------------------------
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const mainEl = $('#main');

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* Renders author-written content: ~inline code~ (or `backticks`) and **bold**.
     A backslash-escaped backtick (\\`) displays as a literal backtick, so
     JavaScript lessons can show template literals inside inline code. */
  function md(text) {
    return escapeHtml(text)
      .replace(/\\`/g, '\uE000')
      .replace(/~([^~]+)~/g, '<code>$1</code>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\uE000/g, '`');
  }

  function icon(name, extraClass) {
    return '<svg class="icon' + (extraClass ? ' ' + extraClass : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-' + name + '"></use></svg>';
  }

  function focusEl(el) {
    if (!el || typeof el.focus !== 'function') return;
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
  }

  function focusMainHeading() {
    focusEl($('#main h1[tabindex="-1"]') || $('#main h1') || mainEl);
  }

  // ---------------------------------------------------------------------------
  // Course model
  // ---------------------------------------------------------------------------
  const ALL_LESSONS = [];
  const LESSON_INDEX = new Map();
  const UNIT_BY_LESSON = new Map();
  const UNIT_BY_ID = new Map();

  DATA.units.forEach(function (unit) {
    UNIT_BY_ID.set(unit.id, unit);
    unit.lessons.forEach(function (lesson) {
      LESSON_INDEX.set(lesson.id, ALL_LESSONS.length);
      UNIT_BY_LESSON.set(lesson.id, unit);
      ALL_LESSONS.push(lesson);
    });
  });

  const MAX_XP = ALL_LESSONS.reduce(function (sum, lesson) { return sum + (lesson.xp || 0); }, 0);

  function lessonById(id) {
    const idx = LESSON_INDEX.get(id);
    return idx === undefined ? null : ALL_LESSONS[idx];
  }
  function unitById(id) { return UNIT_BY_ID.get(id) || null; }
  function projectUnit() { return UNIT_BY_ID.get('project'); }
  function projectLessons() { return projectUnit() ? projectUnit().lessons : []; }

  // ---------------------------------------------------------------------------
  // Persistent state
  // ---------------------------------------------------------------------------
  function defaultPlayground() {
    return {
      html: '<h1>Playground</h1>\n<p>Edit anything and watch the preview update live.</p>\n<button id="counter" type="button">Clicked 0 times</button>\n',
      css: 'body {\n  font-family: system-ui, sans-serif;\n  margin: 0;\n  padding: 24px;\n  color: #1c1917;\n  background-color: #ffffff;\n}\n\nbutton {\n  font: inherit;\n  padding: 8px 14px;\n  border-radius: 8px;\n  border: 1px solid #cbc3b8;\n  background-color: #ffffff;\n  cursor: pointer;\n}\n',
      js: 'let count = 0;\nconst button = document.querySelector("#counter");\n\nbutton.addEventListener("click", () => {\n  count += 1;\n  button.textContent = "Clicked " + count + " times";\n});\n\nconsole.log("Playground ready");\n'
    };
  }

  function normalizePlayground(raw) {
    if (!raw || typeof raw !== 'object') return defaultPlayground();
    return {
      html: typeof raw.html === 'string' ? raw.html : '',
      css: typeof raw.css === 'string' ? raw.css : '',
      js: typeof raw.js === 'string' ? raw.js : ''
    };
  }

  function defaultState() {
    return {
      v: 1,
      completed: {},   // lessonId -> { xp, at }
      code: {},        // lessonId -> { html, css, js }
      project: null,   // { html, css } shared across the storefront project steps
      placement: null, // { done, score, total, lessonId, unitId, missed }
      startAt: null,   // lessonId the learner chose (or was placed) to start at
      choseStart: false, // true once the learner explicitly picked a starting point
      lastLessonId: null,
      streak: { count: 0, best: 0, last: null }, // completed-win days in a row; last = local YYYY-MM-DD
      context: {}, // lessonId -> { tab, hints } — remembered editor tab and revealed hint count
      playground: defaultPlayground() // free sandbox buffers { html, css, js }
    };
  }

  function normalizeStreak(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const last = typeof s.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.last) ? s.last : null;
    const count = last && typeof s.count === 'number' && isFinite(s.count) && s.count > 0 ? Math.floor(s.count) : 0;
    const best = Math.max(count, typeof s.best === 'number' && isFinite(s.best) && s.best > 0 ? Math.floor(s.best) : 0);
    return { count: count, best: best, last: count ? last : null };
  }

  /* Turns parsed localStorage / backup JSON into a safe state object, or null
     when it isn't a smootheasycoder v1 state. Unknown lessons are dropped. */
  function normalizeState(parsed) {
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) return null;
    const fresh = defaultState();

    if (parsed.completed && typeof parsed.completed === 'object') {
      ALL_LESSONS.forEach(function (lesson) {
        const entry = parsed.completed[lesson.id];
        if (!entry || typeof entry !== 'object') return;
        fresh.completed[lesson.id] = {
          xp: lesson.xp || 0,
          at: typeof entry.at === 'string' ? entry.at : null
        };
      });
    }

    if (parsed.code && typeof parsed.code === 'object') {
      ALL_LESSONS.forEach(function (lesson) {
        const unit = UNIT_BY_LESSON.get(lesson.id);
        if (unit && unit.project) return; // project steps share state.project
        const buf = parsed.code[lesson.id];
        if (!buf || typeof buf !== 'object') return;
        fresh.code[lesson.id] = {
          html: typeof buf.html === 'string' ? buf.html : '',
          css: typeof buf.css === 'string' ? buf.css : '',
          js: typeof buf.js === 'string' ? buf.js : ''
        };
      });
    }

    if (parsed.project && typeof parsed.project === 'object' &&
        typeof parsed.project.html === 'string' && typeof parsed.project.css === 'string') {
      fresh.project = { html: parsed.project.html, css: parsed.project.css };
    }

    if (parsed.placement && typeof parsed.placement === 'object' && parsed.placement.done === true) {
      const pl = parsed.placement;
      const total = DATA.placement.questions.length;
      const score = typeof pl.score === 'number' && isFinite(pl.score) ? pl.score : -1;
      if (typeof pl.lessonId === 'string' && LESSON_INDEX.has(pl.lessonId) && score >= 0 && score <= total) {
        const missed = Array.isArray(pl.missed) ? pl.missed.filter(function (i) {
          return typeof i === 'number' && i >= 0 && i < total;
        }) : [];
        fresh.placement = {
          done: true,
          score: score,
          total: total,
          lessonId: pl.lessonId,
          unitId: UNIT_BY_LESSON.get(pl.lessonId) ? UNIT_BY_LESSON.get(pl.lessonId).id : '',
          missed: missed
        };
      }
    }

    fresh.startAt = typeof parsed.startAt === 'string' && LESSON_INDEX.has(parsed.startAt) ? parsed.startAt : null;
    fresh.choseStart = parsed.choseStart === true;
    fresh.lastLessonId = typeof parsed.lastLessonId === 'string' && LESSON_INDEX.has(parsed.lastLessonId) ? parsed.lastLessonId : null;
    fresh.streak = normalizeStreak(parsed.streak);
    fresh.playground = normalizePlayground(parsed.playground);

    if (parsed.context && typeof parsed.context === 'object') {
      ALL_LESSONS.forEach(function (lesson) {
        const entry = parsed.context[lesson.id];
        if (!entry || typeof entry !== 'object') return;
        const tabs = ['html', 'css'].concat(lesson.js ? ['js'] : []);
        const tab = typeof entry.tab === 'string' && tabs.indexOf(entry.tab) !== -1 ? entry.tab : null;
        const hintsTotal = (lesson.hints || []).length;
        const hints = typeof entry.hints === 'number' && isFinite(entry.hints)
          ? Math.max(0, Math.min(hintsTotal, Math.floor(entry.hints)))
          : 0;
        if (tab || hints > 0) fresh.context[lesson.id] = { tab: tab, hints: hints };
      });
    }
    return fresh;
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return normalizeState(JSON.parse(raw)) || defaultState();
    } catch (err) {
      return defaultState();
    }
  }

  let state = loadState();
  let saveTimer = null;
  let storageFailed = false;
  let storageToastShown = false;

  function setSaveState(text, isError) {
    const el = $('#save-state');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('is-error', !!isError);
  }

  function updateStorageWarning() {
    const el = $('#storage-warning');
    if (el) el.hidden = !storageFailed;
  }

  function noteStorageFailure() {
    const first = !storageFailed;
    storageFailed = true;
    updateStorageWarning();
    setSaveState('Not saved', true);
    if (first && !storageToastShown) {
      storageToastShown = true;
      showToast('This browser blocked saving — back up your progress before you leave.');
    }
  }

  function saveState() {
    clearTimeout(saveTimer);
    saveTimer = null;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageFailed = false;
      updateStorageWarning();
      setSaveState('Saved');
      return true;
    } catch (err) {
      noteStorageFailure();
      return false;
    }
  }

  function probeStorage() {
    try {
      const key = STORAGE_KEY + ':probe';
      window.localStorage.setItem(key, '1');
      window.localStorage.removeItem(key);
      return true;
    } catch (err) {
      return false;
    }
  }

  function persistSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveTimer = null; saveState(); }, 300);
  }

  /* Remember small per-lesson UI context (last editor tab, revealed hint count). */
  function updateLessonContext(lessonId, patch) {
    const cur = state.context[lessonId] || { tab: null, hints: 0 };
    state.context[lessonId] = {
      tab: patch.tab || cur.tab || null,
      hints: typeof patch.hints === 'number' ? patch.hints : (cur.hints || 0)
    };
    persistSoon();
  }

  // ---------------------------------------------------------------------------
  // Color theme (System / Light / Dark)
  // The inline head script applies the theme before first paint; this keeps
  // the header control, the stored choice and live system changes in sync.
  // The choice is a device preference, stored apart from progress and never
  // cleared by "Reset all progress".
  // ---------------------------------------------------------------------------
  const THEME_KEY = 'smootheasycoder:theme';
  const THEME_META = { light: '#faf8f5', dark: '#121110' };
  const THEME_LABEL = { system: 'Match system', light: 'Light', dark: 'Dark' };
  const THEME_ICON = { system: 'auto', light: 'sun', dark: 'moon' };
  const themeQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  let themeMode = 'system';

  function readThemeMode() {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch (err) { /* storage unavailable: fall back to system */ }
    return 'system';
  }

  function resolvedTheme(mode) {
    if (mode === 'light' || mode === 'dark') return mode;
    return themeQuery && themeQuery.matches ? 'dark' : 'light';
  }

  function syncThemeUi() {
    const resolved = resolvedTheme(themeMode);
    const use = $('#theme-use');
    if (use) use.setAttribute('href', '#i-' + THEME_ICON[themeMode]);
    const btn = $('#theme-btn');
    if (btn) {
      btn.setAttribute('aria-label', 'Color theme: ' + THEME_LABEL[themeMode]);
      btn.setAttribute('title', 'Color theme: ' + THEME_LABEL[themeMode]);
    }
    $$('input[name="theme-choice"]').forEach(function (input) {
      input.checked = input.value === themeMode;
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_META[resolved]);
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', resolvedTheme(themeMode));
    syncThemeUi();
  }

  function setThemeMode(mode) {
    if (mode !== 'system' && mode !== 'light' && mode !== 'dark') return;
    themeMode = mode;
    try { window.localStorage.setItem(THEME_KEY, mode); } catch (err) { /* applies for this visit */ }
    applyTheme();
  }

  function closeThemeMenu(returnFocus) {
    const menu = $('#theme-menu');
    if (!menu || !menu.open) return;
    menu.open = false;
    if (returnFocus) {
      const btn = $('#theme-btn');
      if (btn) { try { btn.focus(); } catch (err) { /* ignore */ } }
    }
  }

  function initTheme() {
    themeMode = readThemeMode();
    applyTheme();
    const menu = $('#theme-menu');
    const pop = $('#theme-pop');
    if (pop) {
      pop.addEventListener('change', function (e) {
        if (e.target && e.target.name === 'theme-choice') {
          setThemeMode(e.target.value);
          closeThemeMenu(true);
        }
      });
    }
    document.addEventListener('click', function (e) {
      if (menu && menu.open && !menu.contains(e.target)) closeThemeMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu && menu.open) {
        e.stopPropagation();
        closeThemeMenu(true);
      }
    });
    if (themeQuery) {
      const onChange = function () { if (themeMode === 'system') applyTheme(); };
      if (typeof themeQuery.addEventListener === 'function') themeQuery.addEventListener('change', onChange);
      else if (typeof themeQuery.addListener === 'function') themeQuery.addListener(onChange);
    }
  }

  // ---------------------------------------------------------------------------
  // Progress helpers
  // ---------------------------------------------------------------------------
  function isDone(lessonId) { return !!state.completed[lessonId]; }

  function totalXp() {
    let xp = 0;
    Object.keys(state.completed).forEach(function (id) {
      const entry = state.completed[id];
      if (entry && typeof entry.xp === 'number') xp += entry.xp;
    });
    return xp;
  }

  function levelFor(xp) { return Math.floor(xp / XP_PER_LEVEL) + 1; }

  function rankTitle(level) {
    const found = DATA.ranks.find(function (r) { return r.level === level; });
    return found ? found.title : DATA.ranks[DATA.ranks.length - 1].title;
  }

  // Practice streak — days in a row with at least one newly completed win.
  function localDayKey(date) {
    const m = date.getMonth() + 1;
    const d = date.getDate();
    return date.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
  }

  function yesterdayDayKey() {
    const now = new Date();
    return localDayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  }

  function bumpStreak() {
    const today = localDayKey(new Date());
    const streak = state.streak || { count: 0, best: 0, last: null };
    if (streak.last !== today) {
      streak.count = streak.last === yesterdayDayKey() ? (streak.count || 0) + 1 : 1;
      streak.best = Math.max(streak.best || 0, streak.count);
      streak.last = today;
    }
    state.streak = streak;
  }

  function currentStreak() {
    const streak = state.streak || { count: 0, best: 0, last: null };
    const today = localDayKey(new Date());
    if (streak.last === today || streak.last === yesterdayDayKey()) return streak.count || 0;
    return 0;
  }

  function unitDone(unitId) {
    const unit = unitById(unitId);
    return !!unit && unit.lessons.every(function (l) { return isDone(l.id); });
  }

  function badgesEarned() {
    const map = {
      'first-win': ALL_LESSONS.some(function (l) { return isDone(l.id); }),
      'tag-builder': unitDone('html'),
      'style-sheet': unitDone('css'),
      'script-runner': unitDone('javascript'),
      'storefront-launched': unitDone('project'),
      'route-finder': !!(state.placement && state.placement.done) || !!state.choseStart
    };
    const set = new Set();
    Object.keys(map).forEach(function (k) { if (map[k]) set.add(k); });
    return set;
  }

  function projectActiveStep() {
    const steps = projectLessons();
    for (let i = 0; i < steps.length; i++) {
      if (!isDone(steps[i].id)) return i;
    }
    return null;
  }

  function nextLessonId(id) {
    const idx = LESSON_INDEX.get(id);
    if (idx === undefined) return null;
    const next = ALL_LESSONS[idx + 1];
    return next ? next.id : null;
  }

  function nextLessonFor(id) {
    const nid = nextLessonId(id);
    return nid ? lessonById(nid) : null;
  }

  function firstIncompleteFrom(startId) {
    const startIdx = startId && LESSON_INDEX.has(startId) ? LESSON_INDEX.get(startId) : 0;
    let i;
    for (i = startIdx; i < ALL_LESSONS.length; i++) {
      if (!isDone(ALL_LESSONS[i].id)) return ALL_LESSONS[i].id;
    }
    for (i = 0; i < startIdx; i++) {
      if (!isDone(ALL_LESSONS[i].id)) return ALL_LESSONS[i].id;
    }
    return null;
  }

  function continueTarget() {
    if (state.lastLessonId && LESSON_INDEX.has(state.lastLessonId) && !isDone(state.lastLessonId)) {
      return state.lastLessonId;
    }
    const start = state.startAt && LESSON_INDEX.has(state.startAt) ? state.startAt : null;
    const next = firstIncompleteFrom(start);
    if (next) return next;
    const any = ALL_LESSONS.find(function (l) { return !isDone(l.id); });
    return any ? any.id : null;
  }

  // ---------------------------------------------------------------------------
  // Code buffers
  // ---------------------------------------------------------------------------
  function projectCode() {
    if (!state.project || typeof state.project.html !== 'string' || typeof state.project.css !== 'string') {
      state.project = { html: DATA.projectBase.html, css: DATA.projectBase.css };
    }
    return state.project;
  }

  function codeForLesson(lesson) {
    const unit = UNIT_BY_LESSON.get(lesson.id);
    if (unit && unit.project) return projectCode();
    let buf = state.code[lesson.id];
    if (!buf || typeof buf.html !== 'string' || typeof buf.css !== 'string') {
      const starter = lesson.starter || { html: '', css: '', js: '' };
      buf = { html: starter.html || '', css: starter.css || '', js: starter.js || '' };
      state.code[lesson.id] = buf;
    }
    if (typeof buf.js !== 'string') buf.js = '';
    return buf;
  }

  // ---------------------------------------------------------------------------
  // Toast + confirm dialog
  // ---------------------------------------------------------------------------
  let toastTimer = null;
  function showToast(message) {
    const region = $('#toast-region');
    if (!region) return;
    region.textContent = message;
    region.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      region.classList.remove('is-visible');
      region.textContent = '';
    }, 3400);
  }

  const dialogEl = $('#confirm-dialog');
  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      if (!dialogEl || typeof dialogEl.showModal !== 'function') {
        resolve(window.confirm(opts.title + '\n\n' + opts.message));
        return;
      }
      $('#dialog-title').textContent = opts.title;
      $('#dialog-desc').textContent = opts.message;
      const confirmBtn = $('#dialog-confirm');
      confirmBtn.textContent = opts.confirmLabel || 'Confirm';
      confirmBtn.className = 'btn ' + (opts.danger === false ? 'btn-primary' : 'btn-danger');
      dialogEl.returnValue = '';
      dialogEl.addEventListener('close', function onClose() {
        resolve(dialogEl.returnValue === 'confirm');
      }, { once: true });
      dialogEl.showModal();
      const cancelBtn = dialogEl.querySelector('button[value="cancel"]');
      if (cancelBtn) cancelBtn.focus();
    });
  }

  // ---------------------------------------------------------------------------
  // Small inline confirm-free helpers for dates (kept for future use)
  // ---------------------------------------------------------------------------
  function trackTitle() { return 'smootheasycoder'; }

  // ---------------------------------------------------------------------------
  // Header
  // ---------------------------------------------------------------------------
  function renderHeader(route) {
    const xp = totalXp();
    const level = levelFor(xp);
    const status = $('#header-status');
    if (status) {
      status.innerHTML =
        '<a class="level-pill" href="#/">' + icon('star') + '<span class="level-pill-lv">LV ' + level + '</span><span class="level-pill-xp">' + xp + ' XP</span>' +
        '<span class="sr-only"> — your level and experience points. Go to your path.</span></a>';
    }
    $$('.header-nav .nav-link').forEach(function (link) {
      const active = (link.dataset.nav === 'path' && route.view === 'home') ||
        (link.dataset.nav === 'playground' && route.view === 'playground') ||
        (link.dataset.nav === 'placement' && route.view === 'placement');
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  // ---------------------------------------------------------------------------
  // Routing
  // ---------------------------------------------------------------------------
  function parseRoute() {
    const hash = window.location.hash || '';
    const clean = hash.replace(/^#\/?/, '');
    const parts = clean.split('/').filter(Boolean);
    if (parts.length === 0) return { view: 'home' };
    if (parts[0] === 'placement' && parts.length === 1) return { view: 'placement' };
    if (parts[0] === 'playground' && parts.length === 1) return { view: 'playground' };
    if (parts[0] === 'lesson' && parts.length === 2) {
      let id = parts[1];
      try { id = decodeURIComponent(id); } catch (err) { return { view: 'unknown' }; }
      return { view: 'lesson', id: id };
    }
    return { view: 'unknown' };
  }

  // ---------------------------------------------------------------------------
  // Home view
  // ---------------------------------------------------------------------------
  function startOptions() {
    return [
      { id: 'html-heading', icon: 'code', title: 'Start with HTML', desc: 'Begin at the very start: structure a page with headings, links, and images.' },
      { id: 'css-first-rule', icon: 'palette', title: 'I know some HTML', desc: 'Skip ahead to CSS Foundations and start styling pages.' },
      { id: 'js-console', icon: 'terminal', title: 'I know HTML & CSS', desc: 'Jump into JavaScript Foundations and make pages interactive.' },
      { id: 'project-header', icon: 'store', title: 'I know HTML, CSS & JS', desc: 'Go straight to the e-commerce storefront project.' }
    ];
  }

  function renderUnit(unit) {
    const total = unit.lessons.length;
    const done = unit.lessons.filter(function (l) { return isDone(l.id); }).length;
    const pct = Math.round((done / total) * 100);
    const isProject = !!unit.project;
    const active = isProject ? projectActiveStep() : null;
    const firstIncompleteIdx = unit.lessons.findIndex(function (l) { return !isDone(l.id); });

    const rows = unit.lessons.map(function (lesson, i) {
      const complete = isDone(lesson.id);
      if (isProject && !complete && active !== null && i > active) {
        return '<li><div class="lesson-row is-locked" aria-disabled="true">' +
          '<span class="row-icon is-locked" aria-hidden="true">' + icon('lock') + '</span>' +
          '<span class="row-title">' + escapeHtml(lesson.title) + '</span>' +
          '<span class="row-meta"><span class="row-state">Locked</span></span>' +
          '</div></li>';
      }
      const isCurrent = isProject ? (!complete && i === active) : (!complete && i === firstIncompleteIdx);
      const stateLabel = complete ? 'Done' : (isCurrent ? 'Start here' : '');
      const rowIcon = complete
        ? icon('check')
        : (isCurrent ? icon('play') : '<span class="row-num">' + (i + 1) + '</span>');
      const iconClass = complete ? 'is-done' : (isCurrent ? 'is-current' : '');
      return '<li><a class="lesson-row' + (complete ? ' is-done' : '') + (isCurrent ? ' is-current' : '') + '" href="#/lesson/' + lesson.id + '">' +
        '<span class="row-icon ' + iconClass + '" aria-hidden="true">' + rowIcon + '</span>' +
        '<span class="row-title">' + escapeHtml(lesson.title) + '</span>' +
        '<span class="row-meta"><span class="row-xp">+' + lesson.xp + ' XP</span>' +
        (stateLabel ? '<span class="row-state ' + (complete ? 'is-done' : 'is-current') + '">' + stateLabel + '</span>' : '') +
        '</span></a></li>';
    }).join('');

    return '<article class="unit-card" aria-labelledby="unit-' + unit.id + '">' +
      '<header class="unit-head">' +
      '<span class="unit-icon" aria-hidden="true">' + icon(unit.icon) + '</span>' +
      '<div class="unit-head-text">' +
      '<h3 id="unit-' + unit.id + '">' + escapeHtml(unit.title) + (isProject ? ' <span class="tag">Project</span>' : '') + '</h3>' +
      '<p>' + escapeHtml(unit.blurb) + '</p>' +
      '</div>' +
      '<div class="unit-progress">' +
      '<span class="unit-count">' + done + ' of ' + total + ' wins</span>' +
      '<div class="meter meter-sm" role="progressbar" aria-label="' + escapeHtml(unit.title) + ' progress" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + done + '"><span style="width:' + pct + '%"></span></div>' +
      '</div>' +
      '</header>' +
      '<ul class="lesson-list">' + rows + '</ul>' +
      '</article>';
  }

  function badgeCard(badge, earned) {
    const ok = earned.has(badge.id);
    return '<li class="badge-card ' + (ok ? 'is-earned' : 'is-locked') + '">' +
      '<span class="badge-icon" aria-hidden="true">' + icon(badge.icon) + '</span>' +
      '<span class="badge-body">' +
      '<span class="badge-title">' + escapeHtml(badge.title) + '</span>' +
      '<span class="badge-desc">' + escapeHtml(badge.desc) + '</span>' +
      '<span class="badge-state">' + (ok ? icon('check') + ' Earned' : icon('lock') + ' Locked') + '</span>' +
      '</span>' +
      '</li>';
  }

  function upcomingCard(track) {
    return '<article class="upcoming-card">' +
      '<div class="upcoming-top">' +
      '<span class="track-tile" aria-hidden="true">' + escapeHtml(track.code) + '</span>' +
      '<div class="upcoming-title-wrap"><h3>' + escapeHtml(track.title) + '</h3><span class="tag tag-soft">' + escapeHtml(track.status) + ' · coming soon</span></div>' +
      '</div>' +
      '<p>' + escapeHtml(track.blurb) + '</p>' +
      '<a class="doc-link" href="' + escapeHtml(track.source.url) + '" target="_blank" rel="noopener noreferrer">' +
      icon('book') + '<span>' + escapeHtml(track.source.title) + '</span>' + icon('external') + '<span class="sr-only"> (opens in a new tab)</span></a>' +
      '</article>';
  }

  function homeView() {
    const xp = totalXp();
    const level = levelFor(xp);
    const rank = rankTitle(level);
    const doneCount = ALL_LESSONS.filter(function (l) { return isDone(l.id); }).length;
    const totalCount = ALL_LESSONS.length;
    const earned = badgesEarned();
    const targetId = continueTarget();
    const target = targetId ? lessonById(targetId) : null;
    const maxed = xp >= MAX_XP;
    const streakDays = currentStreak();
    const inLevel = maxed ? XP_PER_LEVEL : xp % XP_PER_LEVEL;
    const pct = maxed ? 100 : Math.round((inLevel / XP_PER_LEVEL) * 100);
    const remaining = maxed ? 0 : XP_PER_LEVEL - (xp % XP_PER_LEVEL);
    const placement = state.placement && state.placement.done ? state.placement : null;
    const placedLesson = placement ? lessonById(placement.lessonId) : null;
    const hasStarted = doneCount > 0 || !!state.lastLessonId || !!state.placement || !!state.choseStart;
    const storageWarning = storageFailed
      ? '<div class="storage-warning" id="storage-warning" role="status">' +
        '<p><strong>Progress isn\'t being saved in this browser.</strong> Keep this tab open, and back up your progress before you leave — or check your browser\'s storage settings.</p>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-action="export-progress">' + icon('download') + ' Back up progress</button>' +
        '</div>'
      : '';

    let ctaHref = '#/lesson/project-footer';
    let ctaLabel = 'Review your storefront';
    if (target) {
      ctaHref = '#/lesson/' + target.id;
      ctaLabel = (doneCount === 0 ? 'Start: ' : 'Continue: ') + target.title;
    }

    const startCards = startOptions().map(function (opt) {
      return '<a class="start-option" href="#/lesson/' + opt.id + '" data-start="' + opt.id + '">' +
        '<span class="start-icon" aria-hidden="true">' + icon(opt.icon) + '</span>' +
        '<span class="start-text"><span class="start-title">' + escapeHtml(opt.title) + '</span>' +
        '<span class="start-desc">' + escapeHtml(opt.desc) + '</span></span>' +
        icon('arrow-right', 'start-arrow') +
        '</a>';
    }).join('') +
      '<a class="start-option is-placement" href="#/placement">' +
      '<span class="start-icon" aria-hidden="true">' + icon('compass') + '</span>' +
      '<span class="start-text"><span class="start-title">Not sure? Take the placement test</span>' +
      '<span class="start-desc">6 quick questions suggest a starting point — no pressure.</span></span>' +
      icon('arrow-right', 'start-arrow') +
      '</a>';

    const placementNote = placement
      ? '<p class="placement-note">' + icon('compass') + '<span>Placement suggested starting at <strong>' +
        escapeHtml(placedLesson ? placedLesson.title : 'the beginning') + '</strong>. ' +
        '<a href="#/placement">Review the result</a></span></p>'
      : '';

    const startSection = hasStarted
      ? '<section class="section" aria-labelledby="start-title">' +
        '<details class="start-details">' +
        '<summary><span class="start-summary-title" id="start-title">Change starting point</span>' +
        '<span class="start-summary-hint">Jump to another place — your progress stays.</span></summary>' +
        '<div class="start-details-body"><div class="start-grid">' + startCards + '</div></div>' +
        '</details>' +
        '</section>'
      : '<section class="section" aria-labelledby="start-title">' +
        '<div class="section-head"><h2 id="start-title">Pick your starting point</h2>' +
        '<p>Take the placement test for a suggestion, or jump in wherever feels right. Lessons stay open, so you can revisit any of them anytime.</p></div>' +
        '<div class="start-grid">' + startCards + '</div>' +
        '</section>';

    return '<div class="page">' +
      storageWarning +
      '<section class="hero" aria-labelledby="hero-title">' +
      '<div class="hero-copy">' +
      '<p class="eyebrow">Interactive coding path</p>' +
      '<h1 id="hero-title" tabindex="-1">Learn to code, one small win at a time.</h1>' +
      '<p class="lede">Short, hands-on HTML, CSS and JavaScript objectives — built for students and AI-assisted coders who want to understand the code. Write real code in your browser, watch it run instantly, and collect small wins. Every idea links straight to the official documentation.</p>' +
      '<div class="hero-actions">' +
      '<a class="btn btn-primary btn-lg" href="' + ctaHref + '">' + escapeHtml(ctaLabel) + icon('arrow-right') + '</a>' +
      '<a class="btn btn-secondary btn-lg" href="#/placement">Take the placement test</a>' +
      '</div>' +
      '<p class="hero-note">No signup. Progress is saved in this browser.</p>' +
      '</div>' +
      '<aside class="level-card" aria-label="Your progress">' +
      '<div class="level-card-top">' +
      '<span class="level-avatar" aria-hidden="true">' + icon('bot') + '</span>' +
      '<div><p class="eyebrow">Level ' + level + '</p><p class="level-name">' + escapeHtml(rank) + '</p></div>' +
      '</div>' +
      '<div class="meter-row"><span>' + xp + ' XP</span><span>' + (maxed ? 'Max level' : remaining + ' XP to level ' + (level + 1)) + '</span></div>' +
      '<div class="meter" role="progressbar" aria-label="Progress to next level" aria-valuemin="0" aria-valuemax="' + XP_PER_LEVEL + '" aria-valuenow="' + inLevel + '"><span style="width:' + pct + '%"></span></div>' +
      '<dl class="level-stats">' +
      '<div><dt>Wins</dt><dd>' + doneCount + ' <span class="of">/ ' + totalCount + '</span></dd></div>' +
      '<div><dt>Badges</dt><dd>' + earned.size + ' <span class="of">/ ' + DATA.badges.length + '</span></dd></div>' +
      '<div><dt>Level</dt><dd>' + level + ' <span class="of">/ ' + DATA.ranks.length + '</span></dd></div>' +
      '<div><dt>Streak <span class="sr-only">— days in a row with a completed win</span></dt><dd>' + streakDays + ' <span class="of">' + (streakDays === 1 ? 'day' : 'days') + '</span></dd></div>' +
      '</dl>' +
      placementNote +
      '<div class="level-tools">' +
      '<button type="button" class="btn btn-secondary btn-sm" data-action="export-progress">' + icon('download') + ' Back up progress</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="import-progress">' + icon('upload') + ' Restore progress</button>' +
      '</div>' +
      '<input type="file" id="import-file" class="sr-only" accept=".json,application/json" tabindex="-1" aria-hidden="true">' +
      '</aside>' +
      '</section>' +

      startSection +

      '<section class="section playground-cta" aria-labelledby="playground-cta-title">' +
      '<div class="playground-cta-card">' +
      '<span class="playground-cta-icon" aria-hidden="true">' + icon('terminal') + '</span>' +
      '<div class="playground-cta-text"><h2 id="playground-cta-title">Just want to experiment?</h2>' +
      '<p>The playground is a free HTML, CSS and JavaScript sandbox with a live preview and console — no checks, no XP, nothing to break. It saves in this browser.</p></div>' +
      '<a class="btn btn-secondary" href="#/playground">Open playground' + icon('arrow-right') + '</a>' +
      '</div>' +
      '</section>' +

      '<section class="section" aria-labelledby="path-title">' +
      '<div class="section-head"><h2 id="path-title">Your path</h2>' +
      '<p>' + ALL_LESSONS.length + ' short wins across ' + DATA.units.length + ' units. Finish the HTML and CSS basics, make pages interactive with JavaScript, then build a real storefront.</p></div>' +
      '<div class="unit-list">' + DATA.units.map(renderUnit).join('') + '</div>' +
      '</section>' +

      '<section class="section" aria-labelledby="upcoming-title">' +
      '<div class="section-head"><h2 id="upcoming-title">What\'s next</h2>' +
      '<p>More tracks are on the way — grounded in their official documentation too.</p></div>' +
      '<div class="upcoming-grid">' + DATA.upcoming.map(upcomingCard).join('') + '</div>' +
      '</section>' +

      '<section class="section" aria-labelledby="badges-title">' +
      '<div class="section-head"><h2 id="badges-title">Badges</h2>' +
      '<p>' + earned.size + ' of ' + DATA.badges.length + ' earned. Badges unlock as you complete wins.</p></div>' +
      '<ul class="badge-grid">' + DATA.badges.map(function (b) { return badgeCard(b, earned); }).join('') + '</ul>' +
      '</section>' +

      '<footer class="page-footer">' +
      '<div>' +
      '<p class="footer-brand">' + trackTitle() + ' · v1.3</p>' +
      '<p>Every lesson links to the official documentation it teaches from — MDN Web Docs for HTML, CSS and JavaScript, python.org for the planned Python track.</p>' +
      '<p>Progress and code stay in this browser only. Back them up from the progress card above to keep a copy.</p>' +
      '</div>' +
      '<button type="button" class="btn btn-ghost btn-sm footer-reset" data-action="reset-all">' + icon('rotate') + ' Reset all progress</button>' +
      '</footer>' +
      '</div>';
  }

  // ---------------------------------------------------------------------------
  // Placement test
  // ---------------------------------------------------------------------------
  let placementUi = { active: false, index: 0, answers: [] };
  const PLACEMENT_DRAFT_KEY = STORAGE_KEY + ':placement-draft';

  function savePlacementDraft() {
    if (!placementUi.active) return;
    try {
      window.sessionStorage.setItem(PLACEMENT_DRAFT_KEY, JSON.stringify({ index: placementUi.index, answers: placementUi.answers }));
    } catch (err) { /* session storage unavailable: the draft stays in memory */ }
  }

  function clearPlacementDraft() {
    try { window.sessionStorage.removeItem(PLACEMENT_DRAFT_KEY); } catch (err) { /* ignore */ }
  }

  function loadPlacementDraft() {
    try {
      const raw = window.sessionStorage.getItem(PLACEMENT_DRAFT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const qs = DATA.placement.questions;
      if (!parsed || typeof parsed.index !== 'number' || !Array.isArray(parsed.answers)) return null;
      const index = Math.floor(parsed.index);
      if (index < 0 || index >= qs.length) return null;
      const answers = qs.map(function (q, i) {
        const a = parsed.answers[i];
        return typeof a === 'number' && a >= 0 && a < q.options.length ? a : null;
      });
      if (answers.every(function (a) { return a == null; })) return null;
      return { index: index, answers: answers };
    } catch (err) {
      return null;
    }
  }

  function renderPlacementRoute() {
    placementUi = { active: false, index: 0, answers: [] };
    if (state.placement && state.placement.done) {
      clearPlacementDraft();
      renderPlacementResult(state.placement, false);
      return;
    }
    const draft = loadPlacementDraft();
    if (draft) {
      placementUi = { active: true, index: draft.index, answers: draft.answers };
      drawPlacement();
      showToast('Placement test resumed where you left off.');
      return;
    }
    renderPlacementIntro();
  }

  function renderPlacementIntro() {
    const total = DATA.placement.questions.length;
    mainEl.innerHTML = '<div class="page page-narrow">' +
      '<a class="back-link" href="#/">' + icon('arrow-left') + '<span>Path</span></a>' +
      '<section class="intro-card placement-intro" aria-labelledby="placement-title">' +
      '<span class="result-icon" aria-hidden="true">' + icon('compass') + '</span>' +
      '<p class="eyebrow">Placement test</p>' +
      '<h1 id="placement-title" tabindex="-1">Find your starting point.</h1>' +
      '<p class="lede">' + total + ' quick questions about HTML and CSS. There\'s no grade that matters — the result just suggests where to begin. You can retake it anytime, or ignore it and pick your own starting point.</p>' +
      '<ul class="placement-facts">' +
      '<li>' + icon('check') + ' Takes about a minute</li>' +
      '<li>' + icon('check') + ' Every answer links to the official docs</li>' +
      '<li>' + icon('check') + ' Changes nothing until you choose a start</li>' +
      '</ul>' +
      '<div class="result-actions">' +
      '<button type="button" class="btn btn-primary btn-lg" id="placement-start">Start the placement test' + icon('arrow-right') + '</button>' +
      '<a class="btn btn-ghost" href="#/">Back to path</a>' +
      '</div>' +
      '</section>' +
      '</div>';
    const btn = $('#placement-start');
    if (btn) {
      btn.addEventListener('click', function () {
        clearPlacementDraft();
        placementUi = { active: true, index: 0, answers: new Array(total).fill(null) };
        drawPlacement();
      });
    }
    window.scrollTo(0, 0);
    focusMainHeading();
  }

  function drawPlacement() {
    if (!placementUi.active) return;
    const qs = DATA.placement.questions;
    const total = qs.length;
    const i = placementUi.index;
    const q = qs[i];
    const selected = placementUi.answers[i];
    const isLast = i === total - 1;

    mainEl.innerHTML = '<div class="page page-narrow">' +
      '<div class="placement-top">' +
      '<a class="back-link" href="#/">' + icon('arrow-left') + '<span>Exit test</span></a>' +
      '<span class="placement-count">Question ' + (i + 1) + ' of ' + total + '</span>' +
      '</div>' +
      '<div class="meter placement-meter" role="progressbar" aria-label="Test progress" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + i + '"><span style="width:' + Math.round((i / total) * 100) + '%"></span></div>' +
      '<form class="placement-card" id="placement-form" novalidate>' +
      '<fieldset class="placement-fieldset">' +
      '<legend class="sr-only">Question ' + (i + 1) + ': ' + escapeHtml(q.prompt) + '</legend>' +
      '<h1 class="q-title" id="placement-q" tabindex="-1">' + escapeHtml(q.prompt) + '</h1>' +
      '<div class="choices">' +
      q.options.map(function (opt, oi) {
        const isSel = selected === oi;
        return '<label class="choice' + (isSel ? ' is-selected' : '') + '">' +
          '<input type="radio" name="answer" value="' + oi + '"' + (isSel ? ' checked' : '') + '>' +
          '<span class="choice-text"><code>' + escapeHtml(opt) + '</code></span>' +
          '</label>';
      }).join('') +
      '</div>' +
      '</fieldset>' +
      '<div class="placement-actions">' +
      (i > 0 ? '<button type="button" class="btn btn-ghost" id="placement-back">' + icon('arrow-left') + ' Back</button>' : '<span></span>') +
      '<button type="submit" class="btn btn-primary" id="placement-next"' + (selected == null ? ' disabled' : '') + '>' +
      (isLast ? 'See my starting point' : 'Next question') + icon('arrow-right') + '</button>' +
      '</div>' +
      '</form>' +
      '</div>';

    const form = $('#placement-form');
    const nextBtn = $('#placement-next');
    const backBtn = $('#placement-back');

    form.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'answer') {
        placementUi.answers[i] = Number(e.target.value);
        savePlacementDraft();
        nextBtn.disabled = false;
        $$('.choice', form).forEach(function (label) {
          const input = label.querySelector('input');
          label.classList.toggle('is-selected', !!(input && input.checked));
        });
      }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (placementUi.answers[i] == null) return;
      if (isLast) { finishPlacement(); return; }
      placementUi.index = i + 1;
      savePlacementDraft();
      drawPlacement();
    });
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        placementUi.index = Math.max(0, i - 1);
        savePlacementDraft();
        drawPlacement();
      });
    }
    window.scrollTo(0, 0);
    focusEl($('#placement-q'));
  }

  function finishPlacement() {
    const qs = DATA.placement.questions;
    const answers = placementUi.answers;
    let score = 0;
    const missed = [];
    qs.forEach(function (q, i) {
      if (answers[i] === q.answer) score += 1;
      else missed.push(i);
    });
    const total = qs.length;
    const band = DATA.placement.bands.find(function (b) { return score <= b.max; }) || DATA.placement.bands[DATA.placement.bands.length - 1];
    state.placement = { done: true, score: score, total: total, lessonId: band.lessonId, unitId: band.unitId, missed: missed };
    clearPlacementDraft();
    saveState();
    placementUi.active = false;
    renderHeader(parseRoute());
    renderPlacementResult(state.placement, true);
  }

  function renderPlacementResult(result, justFinished) {
    const qs = DATA.placement.questions;
    const band = DATA.placement.bands.find(function (b) { return b.lessonId === result.lessonId; }) ||
      DATA.placement.bands.find(function (b) { return result.score <= b.max; }) ||
      DATA.placement.bands[0];
    const startLesson = lessonById(band.lessonId);
    const bands = DATA.placement.bands;
    const bandIdx = bands.findIndex(function (b) { return b.lessonId === band.lessonId; });
    const earlierLesson = bandIdx > 0 ? lessonById(bands[bandIdx - 1].lessonId) : null;

    const missedHtml = (result.missed || []).map(function (i) {
      const q = qs[i];
      if (!q) return '';
      return '<li class="review-item">' +
        '<p class="review-q">' + escapeHtml(q.prompt) + '</p>' +
        '<p class="review-a">' + md(q.explain) + '</p>' +
        '<a class="doc-link" href="' + escapeHtml(q.doc.url) + '" target="_blank" rel="noopener noreferrer">' +
        icon('book') + '<span>' + escapeHtml(q.doc.title) + '</span>' + icon('external') + '<span class="sr-only"> (opens in a new tab)</span></a>' +
        '</li>';
    }).join('');

    mainEl.innerHTML = '<div class="page page-narrow">' +
      '<a class="back-link" href="#/">' + icon('arrow-left') + '<span>Path</span></a>' +
      '<section class="result-card placement-result" aria-labelledby="result-title">' +
      '<span class="result-icon" aria-hidden="true">' + icon('compass') + '</span>' +
      '<p class="eyebrow">' + (justFinished ? 'Test complete — your suggested starting point' : 'Your saved placement result') + '</p>' +
      '<h1 id="result-title" tabindex="-1">' + escapeHtml(band.label) + '</h1>' +
      '<p class="lede">' + escapeHtml(band.blurb) + '</p>' +
      '<p class="score-line">You answered <strong>' + result.score + ' of ' + result.total + '</strong> questions correctly.</p>' +
      '<div class="result-actions">' +
      '<a class="btn btn-primary" href="#/lesson/' + startLesson.id + '" data-start="' + startLesson.id + '">Start at “' + escapeHtml(startLesson.title) + '”' + icon('arrow-right') + '</a>' +
      (earlierLesson ? '<a class="btn btn-secondary" href="#/lesson/' + earlierLesson.id + '" data-start="' + earlierLesson.id + '">One step earlier: “' + escapeHtml(earlierLesson.title) + '”</a>' : '') +
      '<button type="button" class="btn btn-secondary" id="placement-retake">Retake test</button>' +
      '<a class="btn btn-ghost" href="#/">Back to path</a>' +
      '</div>' +
      '<p class="result-hint">Start at any lesson from the path — project steps unlock in order as you finish them.</p>' +
      '</section>' +
      (missedHtml ? '<section class="review-card" aria-labelledby="review-title"><h2 id="review-title">Worth a quick look</h2>' +
        '<p class="docs-intro">These are the questions you missed, with the official docs that explain them.</p>' +
        '<ul class="review-list">' + missedHtml + '</ul></section>' : '') +
      '</div>';

    const retake = $('#placement-retake');
    if (retake) {
      retake.addEventListener('click', function () {
        clearPlacementDraft();
        placementUi = { active: true, index: 0, answers: new Array(qs.length).fill(null) };
        drawPlacement();
      });
    }
    window.scrollTo(0, 0);
    focusMainHeading();
  }

  // ---------------------------------------------------------------------------
  // Lesson view
  // ---------------------------------------------------------------------------
  let currentWorkspace = null;
  let viewSeq = 0;
  let lastView = null;

  function projectNavHtml(currentId) {
    const steps = projectLessons();
    const active = projectActiveStep();
    const items = steps.map(function (step, i) {
      const done = isDone(step.id);
      const isCurrent = step.id === currentId;
      if (done) {
        return '<li><a class="pn-item is-done' + (isCurrent ? ' is-current' : '') + '" href="#/lesson/' + step.id + '"' +
          (isCurrent ? ' aria-current="step"' : '') + '>' +
          '<span class="pn-num" aria-hidden="true">' + icon('check') + '</span>' +
          '<span class="pn-title">' + escapeHtml(step.title) + '</span>' +
          '<span class="sr-only"> (completed)</span></a></li>';
      }
      if (i === active) {
        return '<li><span class="pn-item is-current" aria-current="step">' +
          '<span class="pn-num" aria-hidden="true">' + (i + 1) + '</span>' +
          '<span class="pn-title">' + escapeHtml(step.title) + '</span>' +
          '<span class="sr-only"> (current step)</span></span></li>';
      }
      return '<li><span class="pn-item is-locked">' +
        '<span class="pn-num" aria-hidden="true">' + icon('lock') + '</span>' +
        '<span class="pn-title">' + escapeHtml(step.title) + '</span>' +
        '<span class="sr-only"> (locked)</span></span></li>';
    }).join('');
    return '<nav class="project-nav" aria-label="Storefront project steps"><p class="project-nav-label">' + icon('store') + ' Storefront project</p><ol>' + items + '</ol></nav>';
  }

  function lessonTabs(lesson) {
    const tabs = [
      { id: 'html', label: 'HTML', short: 'HTML', editorLabel: 'HTML code editor' },
      { id: 'css', label: 'CSS', short: 'CSS', editorLabel: 'CSS code editor' }
    ];
    if (lesson.js) tabs.push({ id: 'js', label: 'JS', short: 'JS', editorLabel: 'JavaScript code editor' });
    return tabs;
  }

  function tabMeta(lesson, tabId) {
    const tabs = lessonTabs(lesson);
    return tabs.find(function (t) { return t.id === tabId; }) || tabs[0];
  }

  function lessonViewHtml(lesson, unit, activeTab) {
    const unitIdx = unit.lessons.findIndex(function (l) { return l.id === lesson.id; });
    const stepItems = lesson.steps || [];
    const stepCount = stepItems.length;
    const sizeNote = stepCount === 1 ? '1 step' : (stepCount + ' steps');
    const label = unit.project
      ? 'Project · Step ' + (unitIdx + 1) + ' of ' + unit.lessons.length + ' · ' + sizeNote
      : unit.title + ' · Lesson ' + (unitIdx + 1) + ' of ' + unit.lessons.length + ' · ' + sizeNote;
    const completed = isDone(lesson.id);
    const learn = (lesson.learn || []).map(function (p) { return '<p>' + md(p) + '</p>'; }).join('');
    const steps = stepItems.map(function (s) { return '<li>' + md(s) + '</li>'; }).join('');
    const docs = (lesson.docs || []).map(function (d) {
      return '<li><a class="doc-link" href="' + escapeHtml(d.url) + '" target="_blank" rel="noopener noreferrer">' +
        icon('book') + '<span>' + escapeHtml(d.title) + '</span>' + icon('external') +
        '<span class="sr-only"> (opens in a new tab)</span></a></li>';
    }).join('');
    const meta = tabMeta(lesson, activeTab);
    const labelCode = meta.short;
    const tabsHtml = lessonTabs(lesson).map(function (t) {
      const selected = t.id === activeTab;
      return '<button type="button" role="tab" class="tab" id="tab-' + t.id + '" aria-controls="editor-panel" aria-selected="' + selected + '" tabindex="' + (selected ? '0' : '-1') + '">' + t.label + '</button>';
    }).join('');

    return '<div class="lesson-shell">' +
      '<section class="lesson-info" aria-labelledby="lesson-title">' +
      '<div class="lesson-info-inner">' +
      '<a class="back-link" href="#/">' + icon('arrow-left') + '<span>Path</span></a>' +
      (unit.project ? projectNavHtml(lesson.id) : '') +
      '<p class="eyebrow">' + escapeHtml(label) + '</p>' +
      '<h1 id="lesson-title" tabindex="-1">' + escapeHtml(lesson.title) + '</h1>' +
      (completed ? '<p class="done-note">' + icon('check') + ' Completed — nice work.</p>' : '') +
      '<a class="jump-link" id="jump-to-editor" href="#code-editor">' + icon('arrow-right') + '<span>Jump to code editor</span></a>' +
      '<div class="goal-card">' +
      '<span class="goal-icon" aria-hidden="true">' + icon('flag') + '</span>' +
      '<div><p class="goal-label">Your win</p><p class="goal-text">' + md(lesson.win) + '</p></div>' +
      '</div>' +
      '<section class="info-section" aria-labelledby="learn-h">' +
      '<h2 id="learn-h">How it works</h2>' +
      learn +
      '</section>' +
      '<section class="info-section" aria-labelledby="steps-h">' +
      '<h2 id="steps-h">Do this</h2>' +
      '<ol class="steps-list">' + steps + '</ol>' +
      '</section>' +
      '<section class="info-section hints" aria-labelledby="hints-h">' +
      '<h2 id="hints-h">Stuck? Get a hint</h2>' +
      '<button type="button" class="btn btn-secondary btn-sm" id="hint-btn" aria-expanded="false" aria-controls="hint-list">' + icon('hint') + ' Show a hint</button>' +
      '<ul class="hint-list" id="hint-list" aria-live="polite" hidden></ul>' +
      '<p class="hint-foot" id="hint-foot" hidden>That\'s every hint. Re-read the official docs below — they explain the exact rule — or load a worked solution.</p>' +
      '<div class="solution-row" id="solution-row" hidden>' +
      '<button type="button" class="btn btn-secondary btn-sm" id="solution-btn">' + icon('code') + ' Show solution</button>' +
      '<p class="solution-note">Replaces your current code with a worked answer you can edit.</p>' +
      '</div>' +
      '</section>' +
      '<section class="info-section" aria-labelledby="docs-h">' +
      '<h2 id="docs-h">Official docs</h2>' +
      '<p class="docs-intro">Every idea in this lesson comes from these pages.</p>' +
      '<ul class="docs-list">' + docs + '</ul>' +
      '</section>' +
      '</div>' +
      '</section>' +

      '<section class="lesson-workspace" aria-label="Code workspace">' +
      '<div class="editor-pane">' +
      '<div class="pane-head">' +
      '<div class="editor-tabs" role="tablist" aria-label="Code files">' +
      tabsHtml +
      '</div>' +
      '<div class="pane-actions">' +
      '<button type="button" class="btn btn-ghost btn-sm" id="undo-replace" hidden>' + icon('rotate') + ' <span id="undo-replace-label">Undo</span></button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="reset-code">' + icon('rotate') + ' Reset code</button>' +
      '</div>' +
      '</div>' +
      '<div class="editor-panel" id="editor-panel" role="tabpanel" aria-labelledby="tab-' + activeTab + '">' +
      '<div class="editor-wrap">' +
      '<div class="editor-gutter" aria-hidden="true"><div class="editor-gutter-inner" id="editor-gutter"></div></div>' +
      '<div class="editor-code">' +
      '<label class="sr-only" for="code-editor" id="editor-label">' + escapeHtml(meta.editorLabel) + '</label>' +
      '<pre class="code-highlight" id="code-highlight" aria-hidden="true"><code id="code-highlight-code"></code></pre>' +
      '<textarea id="code-editor" class="code-editor" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-describedby="editor-tips" title="Press Esc then Tab to move focus out of the editor"></textarea>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="editor-foot">' +
      '<span class="editor-lang" id="editor-lang">' + labelCode + '</span>' +
      '<span class="save-state" id="save-state" role="status"></span>' +
      '<span class="editor-tips" id="editor-tips"><kbd>Tab</kbd> = 2 spaces · <kbd>Esc</kbd> then <kbd>Tab</kbd> leaves the editor · <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd> checks</span>' +
      '<span class="editor-touch-tip">Tap <strong>Check my work</strong> to verify your code</span>' +
      '</div>' +
      '</div>' +

      '<div class="preview-pane">' +
      '<div class="pane-head">' +
      '<h2 class="pane-title">Live preview</h2>' +
      '<span class="live-indicator"><span class="live-dot" aria-hidden="true"></span>Live</span>' +
      '</div>' +
      '<div class="preview-frame-wrap">' +
      '<iframe id="preview" class="preview-frame" title="Live preview of your code" sandbox="' + (lesson.js ? 'allow-scripts' : 'allow-same-origin') + '"></iframe>' +
      '<div class="preview-empty" id="preview-empty" hidden>' +
      '<span class="preview-empty-icon" aria-hidden="true">' + icon('code') + '</span>' +
      '<p>Your preview appears here as you write code.</p>' +
      '</div>' +
      '</div>' +
      (lesson.js
        ? '<div class="console-pane" aria-labelledby="console-title">' +
          '<div class="console-head"><h2 class="pane-title" id="console-title">Console</h2><span class="console-tip">console.log() output</span></div>' +
          '<div class="console-body" role="log" aria-live="polite" aria-relevant="additions"><ul class="console-output" id="console-output"></ul></div>' +
          '</div>'
        : '') +
      '</div>' +

      '<div class="action-bar" id="action-bar">' +
      '<div class="check-result" id="check-result" role="status" aria-live="polite" aria-atomic="true"></div>' +
      '<div class="action-buttons" id="action-buttons"></div>' +
      '</div>' +
      '</section>' +
      '</div>';
  }

  /* Runs inside the sandboxed JS preview (opaque origin, allow-scripts only).
     Self-contained — it is serialized with Function.prototype.toString and
     injected before the learner's script. Its messages are tagged
     __secConsole / __secResult so the parent can verify them. */
  function previewHarness() {
    var logs = [];
    function format(value) {
      if (typeof value === 'string') return value;
      if (value === null) return 'null';
      if (typeof value === 'undefined') return 'undefined';
      if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
      if (typeof value === 'function') return '[Function ' + (value.name || 'anonymous') + ']';
      try { return JSON.stringify(value); } catch (err) { return String(value); }
    }
    function send(message) {
      try { window.parent.postMessage(message, '*'); } catch (err) { /* ignore */ }
    }
    function record(level, text) {
      logs.push({ level: level, text: text });
      send({ __secConsole: true, level: level, text: text });
    }
    ['log', 'info', 'warn', 'error'].forEach(function (method) {
      var original = console[method];
      console[method] = function () {
        var parts = [];
        for (var i = 0; i < arguments.length; i++) parts.push(format(arguments[i]));
        record(method === 'log' || method === 'info' ? 'log' : method, parts.join(' '));
        if (typeof original === 'function') {
          try { original.apply(console, arguments); } catch (err) { /* ignore */ }
        }
      };
    });
    window.addEventListener('error', function (event) {
      record('error', (event && event.message) || 'Script error');
    });
    window.addEventListener('unhandledrejection', function (event) {
      record('error', 'Unhandled promise rejection: ' + format(event && event.reason));
    });
    function matchesText(check) {
      var nodes = document.querySelectorAll(check.selector);
      for (var i = 0; i < nodes.length; i++) {
        if ((nodes[i].textContent || '').indexOf(check.contains) !== -1) return true;
      }
      return false;
    }
    function evaluate(check) {
      if (check.type === 'output') {
        return logs.some(function (entry) {
          return entry.level !== 'error' && entry.text.indexOf(check.contains) !== -1;
        });
      }
      if (check.type === 'domText') return matchesText(check);
      if (check.type === 'domCount') return document.querySelectorAll(check.selector).length >= (check.min || 1);
      if (check.type === 'domExists') return !!document.querySelector(check.selector);
      return false;
    }
    window.addEventListener('message', function (event) {
      var data = event && event.data;
      if (!data || data.__secCheck !== true) return;
      var clicks = data.clicks || [];
      for (var c = 0; c < clicks.length; c++) {
        var target = document.querySelector(clicks[c]);
        if (target && typeof target.click === 'function') target.click();
      }
      var results = [];
      var checks = data.checks || [];
      for (var i = 0; i < checks.length; i++) {
        var pass = false;
        try { pass = evaluate(checks[i]); } catch (err) { pass = false; }
        results.push({ pass: pass, desc: checks[i].desc });
      }
      send({ __secResult: true, id: data.id, results: results });
    });
  }

  function escapeInlineScript(code) {
    return String(code == null ? '' : code).replace(/<\/(script)/gi, '<\\/$1');
  }

  /* Static lessons: sandbox="allow-same-origin" (scripts never run), so the
     parent can read the preview DOM. JavaScript lessons: js is a string and
     the frame runs with sandbox="allow-scripts" only (opaque origin). */
  function buildSrcDoc(html, css, js) {
    const head = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<style>' + (css || '') + '</style></head><body>' + (html || '');
    if (js === null || typeof js === 'undefined') return head + '</body></html>';
    const harness = '(' + previewHarness.toString() + ')();';
    return head +
      '<script>' + escapeInlineScript(harness) + '</' + 'script>' +
      '<script>' + escapeInlineScript(js) + '</' + 'script>' +
      '</body></html>';
  }

  // ---------------------------------------------------------------------------
  // Editor syntax highlighting (renders behind the transparent textarea;
  // every original character is preserved so the layers stay aligned)
  // ---------------------------------------------------------------------------
  function hlHtmlTag(tag) {
    const esc = escapeHtml;
    if (tag.slice(0, 4) === '<!--') return '<span class="tok-comment">' + esc(tag) + '</span>';
    if (tag.slice(0, 2) === '<!') return '<span class="tok-meta">' + esc(tag) + '</span>';
    const n = tag.length;
    let out = '<span class="tok-punct">' + esc(tag[0]) + '</span>';
    let i = 1;
    if (tag[i] === '/') { out += '<span class="tok-punct">/</span>'; i += 1; }
    let j = i;
    while (j < n && /[A-Za-z0-9:-]/.test(tag[j])) j += 1;
    if (j > i) { out += '<span class="tok-tag">' + esc(tag.slice(i, j)) + '</span>'; i = j; }
    const closes = tag[n - 1] === '>';
    const end = closes ? n - 1 : n;
    while (i < end) {
      const ch = tag[i];
      if (/\s/.test(ch)) {
        let k = i;
        while (k < end && /\s/.test(tag[k])) k += 1;
        out += esc(tag.slice(i, k));
        i = k;
      } else if (ch === '=') {
        out += '<span class="tok-punct">=</span>';
        i += 1;
      } else if (ch === '"' || ch === "'") {
        let k = i + 1;
        while (k < end && tag[k] !== ch) k += 1;
        if (k < end) k += 1;
        out += '<span class="tok-string">' + esc(tag.slice(i, k)) + '</span>';
        i = k;
      } else if (ch === '/' || ch === '>') {
        out += '<span class="tok-punct">' + esc(ch) + '</span>';
        i += 1;
      } else {
        let k = i;
        while (k < end && !/[\s="'>/]/.test(tag[k])) k += 1;
        if (k === i) k += 1;
        out += '<span class="tok-attr">' + esc(tag.slice(i, k)) + '</span>';
        i = k;
      }
    }
    if (closes) out += '<span class="tok-punct">&gt;</span>';
    return out;
  }

  function highlightHtml(src) {
    const esc = escapeHtml;
    const n = src.length;
    let out = '';
    let i = 0;
    while (i < n) {
      if (src.slice(i, i + 4) === '<!--') {
        let end = src.indexOf('-->', i + 4);
        end = end === -1 ? n : end + 3;
        out += '<span class="tok-comment">' + esc(src.slice(i, end)) + '</span>';
        i = end;
      } else if (src[i] === '<' && /[A-Za-z!/?]/.test(src[i + 1] || '')) {
        let j = i + 1;
        let quote = null;
        while (j < n) {
          const ch = src[j];
          if (quote) { if (ch === quote) quote = null; }
          else if (ch === '"' || ch === "'") quote = ch;
          else if (ch === '>') { j += 1; break; }
          j += 1;
        }
        out += hlHtmlTag(src.slice(i, j));
        i = j;
      } else {
        let j = src.indexOf('<', i + 1);
        if (j === -1) j = n;
        out += '<span class="tok-text">' + esc(src.slice(i, j)) + '</span>';
        i = j;
      }
    }
    return out;
  }

  function highlightCss(src) {
    const esc = escapeHtml;
    const n = src.length;
    const punct = function (ch) { return '<span class="tok-punct">' + esc(ch) + '</span>'; };
    let out = '';
    let i = 0;
    let mode = 'selector'; // selector | prop | value
    while (i < n) {
      if (src.slice(i, i + 2) === '/*') {
        let end = src.indexOf('*/', i + 2);
        end = end === -1 ? n : end + 2;
        out += '<span class="tok-comment">' + esc(src.slice(i, end)) + '</span>';
        i = end;
        continue;
      }
      const ch = src[i];
      if (mode === 'selector') {
        if (ch === '{') { out += punct('{'); i += 1; mode = 'prop'; continue; }
        if (ch === '}') { out += punct('}'); i += 1; continue; }
        let j = i;
        while (j < n && src[j] !== '{' && src[j] !== '}' && src.slice(j, j + 2) !== '/*') j += 1;
        if (j === i) { out += esc(ch); i += 1; continue; }
        out += '<span class="tok-selector">' + esc(src.slice(i, j)) + '</span>';
        i = j;
      } else if (mode === 'prop') {
        if (/\s/.test(ch)) {
          let j = i;
          while (j < n && /\s/.test(src[j])) j += 1;
          out += esc(src.slice(i, j));
          i = j;
        } else if (ch === ':') { out += punct(':'); i += 1; mode = 'value'; }
        else if (ch === ';') { out += punct(';'); i += 1; }
        else if (ch === '}') { out += punct('}'); i += 1; mode = 'selector'; }
        else {
          let j = i;
          while (j < n && !/[\s:;{}]/.test(src[j]) && src.slice(j, j + 2) !== '/*') j += 1;
          if (j === i) j += 1;
          out += '<span class="tok-prop">' + esc(src.slice(i, j)) + '</span>';
          i = j;
        }
      } else {
        if (ch === '"' || ch === "'") {
          let j = i + 1;
          while (j < n && src[j] !== ch) { if (src[j] === '\\') j += 1; j += 1; }
          if (j < n) j += 1;
          out += '<span class="tok-string">' + esc(src.slice(i, j)) + '</span>';
          i = j;
        } else if (ch === ';') { out += punct(';'); i += 1; mode = 'prop'; }
        else if (ch === '}') { out += punct('}'); i += 1; mode = 'selector'; }
        else if (ch === '(' || ch === ')' || ch === ',') { out += punct(ch); i += 1; }
        else if (/\s/.test(ch)) {
          let j = i;
          while (j < n && /\s/.test(src[j])) j += 1;
          out += esc(src.slice(i, j));
          i = j;
        } else if (/[0-9.#+-]/.test(ch)) {
          let j = i + 1;
          while (j < n && /[0-9a-zA-Z.%#+-]/.test(src[j])) j += 1;
          out += '<span class="tok-number">' + esc(src.slice(i, j)) + '</span>';
          i = j;
        } else {
          let j = i;
          while (j < n && !/[\s;{}()"',]/.test(src[j]) && src.slice(j, j + 2) !== '/*') j += 1;
          if (j === i) j += 1;
          out += '<span class="tok-value">' + esc(src.slice(i, j)) + '</span>';
          i = j;
        }
      }
    }
    return out;
  }

  function highlightJs(src) {
    const esc = escapeHtml;
    const keywords = { const: 1, let: 1, var: 1, function: 1, return: 1, if: 1, else: 1, for: 1, while: 1, of: 1, in: 1, new: 1, typeof: 1, true: 1, false: 1, null: 1, undefined: 1 };
    const globals = { console: 1, document: 1, window: 1 };
    const n = src.length;
    let out = '';
    let i = 0;
    while (i < n) {
      const ch = src[i];
      if (src.slice(i, i + 2) === '//') {
        let end = src.indexOf('\n', i);
        if (end === -1) end = n;
        out += '<span class="tok-comment">' + esc(src.slice(i, end)) + '</span>';
        i = end;
      } else if (src.slice(i, i + 2) === '/*') {
        let end = src.indexOf('*/', i + 2);
        end = end === -1 ? n : end + 2;
        out += '<span class="tok-comment">' + esc(src.slice(i, end)) + '</span>';
        i = end;
      } else if (ch === '"' || ch === "'" || ch === '`') {
        let j = i + 1;
        while (j < n && src[j] !== ch) {
          if (src[j] === '\\') j += 1;
          j += 1;
        }
        if (j < n) j += 1;
        out += '<span class="tok-string">' + esc(src.slice(i, j)) + '</span>';
        i = j;
      } else if (/[A-Za-z_$]/.test(ch)) {
        let j = i + 1;
        while (j < n && /[A-Za-z0-9_$]/.test(src[j])) j += 1;
        const word = src.slice(i, j);
        if (keywords[word]) out += '<span class="tok-keyword">' + esc(word) + '</span>';
        else if (globals[word]) out += '<span class="tok-prop">' + esc(word) + '</span>';
        else out += esc(word);
        i = j;
      } else if (/[0-9]/.test(ch)) {
        let j = i + 1;
        while (j < n && /[0-9.]/.test(src[j])) j += 1;
        out += '<span class="tok-number">' + esc(src.slice(i, j)) + '</span>';
        i = j;
      } else {
        out += esc(ch);
        i += 1;
      }
    }
    return out;
  }

  function renderActionButtons(view, mode) {
    const buttonsEl = $('#action-buttons');
    if (!buttonsEl) return;
    const next = nextLessonFor(view.lesson.id);
    const nextLabel = next ? 'Next: ' + escapeHtml(next.title) : '';
    let html = '';
    if (mode === 'pass') {
      html += '<a class="btn btn-ghost" href="#/">' + icon('arrow-left') + ' Back to path</a>';
      html += next
        ? '<a class="btn btn-primary" href="#/lesson/' + next.id + '">' + nextLabel + icon('arrow-right') + '</a>'
        : '<a class="btn btn-primary" href="#/">Back to path' + icon('arrow-right') + '</a>';
    } else if (mode === 'completed') {
      html += '<button type="button" class="btn btn-secondary" data-action="check">' + icon('check') + ' Check my work</button>';
      html += next
        ? '<a class="btn btn-primary" href="#/lesson/' + next.id + '">' + nextLabel + icon('arrow-right') + '</a>'
        : '<a class="btn btn-primary" href="#/">Back to path' + icon('arrow-right') + '</a>';
    } else if (mode === 'fail') {
      html += '<button type="button" class="btn btn-primary" data-action="check">' + icon('rotate') + ' Check again</button>';
    } else {
      html += '<button type="button" class="btn btn-primary" data-action="check">' + icon('check') + ' Check my work</button>';
    }
    buttonsEl.innerHTML = html;
  }

  function resetConsole(view) {
    if (!view.consoleOutput) return;
    view.consoleOutput.innerHTML = '<li class="console-empty">console.log() output appears here.</li>';
  }

  function appendConsoleLine(view, level, text) {
    if (!view.consoleOutput) return;
    const empty = view.consoleOutput.querySelector('.console-empty');
    if (empty) empty.remove();
    const li = document.createElement('li');
    li.className = 'console-line' + (level === 'error' ? ' is-error' : (level === 'warn' ? ' is-warn' : ''));
    const span = document.createElement('span');
    span.className = 'console-text';
    span.textContent = text;
    li.appendChild(span);
    view.consoleOutput.appendChild(li);
    view.consoleOutput.scrollTop = view.consoleOutput.scrollHeight;
  }

  function attachLessonHandlers(lesson, unit, code, activeTab) {
    const view = {
      lesson: lesson,
      unit: unit,
      code: code,
      activeTab: activeTab,
      editor: $('#code-editor'),
      preview: $('#preview'),
      highlight: $('#code-highlight'),
      highlightCode: $('#code-highlight-code'),
      gutter: $('#editor-gutter'),
      previewEmpty: $('#preview-empty'),
      consoleOutput: $('#console-output'),
      scripted: !!lesson.js,
      tabs: lessonTabs(lesson),
      lineCount: 0,
      previewTimer: null,
      loadResolvers: [],
      previewScroll: 0,
      hintIndex: 0,
      checking: false,
      seq: viewSeq
    };
    currentWorkspace = view;

    const editor = view.editor;
    const previewFrame = view.preview;
    const desk = $('.lesson-info');

    // --- undo for whole-code replacements (reset / solution)
    let undoSnapshot = null;
    const undoBtn = $('#undo-replace');
    const undoLabel = $('#undo-replace-label');

    function captureCode() {
      return { html: view.code.html || '', css: view.code.css || '', js: view.scripted ? (view.code.js || '') : null };
    }

    function rememberUndo(label, snapshot) {
      undoSnapshot = snapshot;
      if (undoBtn && undoLabel) {
        undoLabel.textContent = label;
        undoBtn.hidden = false;
      }
    }

    function clearUndo() {
      undoSnapshot = null;
      if (undoBtn) undoBtn.hidden = true;
    }

    function restoreBuffers(next) {
      view.code.html = next.html || '';
      view.code.css = next.css || '';
      if (view.scripted) view.code.js = next.js || '';
      editor.value = view.code[view.activeTab] || '';
      editor.scrollTop = 0;
      editor.scrollLeft = 0;
      refreshEditor();
      view.code[view.activeTab] = editor.value;
    }

    // --- "Jump to code editor" (shown when the layout stacks on narrow screens)
    const jumpLink = $('#jump-to-editor');
    if (jumpLink) {
      jumpLink.addEventListener('click', function (e) {
        e.preventDefault();
        try { editor.scrollIntoView({ block: 'center' }); } catch (err) { editor.scrollIntoView(); }
        focusEl(editor);
      });
    }

    // --- editor decoration helpers (line numbers + syntax highlighting)
    function placeholderFor(tab) {
      if (tab === 'js') return 'Write your JavaScript here…';
      const hasCssChecks = (lesson.checks || []).some(function (c) {
        return c.type === 'cssRule' || c.type === 'cssComputed';
      });
      if (tab === 'css') {
        return hasCssChecks ? 'Write your CSS here…' : 'Optional: CSS for styling the preview. This lesson only needs HTML.';
      }
      return lesson.defaultTab === 'css' ? 'The HTML starter is here — edit it if you like.' : 'Write your HTML here…';
    }

    function syncEditorScroll() {
      if (!view.highlight) return;
      view.highlight.scrollTop = editor.scrollTop;
      view.highlight.scrollLeft = editor.scrollLeft;
      if (view.gutter) view.gutter.style.transform = 'translateY(' + (-editor.scrollTop) + 'px)';
    }

    function refreshEditor() {
      const text = editor.value;
      if (view.highlightCode) {
        view.highlightCode.innerHTML = view.activeTab === 'css' ? highlightCss(text) :
          (view.activeTab === 'js' ? highlightJs(text) : highlightHtml(text));
      }
      const lines = text.split('\n').length;
      if (view.gutter && lines !== view.lineCount) {
        view.lineCount = lines;
        let nums = '';
        for (let k = 1; k <= lines; k++) nums += '<span>' + k + '</span>';
        view.gutter.innerHTML = nums;
      }
      editor.placeholder = placeholderFor(view.activeTab);
      syncEditorScroll();
    }

    view.paint = function () {
      return new Promise(function (resolve) {
        const timer = setTimeout(function () {
          resolve(view.scripted ? false : previewFrame.contentDocument);
        }, 1500);
        view.loadResolvers.push(function (doc) {
          clearTimeout(timer);
          resolve(doc);
        });
        if (view.scripted) resetConsole(view);
        previewFrame.srcdoc = buildSrcDoc(view.code.html || '', view.code.css || '', view.scripted ? (view.code.js || '') : null);
      });
    };

    view.schedulePreview = function () {
      clearTimeout(view.previewTimer);
      view.previewTimer = setTimeout(function () {
        view.previewTimer = null;
        if (currentWorkspace === view) view.paint();
      }, 180);
    };

    previewFrame.addEventListener('load', function () {
      // Scripted (JavaScript) previews run with sandbox="allow-scripts" only, so
      // the frame has an opaque origin: the parent can't touch its DOM, and
      // checks receive their results over postMessage from the harness.
      if (view.scripted) {
        const resolvers = view.loadResolvers.splice(0);
        resolvers.forEach(function (fn) { fn(true); });
        return;
      }
      const win = previewFrame.contentWindow;
      const doc = previewFrame.contentDocument;
      if (win) {
        // Keep the preview where the learner scrolled it while editing.
        try { if (view.previewScroll) win.scrollTo(0, view.previewScroll); } catch (e) { /* ignore */ }
        win.addEventListener('scroll', function () {
          view.previewScroll = win.scrollY || 0;
        }, { passive: true });
      }
      if (view.previewEmpty) {
        view.previewEmpty.hidden = !!(doc && doc.body && doc.body.children.length > 0);
      }
      const resolvers = view.loadResolvers.splice(0);
      resolvers.forEach(function (fn) { fn(doc); });
    });

    // --- editor setup
    editor.value = code[activeTab] || '';
    refreshEditor();

    function onCodeChanged() {
      const resultEl = $('#check-result');
      if (resultEl) resultEl.innerHTML = '';
      renderActionButtons(view, isDone(lesson.id) ? 'completed' : 'default');
    }

    editor.addEventListener('input', function () {
      view.code[view.activeTab] = editor.value;
      refreshEditor();
      clearUndo();
      setSaveState('Saving…');
      persistSoon();
      onCodeChanged();
      view.schedulePreview();
    });
    editor.addEventListener('scroll', syncEditorScroll, { passive: true });

    editor.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        editor.dataset.tabRelease = '1';
        return;
      }
      if (e.key === 'Tab' && !e.shiftKey && editor.dataset.tabRelease !== '1') {
        e.preventDefault();
        insertAtCursor(editor, '  ');
        return;
      }
      if (e.key !== 'Tab') editor.dataset.tabRelease = '';
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runCheck(view);
      }
    });
    editor.addEventListener('blur', function () { editor.dataset.tabRelease = ''; });

    // --- tabs
    function switchTab(tab, focusEditor, focusTab) {
      const known = view.tabs.some(function (t) { return t.id === tab; });
      if (!known) return;
      if (tab === view.activeTab) {
        if (focusEditor) editor.focus();
        return;
      }
      view.code[view.activeTab] = editor.value;
      view.activeTab = tab;
      editor.value = view.code[tab] || '';
      editor.scrollTop = 0;
      editor.scrollLeft = 0;
      refreshEditor();
      view.tabs.forEach(function (t) {
        const btn = document.getElementById('tab-' + t.id);
        if (!btn) return;
        const selected = t.id === tab;
        btn.setAttribute('aria-selected', selected ? 'true' : 'false');
        btn.tabIndex = selected ? 0 : -1;
      });
      $('#editor-panel').setAttribute('aria-labelledby', 'tab-' + tab);
      const meta = tabMeta(lesson, tab);
      $('#editor-label').textContent = meta.editorLabel;
      $('#editor-lang').textContent = meta.short;
      updateLessonContext(lesson.id, { tab: tab });
      if (focusEditor) editor.focus();
      else if (focusTab) focusEl(document.getElementById('tab-' + tab));
    }

    const tablist = $('.editor-tabs');
    tablist.addEventListener('click', function (e) {
      const btn = e.target.closest('[role="tab"]');
      if (!btn) return;
      const tab = btn.id.replace(/^tab-/, '');
      switchTab(tab, e.detail > 0, e.detail === 0);
    });
    tablist.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      const ids = view.tabs.map(function (t) { return t.id; });
      let idx = ids.indexOf(view.activeTab);
      if (e.key === 'ArrowRight') idx = (idx + 1) % ids.length;
      else if (e.key === 'ArrowLeft') idx = (idx - 1 + ids.length) % ids.length;
      else if (e.key === 'Home') idx = 0;
      else idx = ids.length - 1;
      switchTab(ids[idx], false, true);
    });

    // --- hints (revealed hints are remembered per lesson)
    const hintBtn = $('#hint-btn');
    const hintList = $('#hint-list');
    const hintFoot = $('#hint-foot');
    const solutionRow = $('#solution-row');

    function revealHint(record) {
      const hints = lesson.hints || [];
      if (view.hintIndex >= hints.length) return;
      const li = document.createElement('li');
      li.innerHTML = md(hints[view.hintIndex]);
      hintList.appendChild(li);
      hintList.hidden = false;
      hintBtn.setAttribute('aria-expanded', 'true');
      view.hintIndex += 1;
      if (view.hintIndex >= hints.length) {
        hintBtn.hidden = true;
        hintFoot.hidden = false;
        if (solutionRow) solutionRow.hidden = false;
      } else {
        hintBtn.innerHTML = icon('hint') + ' Show another hint';
      }
      if (record) updateLessonContext(lesson.id, { hints: view.hintIndex });
    }

    hintBtn.addEventListener('click', function () { revealHint(true); });

    const savedHints = (state.context[lesson.id] && state.context[lesson.id].hints) || 0;
    for (let h = 0; h < savedHints; h++) revealHint(false);

    // --- worked solution (offered after every hint has been revealed)
    const solutionBtn = $('#solution-btn');
    if (solutionBtn) {
      solutionBtn.addEventListener('click', function () {
        confirmDialog({
          title: 'Show the solution?',
          message: 'This replaces your current ' + (view.scripted ? 'HTML, CSS and JavaScript' : 'HTML and CSS') + ' with a worked solution for this ' +
            (unit.project ? 'project step' : 'lesson') + '. You can keep editing it afterwards.',
          confirmLabel: 'Load solution',
          danger: false
        }).then(function (ok) {
          if (!ok || currentWorkspace !== view) return;
          const snapshot = captureCode();
          const solution = lesson.solution || { html: '', css: '', js: '' };
          view.code.html = solution.html || '';
          view.code.css = solution.css || '';
          if (view.scripted) view.code.js = solution.js || '';
          editor.value = view.code[view.activeTab] || '';
          editor.scrollTop = 0;
          editor.scrollLeft = 0;
          refreshEditor();
          view.previewScroll = 0;
          rememberUndo('Undo solution', snapshot);
          saveState();
          const resultEl = $('#check-result');
          if (resultEl) resultEl.innerHTML = '';
          renderActionButtons(view, isDone(lesson.id) ? 'completed' : 'default');
          view.paint();
          showToast('Solution loaded — read it, then check your work.');
          focusEl(editor);
        });
      });
    }

    // --- reset code
    const resetBtn = $('#reset-code');
    resetBtn.addEventListener('click', function () {
      const isProject = !!unit.project;
      confirmDialog({
        title: isProject ? 'Reset project code?' : 'Reset code?',
        message: isProject
          ? 'This restores the starter code for the storefront. Your current HTML and CSS will be replaced.'
          : 'This restores the starter code for this lesson. Your current ' + (view.scripted ? 'HTML, CSS and JavaScript' : 'HTML and CSS') + ' will be replaced.',
        confirmLabel: 'Reset code'
      }).then(function (ok) {
        if (!ok || currentWorkspace !== view) return;
        const snapshot = captureCode();
        const starter = isProject ? DATA.projectBase : (lesson.starter || { html: '', css: '', js: '' });
        view.code.html = starter.html || '';
        view.code.css = starter.css || '';
        if (view.scripted) view.code.js = starter.js || '';
        editor.value = view.code[view.activeTab] || '';
        editor.scrollTop = 0;
        editor.scrollLeft = 0;
        refreshEditor();
        view.code[view.activeTab] = editor.value;
        view.previewScroll = 0;
        rememberUndo('Undo reset', snapshot);
        saveState();
        const resultEl = $('#check-result');
        if (resultEl) resultEl.innerHTML = '';
        renderActionButtons(view, isDone(lesson.id) ? 'completed' : 'default');
        view.paint();
        showToast('Starter code restored.');
      });
    });

    // --- undo the last reset / solution replacement
    if (undoBtn) {
      undoBtn.addEventListener('click', function () {
        if (!undoSnapshot || currentWorkspace !== view) return;
        const prev = undoSnapshot;
        clearUndo();
        restoreBuffers(prev);
        view.previewScroll = 0;
        saveState();
        const resultEl = $('#check-result');
        if (resultEl) resultEl.innerHTML = '';
        renderActionButtons(view, isDone(lesson.id) ? 'completed' : 'default');
        view.paint();
        showToast('Previous code restored.');
        focusEl(editor);
      });
    }

    // --- action bar buttons
    const actionBar = $('#action-buttons');
    actionBar.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-action="check"]');
      if (btn) runCheck(view);
    });

    // --- initial paint
    refreshEditor();
    view.paint();
    renderActionButtons(view, isDone(lesson.id) ? 'completed' : 'default');
    renderHeader(parseRoute());
    if (storageFailed) setSaveState('Not saved', true);
    if (desk) desk.scrollTop = 0;
  }

  function insertAtCursor(textarea, text) {
    textarea.focus();
    let inserted = false;
    try {
      if (typeof document.execCommand === 'function') {
        inserted = document.execCommand('insertText', false, text);
      }
    } catch (e) { inserted = false; }
    if (!inserted) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      textarea.setRangeText(text, start, end, 'end');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  // ---------------------------------------------------------------------------
  // Playground — a free HTML/CSS/JS sandbox with live preview and console.
  // No checks or XP; buffers live in state.playground and back up with progress.
  // ---------------------------------------------------------------------------
  const PLAYGROUND_TABS = [
    { id: 'html', label: 'HTML', editorLabel: 'HTML code editor', short: 'HTML', placeholder: 'Write HTML here…' },
    { id: 'css', label: 'CSS', editorLabel: 'CSS code editor', short: 'CSS', placeholder: 'Write CSS here…' },
    { id: 'js', label: 'JS', editorLabel: 'JavaScript code editor', short: 'JS', placeholder: 'Write JavaScript here…' }
  ];

  function playgroundTabMeta(tabId) {
    return PLAYGROUND_TABS.find(function (t) { return t.id === tabId; }) || PLAYGROUND_TABS[0];
  }

  function playgroundViewHtml(activeTab) {
    const meta = playgroundTabMeta(activeTab);
    const tabsHtml = PLAYGROUND_TABS.map(function (t) {
      const selected = t.id === activeTab;
      return '<button type="button" class="tab" role="tab" id="tab-' + t.id + '" aria-selected="' + (selected ? 'true' : 'false') +
        '" aria-controls="editor-panel" tabindex="' + (selected ? '0' : '-1') + '">' + t.label + '</button>';
    }).join('');

    return '<div class="playground-shell">' +
      '<section class="lesson-info" aria-labelledby="playground-title">' +
      '<div class="lesson-info-inner">' +
      '<a class="back-link" href="#/">' + icon('arrow-left') + '<span>Path</span></a>' +
      '<p class="eyebrow">Free sandbox</p>' +
      '<h1 id="playground-title" tabindex="-1">Playground</h1>' +
      '<p class="lede">Write any HTML, CSS and JavaScript and watch it run live. No checks, no XP, nothing to get wrong — this scratchpad is saved in this browser.</p>' +
      '<ul class="playground-tips">' +
      '<li>' + icon('check') + '<span>Edit the <strong>HTML</strong>, <strong>CSS</strong> and <strong>JS</strong> tabs — they make one page.</span></li>' +
      '<li>' + icon('check') + '<span><code>console.log()</code> output and errors appear in the Console under the preview.</span></li>' +
      '<li>' + icon('check') + '<span><kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd> refreshes the preview right away (it also updates as you pause typing).</span></li>' +
      '<li>' + icon('check') + '<span>“Reset playground” restores the starter example — and you can undo it.</span></li>' +
      '</ul>' +
      '<p class="playground-note">Following the guided path instead? Open the <a href="#/">path</a> — every lesson links to the official docs it teaches from.</p>' +
      '</div>' +
      '</section>' +

      '<section class="lesson-workspace" aria-label="Playground workspace">' +
      '<div class="editor-pane">' +
      '<div class="pane-head">' +
      '<div class="editor-tabs" role="tablist" aria-label="Playground files">' +
      tabsHtml +
      '</div>' +
      '<div class="pane-actions">' +
      '<button type="button" class="btn btn-ghost btn-sm" id="undo-replace" hidden>' + icon('rotate') + ' <span id="undo-replace-label">Undo</span></button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="reset-code">' + icon('rotate') + ' Reset playground</button>' +
      '</div>' +
      '</div>' +
      '<div class="editor-panel" id="editor-panel" role="tabpanel" aria-labelledby="tab-' + activeTab + '">' +
      '<div class="editor-wrap">' +
      '<div class="editor-gutter" aria-hidden="true"><div class="editor-gutter-inner" id="editor-gutter"></div></div>' +
      '<div class="editor-code">' +
      '<label class="sr-only" for="code-editor" id="editor-label">' + escapeHtml(meta.editorLabel) + '</label>' +
      '<pre class="code-highlight" id="code-highlight" aria-hidden="true"><code id="code-highlight-code"></code></pre>' +
      '<textarea id="code-editor" class="code-editor" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-describedby="editor-tips" title="Press Esc then Tab to move focus out of the editor"></textarea>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="editor-foot">' +
      '<span class="editor-lang" id="editor-lang">' + meta.short + '</span>' +
      '<span class="save-state" id="save-state" role="status"></span>' +
      '<span class="editor-tips" id="editor-tips"><kbd>Tab</kbd> = 2 spaces · <kbd>Esc</kbd> then <kbd>Tab</kbd> leaves the editor · <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd> refreshes the preview</span>' +
      '<span class="editor-touch-tip">Edits save and update the preview automatically</span>' +
      '</div>' +
      '</div>' +

      '<div class="preview-pane">' +
      '<div class="pane-head">' +
      '<h2 class="pane-title">Live preview</h2>' +
      '<span class="live-indicator"><span class="live-dot" aria-hidden="true"></span>Live</span>' +
      '</div>' +
      '<div class="preview-frame-wrap">' +
      '<iframe id="preview" class="preview-frame" title="Live preview of your code" sandbox="allow-scripts"></iframe>' +
      '</div>' +
      '<div class="console-pane" aria-labelledby="console-title">' +
      '<div class="console-head"><h2 class="pane-title" id="console-title">Console</h2><span class="console-tip">console.log() output</span></div>' +
      '<div class="console-body" role="log" aria-live="polite" aria-relevant="additions"><ul class="console-output" id="console-output"></ul></div>' +
      '</div>' +
      '</div>' +
      '</section>' +
      '</div>';
  }

  function attachPlaygroundHandlers(activeTab) {
    const view = {
      playground: true,
      code: state.playground,
      activeTab: activeTab,
      editor: $('#code-editor'),
      preview: $('#preview'),
      highlight: $('#code-highlight'),
      highlightCode: $('#code-highlight-code'),
      gutter: $('#editor-gutter'),
      consoleOutput: $('#console-output'),
      scripted: true,
      tabs: PLAYGROUND_TABS.map(function (t) { return { id: t.id }; }),
      lineCount: 0,
      previewTimer: null,
      loadResolvers: [],
      undoSnapshot: null,
      seq: viewSeq
    };
    currentWorkspace = view;

    const editor = view.editor;
    const previewFrame = view.preview;
    const undoBtn = $('#undo-replace');
    const undoLabel = $('#undo-replace-label');

    function syncEditorScroll() {
      if (!view.highlight) return;
      view.highlight.scrollTop = editor.scrollTop;
      view.highlight.scrollLeft = editor.scrollLeft;
      if (view.gutter) view.gutter.style.transform = 'translateY(' + (-editor.scrollTop) + 'px)';
    }

    function refreshEditor() {
      const text = editor.value;
      if (view.highlightCode) {
        view.highlightCode.innerHTML = view.activeTab === 'css' ? highlightCss(text) :
          (view.activeTab === 'js' ? highlightJs(text) : highlightHtml(text));
      }
      const lines = text.split('\n').length;
      if (view.gutter && lines !== view.lineCount) {
        view.lineCount = lines;
        let nums = '';
        for (let k = 1; k <= lines; k++) nums += '<span>' + k + '</span>';
        view.gutter.innerHTML = nums;
      }
      editor.placeholder = playgroundTabMeta(view.activeTab).placeholder;
      syncEditorScroll();
    }

    function clearConsole() {
      view.consoleOutput.innerHTML = '<li class="console-empty">console.log() output appears here.</li>';
    }

    view.paint = function () {
      return new Promise(function (resolve) {
        const timer = setTimeout(function () { resolve(false); }, 1500);
        view.loadResolvers.push(function () {
          clearTimeout(timer);
          resolve(true);
        });
        clearConsole();
        previewFrame.srcdoc = buildSrcDoc(view.code.html || '', view.code.css || '', view.code.js || '');
      });
    };

    previewFrame.addEventListener('load', function () {
      const resolvers = view.loadResolvers.splice(0);
      resolvers.forEach(function (fn) { fn(true); });
    });

    view.schedulePreview = function () {
      clearTimeout(view.previewTimer);
      view.previewTimer = setTimeout(function () {
        view.previewTimer = null;
        if (currentWorkspace === view) view.paint();
      }, 180);
    };

    function captureCode() {
      return { html: view.code.html || '', css: view.code.css || '', js: view.code.js || '' };
    }

    function rememberUndo(snapshot) {
      view.undoSnapshot = snapshot;
      if (undoBtn && undoLabel) {
        undoLabel.textContent = 'Undo reset';
        undoBtn.hidden = false;
      }
    }

    function clearUndo() {
      view.undoSnapshot = null;
      if (undoBtn) undoBtn.hidden = true;
    }

    function restoreBuffers(next) {
      view.code.html = next.html || '';
      view.code.css = next.css || '';
      view.code.js = next.js || '';
      editor.value = view.code[view.activeTab] || '';
      editor.scrollTop = 0;
      editor.scrollLeft = 0;
      refreshEditor();
      view.code[view.activeTab] = editor.value;
    }

    editor.value = view.code[activeTab] || '';
    refreshEditor();

    editor.addEventListener('input', function () {
      view.code[view.activeTab] = editor.value;
      refreshEditor();
      clearUndo();
      setSaveState('Saving…');
      persistSoon();
      view.schedulePreview();
    });
    editor.addEventListener('scroll', syncEditorScroll, { passive: true });
    editor.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        editor.dataset.tabRelease = '1';
        return;
      }
      if (e.key === 'Tab' && !e.shiftKey && editor.dataset.tabRelease !== '1') {
        e.preventDefault();
        insertAtCursor(editor, '  ');
        return;
      }
      if (e.key !== 'Tab') editor.dataset.tabRelease = '';
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        view.paint();
      }
    });
    editor.addEventListener('blur', function () { editor.dataset.tabRelease = ''; });

    function switchTab(tab, focusEditor, focusTab) {
      const known = view.tabs.some(function (t) { return t.id === tab; });
      if (!known) return;
      if (tab === view.activeTab) {
        if (focusEditor) editor.focus();
        return;
      }
      view.code[view.activeTab] = editor.value;
      view.activeTab = tab;
      editor.value = view.code[tab] || '';
      editor.scrollTop = 0;
      editor.scrollLeft = 0;
      refreshEditor();
      view.tabs.forEach(function (t) {
        const btn = document.getElementById('tab-' + t.id);
        if (!btn) return;
        const selected = t.id === tab;
        btn.setAttribute('aria-selected', selected ? 'true' : 'false');
        btn.tabIndex = selected ? 0 : -1;
      });
      $('#editor-panel').setAttribute('aria-labelledby', 'tab-' + tab);
      const meta = playgroundTabMeta(tab);
      $('#editor-label').textContent = meta.editorLabel;
      $('#editor-lang').textContent = meta.short;
      if (focusEditor) editor.focus();
      else if (focusTab) focusEl(document.getElementById('tab-' + tab));
    }

    const tablist = $('.editor-tabs');
    tablist.addEventListener('click', function (e) {
      const btn = e.target.closest('[role="tab"]');
      if (!btn) return;
      switchTab(btn.id.replace(/^tab-/, ''), e.detail > 0, e.detail === 0);
    });
    tablist.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      const ids = view.tabs.map(function (t) { return t.id; });
      let idx = ids.indexOf(view.activeTab);
      if (e.key === 'ArrowRight') idx = (idx + 1) % ids.length;
      else if (e.key === 'ArrowLeft') idx = (idx - 1 + ids.length) % ids.length;
      else if (e.key === 'Home') idx = 0;
      else idx = ids.length - 1;
      switchTab(ids[idx], false, true);
    });

    $('#reset-code').addEventListener('click', function () {
      confirmDialog({
        title: 'Reset playground?',
        message: 'This replaces your playground HTML, CSS and JavaScript with the starter example. You can undo it right after.',
        confirmLabel: 'Reset playground'
      }).then(function (ok) {
        if (!ok || currentWorkspace !== view) return;
        const snapshot = captureCode();
        restoreBuffers(defaultPlayground());
        rememberUndo(snapshot);
        saveState();
        view.paint();
        showToast('Playground reset to the starter example.');
        focusEl(editor);
      });
    });

    if (undoBtn) {
      undoBtn.addEventListener('click', function () {
        if (!view.undoSnapshot || currentWorkspace !== view) return;
        const prev = view.undoSnapshot;
        clearUndo();
        restoreBuffers(prev);
        saveState();
        view.paint();
        showToast('Previous playground code restored.');
        focusEl(editor);
      });
    }

    view.paint();
    renderHeader(parseRoute());
    if (storageFailed) setSaveState('Not saved', true);
  }

  // ---------------------------------------------------------------------------
  // Validation
  // ---------------------------------------------------------------------------
  function splitSelectorList(text) {
    return String(text || '').split(',').map(function (s) {
      return s.trim().replace(/\s+/g, ' ');
    }).filter(Boolean);
  }

  /* Finds pseudo-class / pseudo-element segments outside quotes and attribute brackets. */
  function pseudoSegments(selector) {
    const s = String(selector);
    const out = [];
    let quote = null;
    let bracket = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (quote) {
        if (ch === '\\') { i += 1; continue; }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; continue; }
      if (ch === '[') { bracket += 1; continue; }
      if (ch === ']') { bracket = Math.max(0, bracket - 1); continue; }
      if (ch === ':' && bracket === 0) {
        let j = i + 1;
        if (s[j] === ':') j += 1;
        const start = j;
        while (j < s.length && /[A-Za-z-]/.test(s[j])) j += 1;
        if (j === start) continue;
        if (s[j] === '(') {
          let depth = 0;
          while (j < s.length) {
            if (s[j] === '(') depth += 1;
            else if (s[j] === ')') { depth -= 1; if (depth === 0) { j += 1; break; } }
            j += 1;
          }
        }
        out.push({ start: i, end: j, text: s.slice(i, j).toLowerCase() });
        i = j - 1;
      }
    }
    return out;
  }
  function pseudoKey(selector) {
    return pseudoSegments(selector).map(function (p) { return p.text; }).join('');
  }
  function stripPseudo(selector) {
    const s = String(selector);
    const segs = pseudoSegments(s);
    if (!segs.length) return s.replace(/\s+/g, ' ').trim() || '*';
    let out = '';
    let last = 0;
    segs.forEach(function (p) { out += s.slice(last, p.start) + ' '; last = p.end; });
    out += s.slice(last);
    return out.replace(/\s+/g, ' ').trim() || '*';
  }

  function collectCssRules(doc) {
    const out = [];
    function walk(rules) {
      Array.from(rules || []).forEach(function (rule) {
        if (rule.selectorText !== undefined && rule.style) {
          out.push(rule);
        } else if (rule.cssRules) {
          walk(rule.cssRules);
        }
      });
    }
    Array.from(doc.styleSheets || []).forEach(function (sheet) {
      try { walk(sheet.cssRules); } catch (err) { /* ignore unreadable sheets */ }
    });
    return out;
  }

  /* A cssRule check passes when SOME rule with the declaration applies to the
     same element/state the target selector describes — so equivalent selectors
     like `body .product-grid` or `p.highlight` are accepted, not just the exact text. */
  function cssRuleMatchesTarget(rule, check, doc) {
    if (!rule.style || rule.style.getPropertyValue(check.property) === '') return false;
    const targetText = check.selector.trim();
    const targetNorm = targetText.replace(/\s+/g, ' ').toLowerCase();
    const sels = splitSelectorList(rule.selectorText);
    if (sels.some(function (s) { return s.toLowerCase() === targetNorm; })) return true;

    const targetPseudo = pseudoKey(targetText);
    let targets = [];
    try { targets = Array.from(doc.querySelectorAll(stripPseudo(targetText))); } catch (err) { targets = []; }
    if (!targets.length) return false;
    return sels.some(function (sel) {
      const selPseudo = pseudoKey(sel);
      if (targetPseudo) {
        if (selPseudo !== targetPseudo) return false;
      } else if (selPseudo) {
        return false;
      }
      let base;
      try { base = stripPseudo(sel); } catch (err) { return false; }
      if (!base) return false;
      return targets.some(function (el) {
        try { return el.matches(base); } catch (err) { return false; }
      });
    });
  }

  function runChecks(lesson, doc) {
    const cssRules = collectCssRules(doc);
    const win = doc.defaultView || window;
    return (lesson.checks || []).map(function (check) {
      let pass = false;
      try {
        if (check.type === 'exists') {
          pass = !!doc.querySelector(check.selector);
        } else if (check.type === 'count') {
          pass = doc.querySelectorAll(check.selector).length >= check.min;
        } else if (check.type === 'text') {
          pass = Array.from(doc.querySelectorAll(check.selector)).some(function (el) {
            return el.textContent.trim().length > 0;
          });
        } else if (check.type === 'attr') {
          pass = Array.from(doc.querySelectorAll(check.selector)).some(function (el) {
            return (el.getAttribute(check.attr) || '').trim().length > 0;
          });
        } else if (check.type === 'allAttr') {
          const els = Array.from(doc.querySelectorAll(check.selector));
          pass = els.length >= (check.min || 1) && els.every(function (el) {
            return (el.getAttribute(check.attr) || '').trim().length > 0;
          });
        } else if (check.type === 'cssRule') {
          pass = cssRules.some(function (rule) {
            return cssRuleMatchesTarget(rule, check, doc);
          });
        } else if (check.type === 'imagesLoaded') {
          const imgs = Array.from(doc.querySelectorAll(check.selector));
          pass = imgs.length >= (check.min || 1) && imgs.every(function (img) {
            return !!(img.getAttribute('src') || '').trim() && img.complete && img.naturalWidth > 0;
          });
        } else if (check.type === 'cssComputed') {
          const el = doc.querySelector(check.selector);
          if (el) {
            const val = win.getComputedStyle(el).getPropertyValue(check.property);
            if (check.equals !== undefined) pass = val === check.equals;
            else if (check.notEquals !== undefined) pass = val !== check.notEquals;
          }
        } else if (check.type === 'order') {
          const a = doc.querySelector(check.before);
          const b = doc.querySelector(check.after);
          const mask = (win.Node && win.Node.DOCUMENT_POSITION_FOLLOWING) || 4;
          pass = !!(a && b && (a.compareDocumentPosition(b) & mask));
        }
      } catch (err) {
        pass = false;
      }
      return { pass: pass, desc: check.desc };
    });
  }

  function failHtml(results, failures) {
    const passed = results.length - failures.length;
    const list = failures.map(function (f) {
      return '<li>' + icon('x') + '<span>' + escapeHtml(f.desc) + '</span></li>';
    }).join('');
    return '<div class="result-card is-fail">' +
      '<div class="result-head">' + icon('alert') + '<h3>Almost there — ' + failures.length + ' ' +
      (failures.length === 1 ? 'thing' : 'things') + ' to fix</h3></div>' +
      '<p class="result-sub">' + passed + ' of ' + results.length + ' checks passed. Update your code and check again.</p>' +
      '<ul class="fail-list">' + list + '</ul>' +
      '</div>';
  }

  function passHtml(view, info) {
    const lesson = view.lesson;
    const isProject = !!(view.unit && view.unit.project);
    const finale = isProject && lesson.id === 'project-footer' && !info.wasCompleted;
    const heading = info.wasCompleted
      ? 'Still passing — nice.'
      : (finale ? 'Storefront launched!' : (isProject ? 'Step complete!' : 'Win unlocked!'));
    let html = '<div class="result-card is-pass">' +
      '<div class="result-head">' + icon('check') + '<h3>' + heading +
      (info.wasCompleted ? '' : ' <span class="xp-chip">+' + lesson.xp + ' XP</span>') + '</h3></div>' +
      '<p class="result-text">' + (info.wasCompleted
        ? 'Your code passes every check for this ' + (isProject ? 'step' : 'lesson') + '.'
        : md(lesson.win)) + '</p>';
    if (finale) {
      html += '<p class="finale-note">You built a complete storefront from HTML and CSS you wrote yourself. Next on the roadmap: Python.</p>';
    }
    if (info.levelUp) {
      html += '<p class="levelup">' + icon('star') + '<span>Level up! You\'re now <strong>Level ' + info.levelUp + ' — ' +
        escapeHtml(rankTitle(info.levelUp)) + '</strong>.</span></p>';
    }
    if (info.newBadges && info.newBadges.length) {
      html += '<p class="badge-earned">' + icon('flag') + '<span>Badge earned: <strong>' +
        info.newBadges.map(function (b) { return escapeHtml(b.title); }).join(', ') + '</strong></span></p>';
    }
    html += '</div>';
    return html;
  }

  function beginCheck(view) {
    view.checking = true;
    clearTimeout(view.previewTimer);
    view.previewTimer = null;
    // Capture latest editor text before validating.
    view.code[view.activeTab] = view.editor.value;
    const buttonsEl = $('#action-buttons');
    const actionBarEl = $('#action-bar');
    const keepFocus = !!(actionBarEl && actionBarEl.contains(document.activeElement));
    const checkBtn = buttonsEl ? buttonsEl.querySelector('[data-action="check"]') : null;
    if (checkBtn) { checkBtn.disabled = true; checkBtn.textContent = 'Checking…'; }
    return { keepFocus: keepFocus };
  }

  function failCheck(view) {
    view.checking = false;
    renderActionButtons(view, isDone(view.lesson.id) ? 'completed' : 'default');
    showToast('The preview did not finish loading — try again.');
  }

  function applyCheckResults(view, results, keepFocus) {
    const resultEl = $('#check-result');
    const buttonsEl = $('#action-buttons');
    const failures = results.filter(function (r) { return !r.pass; });

    if (failures.length) {
      if (resultEl) resultEl.innerHTML = failHtml(results, failures);
      renderActionButtons(view, 'fail');
      if (keepFocus && buttonsEl) focusEl(buttonsEl.querySelector('[data-action="check"]'));
      return;
    }

    const wasCompleted = isDone(view.lesson.id);
    let levelUp = null;
    let newBadges = [];
    if (!wasCompleted) {
      const beforeXp = totalXp();
      const beforeLevel = levelFor(beforeXp);
      const beforeBadges = badgesEarned();
      state.completed[view.lesson.id] = { xp: view.lesson.xp || 0, at: new Date().toISOString() };
      bumpStreak();
      saveState();
      const afterLevel = levelFor(totalXp());
      if (afterLevel > beforeLevel) levelUp = afterLevel;
      const afterBadges = badgesEarned();
      newBadges = DATA.badges.filter(function (b) { return afterBadges.has(b.id) && !beforeBadges.has(b.id); });
      renderHeader(parseRoute());
      // reflect completion in the info pane (completion note)
      const info = $('.lesson-info-inner');
      if (info && !info.querySelector('.done-note')) {
        const note = document.createElement('p');
        note.className = 'done-note';
        note.innerHTML = icon('check') + ' Completed — nice work.';
        const h1 = info.querySelector('#lesson-title');
        if (h1 && h1.parentNode) h1.insertAdjacentElement('afterend', note);
      }
    }

    if (resultEl) resultEl.innerHTML = passHtml(view, { wasCompleted: wasCompleted, levelUp: levelUp, newBadges: newBadges });
    renderActionButtons(view, 'pass');
    if (keepFocus && buttonsEl) focusEl(buttonsEl.querySelector('.btn-primary'));
    if (resultEl) {
      try { resultEl.scrollIntoView({ block: 'nearest' }); } catch (e) { /* noop */ }
    }
  }

  function runCheck(view) {
    if (!view || view.checking || currentWorkspace !== view || view.seq !== viewSeq) return;
    if (view.scripted) { runScriptedCheck(view); return; }
    const started = beginCheck(view);
    view.paint().then(function (doc) {
      if (currentWorkspace !== view || view.seq !== viewSeq) return;
      if (!doc) { failCheck(view); return; }
      view.checking = false;
      applyCheckResults(view, runChecks(view.lesson, doc), started.keepFocus);
    });
  }

  let scriptedCheckSeq = 0;

  /* JavaScript lessons: the preview frame is sandboxed with allow-scripts only
     (opaque origin). The trusted harness inside the frame evaluates DOM/output
     checks and replies over postMessage; source checks run here. */
  function runScriptedCheck(view) {
    const started = beginCheck(view);
    const checks = view.lesson.checks || [];
    const frameChecks = checks.filter(function (c) { return c.type !== 'source'; });
    const jsSource = view.code.js || '';
    view.paint().then(function (loaded) {
      if (currentWorkspace !== view || view.seq !== viewSeq) return;
      if (!loaded) { failCheck(view); return; }
      const frameWin = view.preview.contentWindow;
      const checkId = 'chk-' + (++scriptedCheckSeq);
      let settled = false;
      let timer = null;

      function finish(frameResults) {
        if (settled) return;
        settled = true;
        window.removeEventListener('message', onMessage);
        clearTimeout(timer);
        if (currentWorkspace !== view || view.seq !== viewSeq) return;
        view.checking = false;
        let frameIdx = 0;
        const results = checks.map(function (c) {
          if (c.type === 'source') {
            const needles = Array.isArray(c.contains) ? c.contains : [c.contains];
            const pass = needles.every(function (needle) { return jsSource.indexOf(needle) !== -1; });
            return { pass: pass, desc: c.desc };
          }
          const result = frameResults[frameIdx++];
          return { pass: !!(result && result.pass), desc: c.desc };
        });
        applyCheckResults(view, results, started.keepFocus);
      }

      function onMessage(event) {
        if (event.source !== frameWin) return;
        const data = event.data;
        if (!data || data.__secResult !== true || data.id !== checkId) return;
        finish(Array.isArray(data.results) ? data.results : []);
      }

      function abort() {
        clearTimeout(timer);
        settled = true;
        window.removeEventListener('message', onMessage);
        if (currentWorkspace === view && view.seq === viewSeq) failCheck(view);
      }

      window.addEventListener('message', onMessage);
      timer = setTimeout(abort, 2500);
      if (!frameWin) { abort(); return; }
      try {
        frameWin.postMessage({ __secCheck: true, id: checkId, checks: frameChecks, clicks: view.lesson.clicks || [] }, '*');
      } catch (err) {
        abort();
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Reset all progress
  // ---------------------------------------------------------------------------
  function resetAll() {
    confirmDialog({
      title: 'Reset all progress?',
      message: 'This erases every completed win, badge, streak, placement result, and all saved code in this browser. It can\'t be undone.',
      confirmLabel: 'Erase everything'
    }).then(function (ok) {
      if (!ok) return;
      state = defaultState();
      clearPlacementDraft();
      saveState();
      placementUi = { active: false, index: 0, answers: [] };
      showToast('All progress cleared.');
      if (window.location.hash && window.location.hash !== '#/') {
        window.location.hash = '#/';
      } else {
        render();
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Backup: export / restore progress (JSON file)
  // ---------------------------------------------------------------------------
  function exportProgress() {
    let ok = false;
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'smootheasycoder-progress.json';
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      ok = true;
    } catch (err) { ok = false; }
    showToast(ok ? 'Backup downloaded — keep it somewhere safe.' : 'This browser could not create the backup file.');
  }

  function importProgressFile(file) {
    const reader = new FileReader();
    reader.onload = function () {
      let parsed = null;
      try { parsed = JSON.parse(String(reader.result)); } catch (err) { parsed = null; }
      const next = normalizeState(parsed);
      if (!next) {
        showToast('That file isn\'t a smootheasycoder backup.');
        return;
      }
      const hasProgress = Object.keys(state.completed).length > 0 || Object.keys(state.code).length > 0 || !!state.placement;
      function applyImport() {
        state = next;
        clearPlacementDraft();
        saveState();
        placementUi = { active: false, index: 0, answers: [] };
        render();
        showToast('Progress restored from backup.');
      }
      if (!hasProgress) { applyImport(); return; }
      confirmDialog({
        title: 'Restore progress from a backup?',
        message: 'This replaces the wins, badges, streak and code saved in this browser with the backup file.',
        confirmLabel: 'Restore backup',
        danger: false
      }).then(function (ok) { if (ok) applyImport(); });
    };
    reader.onerror = function () { showToast('Could not read that file.'); };
    reader.readAsText(file);
  }

  // ---------------------------------------------------------------------------
  // Main render
  // ---------------------------------------------------------------------------
  // Returning from a lesson lands on the path at the learner's next win
  // instead of the top of the long home page.
  function resumeToPath() {
    const targetId = continueTarget() || state.lastLessonId;
    const row = targetId ? mainEl.querySelector('a.lesson-row[href="#/lesson/' + targetId + '"]') : null;
    if (row) {
      try { row.scrollIntoView({ block: 'center' }); } catch (e) { row.scrollIntoView(); }
      focusEl(row);
      return true;
    }
    return false;
  }

  function render(opts) {
    opts = opts || {};
    const route = parseRoute();
    if (route.view === 'unknown') {
      // Unknown or malformed hash (for example bad percent-encoding) — go home.
      window.location.replace('#/');
      return;
    }
    const prevView = lastView;
    lastView = route.view;
    if (currentWorkspace) {
      clearTimeout(currentWorkspace.previewTimer);
      currentWorkspace = null;
    }
    viewSeq += 1;
    document.body.classList.toggle('is-lesson', route.view === 'lesson' || route.view === 'playground');

    if (route.view === 'home') {
      renderHeader(route);
      document.title = 'smootheasycoder — Learn to code, one small win at a time';
      mainEl.innerHTML = homeView();
      if (!opts.initial) {
        if (prevView === 'lesson' && resumeToPath()) return;
        window.scrollTo(0, 0);
        focusMainHeading();
      }
      return;
    }

    if (route.view === 'placement') {
      renderHeader(route);
      document.title = 'Placement test · smootheasycoder';
      renderPlacementRoute();
      return;
    }

    if (route.view === 'playground') {
      renderHeader(route);
      document.title = 'Playground · smootheasycoder';
      mainEl.innerHTML = playgroundViewHtml('html');
      attachPlaygroundHandlers('html');
      if (!opts.initial) window.scrollTo(0, 0);
      focusEl($('#playground-title'));
      return;
    }

    if (route.view === 'lesson') {
      if (!LESSON_INDEX.has(route.id)) {
        window.location.replace('#/');
        return;
      }
      const lesson = lessonById(route.id);
      const unit = UNIT_BY_LESSON.get(lesson.id);
      if (unit.project) {
        const idx = unit.lessons.findIndex(function (l) { return l.id === lesson.id; });
        const active = projectActiveStep();
        if (active !== null && idx > active) {
          showToast('Finish step ' + (active + 1) + ' to unlock this one.');
          window.location.replace('#/lesson/' + unit.lessons[active].id);
          return;
        }
      }
      renderHeader(route);
      state.lastLessonId = lesson.id;
      if (!state.startAt) state.startAt = lesson.id;
      saveState();
      const code = codeForLesson(lesson);
      const savedCtx = state.context[lesson.id] || null;
      const lessonTabIds = lessonTabs(lesson).map(function (t) { return t.id; });
      const activeTab = savedCtx && lessonTabIds.indexOf(savedCtx.tab) !== -1
        ? savedCtx.tab
        : (lesson.defaultTab === 'css' ? 'css' : ((lesson.defaultTab === 'js' && lesson.js) ? 'js' : 'html'));
      document.title = lesson.title + ' · smootheasycoder';
      mainEl.innerHTML = lessonViewHtml(lesson, unit, activeTab);
      attachLessonHandlers(lesson, unit, code, activeTab);
      if (!opts.initial) window.scrollTo(0, 0);
      focusEl($('#lesson-title'));
      return;
    }

    window.location.replace('#/');
  }

  // ---------------------------------------------------------------------------
  // Global handlers + boot
  // ---------------------------------------------------------------------------
  function flushAndSave() {
    if (currentWorkspace && currentWorkspace.editor) {
      currentWorkspace.code[currentWorkspace.activeTab] = currentWorkspace.editor.value;
    }
    saveState();
  }

  function onMainClick(e) {
    const startEl = e.target.closest ? e.target.closest('[data-start]') : null;
    if (startEl) {
      const id = startEl.getAttribute('data-start');
      if (LESSON_INDEX.has(id)) {
        state.startAt = id;
        state.choseStart = true;
        saveState();
      }
      return;
    }
    const actionEl = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!actionEl) return;
    const action = actionEl.getAttribute('data-action');
    if (action === 'reset-all') { resetAll(); return; }
    if (action === 'export-progress') { exportProgress(); return; }
    if (action === 'import-progress') {
      const input = $('#import-file');
      if (input) { input.value = ''; input.click(); }
    }
  }

  function onMainChange(e) {
    if (e.target && e.target.id === 'import-file' && e.target.files && e.target.files[0]) {
      importProgressFile(e.target.files[0]);
    }
  }

  function init() {
    mainEl.addEventListener('click', onMainClick);
    mainEl.addEventListener('change', onMainChange);
    window.addEventListener('hashchange', function () { render(); });
    window.addEventListener('message', function (event) {
      const view = currentWorkspace;
      if (!view || !view.scripted) return;
      if (event.source !== view.preview.contentWindow) return;
      const data = event.data;
      if (!data || data.__secConsole !== true) return;
      const level = data.level === 'error' || data.level === 'warn' ? data.level : 'log';
      appendConsoleLine(view, level, String(data.text == null ? '' : data.text));
    });
    window.addEventListener('beforeunload', flushAndSave);
    window.addEventListener('pagehide', flushAndSave);
    initTheme();
    if (!probeStorage()) noteStorageFailure();
    render({ initial: true });
  }

  init();
})();
