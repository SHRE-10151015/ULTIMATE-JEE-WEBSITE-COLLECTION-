(() => {
  'use strict';

  /* =========================================================
   * NEHA PYQ STUDIO v2 — Fast, Offline-First, Accurate CBT
   * ========================================================= */

  const K_STATE = 'neha_pyq_studio_v2_state';
  const K_SESSION = 'neha_pyq_studio_v2_session';
  const K_PREFS = 'neha_pyq_studio_v2_prefs';
  const K_OLD_PROGRESS = 'neha_pyq_cbt_progress_v1';
  const K_OLD_PREFS = 'neha_pyq_cbt_prefs_v1';

  const IDB_NAME = 'neha_pyq_studio_db_v2';
  const IDB_STORE_MEDIA = 'media'; // key: "photo:<qid>" -> array of dataURLs; "pad:<qid>" -> dataURL

  const UNITS = {
    ALGEBRA: {
      label: 'Algebra',
      chapters: [
        'Sequence & Series', 'Matrices & Determinants', 'Complex Numbers',
        'Quadratic Equations', 'Binomial Theorem', 'Permutations & Combinations',
        'Probability', 'Sets, Relations & Functions', 'Trigonometry', 'Statistics'
      ]
    },
    CALCULUS: {
      label: 'Calculus',
      chapters: [
        'Limits, Continuity & Differentiability', 'Application of Derivatives',
        'Integration', 'Differential Equations', 'Area Under Curve'
      ]
    },
    VEC_COORD: {
      label: 'Vectors, 3D & Coordinate',
      chapters: ['Vectors', '3D Geometry', 'Straight Lines', 'Circles', 'Conic Sections']
    }
  };

  const HIGH_WEIGHTAGE = [
    'Vectors', '3D Geometry', 'Sequence & Series', 'Matrices & Determinants',
    'Limits, Continuity & Differentiability', 'Integration', 'Differential Equations',
    'Conic Sections', 'Binomial Theorem', 'Probability'
  ];

  // Beginner-friendly ramp: most formula-driven, highest-ROI chapters first
  const BEGINNER_ORDER = [
    'Statistics', 'Matrices & Determinants', 'Vectors', '3D Geometry',
    'Quadratic Equations', 'Sequence & Series', 'Binomial Theorem',
    'Straight Lines', 'Area Under Curve', 'Differential Equations',
    'Circles', 'Sets, Relations & Functions', 'Trigonometry',
    'Application of Derivatives', 'Limits, Continuity & Differentiability',
    'Conic Sections', 'Complex Numbers', 'Probability',
    'Permutations & Combinations', 'Integration'
  ];
  const BEGINNER_RANK = new Map(BEGINNER_ORDER.map((c, i) => [c, i]));
  const FORMULAS = window.PYQ_FORMULAS || {};

  const THEMES = [
    { id: 'obsidian', name: 'Obsidian Violet', colors: ['#08070d', '#171428', '#8b5cf6', '#34d399'] },
    { id: 'midnight', name: 'Midnight Cyan', colors: ['#080d17', '#132036', '#06b6d4', '#38bdf8'] },
    { id: 'emerald', name: 'Emerald Matrix', colors: ['#07110e', '#10241d', '#10b981', '#6ee7b7'] },
    { id: 'oled', name: 'Pure OLED', colors: ['#000000', '#121216', '#3b82f6', '#a1a1aa'] },
    { id: 'paper', name: 'Warm Editorial', colors: ['#f6f2ea', '#ffffff', '#c96a10', '#15803d'] },
    { id: 'studio', name: 'Studio Light', colors: ['#f1f3f7', '#ffffff', '#2563eb', '#111318'] }
  ];

  const SRS_DAYS = [1, 3, 7, 14, 30];
  const CARD_MODES = ['dark', 'paper', 'light'];
  const PAGE_SIZE = 24;
  const DAY_MS = 86400000;

  /* === DOM Helpers === */
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const todayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const fmtTime = (sec) => {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`;
  };
  const fmtShortDate = (ts) => {
    if (!ts) return '—';
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };
  const daysFromNowLabel = (dueTs) => {
    const diff = Math.ceil((dueTs - Date.now()) / DAY_MS);
    if (diff <= 0) return 'Due now';
    if (diff === 1) return 'Due tomorrow';
    return `Due in ${diff}d`;
  };

  /* === IndexedDB Wrapper (for solution photos & scratchpad) === */
  let idbPromise = null;
  function getDb() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE_MEDIA)) {
            db.createObjectStore(IDB_STORE_MEDIA);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return idbPromise;
  }
  async function idbGet(key) {
    const db = await getDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE_MEDIA, 'readonly');
        const req = tx.objectStore(IDB_STORE_MEDIA).get(key);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
  }
  async function idbPut(key, val) {
    const db = await getDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE_MEDIA, 'readwrite');
        tx.objectStore(IDB_STORE_MEDIA).put(val, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch { resolve(); }
    });
  }
  async function idbDel(key) {
    const db = await getDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE_MEDIA, 'readwrite');
        tx.objectStore(IDB_STORE_MEDIA).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch { resolve(); }
    });
  }
  async function idbAll() {
    const db = await getDb();
    if (!db) return {};
    return new Promise((resolve) => {
      const out = {};
      try {
        const tx = db.transaction(IDB_STORE_MEDIA, 'readonly');
        const req = tx.objectStore(IDB_STORE_MEDIA).openCursor();
        req.onsuccess = () => {
          const cur = req.result;
          if (cur) { out[cur.key] = cur.value; cur.continue(); }
          else resolve(out);
        };
        req.onerror = () => resolve(out);
      } catch { resolve(out); }
    });
  }
  async function idbClear() {
    const db = await getDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE_MEDIA, 'readwrite');
        tx.objectStore(IDB_STORE_MEDIA).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch { resolve(); }
    });
  }

  /* === Web Audio SFX + Ambient Synthesizer (100% Offline) === */
  let audioCtx = null;
  let ambNodes = null;
  let ambMode = 'off';
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function playTone(freq, dur = 0.08, type = 'sine', gainVal = 0.05) {
    if (!prefs.sfx) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      g.gain.setValueAtTime(gainVal, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
    } catch {}
  }
  function sfxClick() { playTone(520, 0.04, 'triangle', 0.025); }
  function sfxCorrect() { playTone(587, 0.09, 'sine', 0.05); setTimeout(() => playTone(880, 0.16, 'sine', 0.055), 85); }
  function sfxWrong() { playTone(220, 0.16, 'sawtooth', 0.032); }
  function sfxBell() { playTone(660, 0.35, 'sine', 0.07); setTimeout(() => playTone(990, 0.45, 'sine', 0.05), 140); }

  function stopAmbient() {
    if (ambNodes) {
      ambNodes.forEach(n => { try { n.stop ? n.stop() : null; n.disconnect(); } catch {} });
      ambNodes = null;
    }
  }
  function setAmbient(mode) {
    ambMode = mode;
    stopAmbient();
    document.querySelectorAll('#ambPills [data-amb]').forEach(b => b.classList.toggle('active', b.dataset.amb === mode));
    if (mode === 'off') return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const master = ctx.createGain();
    master.gain.value = (Number($('ambVol').value || 30) / 100) * 0.22;
    master.connect(ctx.destination);
    const created = [master];

    if (mode === '40hz') {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine'; o2.type = 'sine';
      o1.frequency.value = 180; o2.frequency.value = 220;
      const g = ctx.createGain(); g.gain.value = 0.28;
      o1.connect(g); o2.connect(g); g.connect(master);
      o1.start(); o2.start();
      created.push(o1, o2, g);
    } else {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const out = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (mode === 'brown') { last = (last + 0.02 * w) / 1.02; out[i] = last * 3.2; }
        else out[i] = w;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const flt = ctx.createBiquadFilter();
      if (mode === 'rain') { flt.type = 'bandpass'; flt.frequency.value = 1100; flt.Q.value = 0.55; }
      else if (mode === 'brown') { flt.type = 'lowpass'; flt.frequency.value = 420; }
      else { flt.type = 'lowpass'; flt.frequency.value = 4200; }
      src.connect(flt); flt.connect(master);
      src.start();
      created.push(src, flt);
    }
    ambNodes = created;
  }

  /* === Toast === */
  function toast(msg, ms = 2400) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    $('toastStack').appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .2s'; setTimeout(() => el.remove(), 220); }, ms);
  }

  /* === State Loading & Migration === */
  function loadJson(key, fallback) {
    try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fallback; } catch { return fallback; }
  }
  function defaultState() {
    return {
      attempts: {},    // qid -> { answer, correct, timeSpent, chapter, session, updatedAt, conf, reason, srsStage, nextDue, count }
      bookmarks: {},   // qid -> true
      revisit: {},     // qid -> true
      learnedDue: {},  // qid -> timestamp for blind re-solve from Learn Mode (does not distort accuracy!)
      notes: {},       // qid -> string
      photoMeta: {},   // qid -> number of attached photos (cached count for instant rendering)
      dailyLog: {},    // 'YYYY-MM-DD' -> solved count
      focusLog: {},    // 'YYYY-MM-DD' -> minutes
      mockHistory: []  // [{ id, ts, mode, total, score, maxScore, acc, elapsed, qIds, states }]
    };
  }
  function defaultPrefs() {
    return {
      theme: 'obsidian',
      cardMode: 'dark',
      zoom: 100,
      sfx: true,
      autoNext: false,
      dailyGoal: 25,
      examDate: '2027-01-01'
    };
  }

  let state = loadJson(K_STATE, null);
  let prefs = { ...defaultPrefs(), ...loadJson(K_PREFS, {}) };
  if (!state) {
    state = defaultState();
    // Auto-migrate v1 progress safely!
    const oldP = loadJson(K_OLD_PROGRESS, null);
    if (oldP && typeof oldP === 'object') {
      state.attempts = oldP.attempts || {};
      state.bookmarks = oldP.bookmarks || {};
      localStorage.setItem(K_STATE, JSON.stringify(state));
      setTimeout(() => toast('Migrated your previous v1 progress seamlessly ✓', 3200), 500);
    }
    const oldPr = loadJson(K_OLD_PREFS, null);
    if (oldPr && typeof oldPr === 'object' && oldPr.darkInvert === false) {
      prefs.cardMode = 'light';
    }
  } else {
    state = { ...defaultState(), ...state };
  }

  function saveState() {
    try { localStorage.setItem(K_STATE, JSON.stringify(state)); }
    catch (e) { toast('Storage almost full — export a backup soon!'); }
  }
  function savePrefs() {
    try { localStorage.setItem(K_PREFS, JSON.stringify(prefs)); } catch {}
  }

  /* === Question Index (O(1) Maps + Pre-normalized Search Corpus) === */
  const raw = window.PYQ_DATA;
  const QUESTIONS = (raw && raw.questions ? raw.questions : []).map((q, idx) => ({
    ...q,
    _idx: idx,
    _search: `${q.id} ${q.c} ${q.s} ${q.y} ${q.txt || ''}`.toLowerCase()
  }));
  const Q_BY_ID = new Map(QUESTIONS.map(q => [q.id, q]));
  const CHAPTERS = [];
  {
    const map = new Map();
    for (const q of QUESTIONS) {
      const e = map.get(q.c) || { name: q.c, total: 0, mcq: 0, num: 0 };
      e.total++;
      if (q.t === 'M') e.mcq++; else e.num++;
      map.set(q.c, e);
    }
    const order = (raw && raw.meta && raw.meta.chapters) ? raw.meta.chapters : Array.from(map.keys());
    for (const c of order) if (map.has(c)) CHAPTERS.push(map.get(c));
  }
  const CHAPTER_INDEX = new Map(CHAPTERS.map((c, i) => [c.name, i]));

  /* === Image Prefetch Cache (0ms question switching!) === */
  const prefetched = new Set();
  function prefetchAround(list, idx) {
    for (const off of [1, 2, 3, -1]) {
      const q = list[idx + off];
      if (!q || prefetched.has(q.img)) continue;
      prefetched.add(q.img);
      const im = new Image();
      im.decoding = 'async';
      im.src = q.img;
    }
  }

  /* === Answer Checking & Helpers === */
  function isCorrect(q, ans) {
    if (ans == null) return false;
    const u = String(ans).trim();
    const c = String(q.a ?? '').trim();
    if (!u || !c) return false;
    if (q.t === 'M') return u.toUpperCase() === c.toUpperCase();
    const un = Number(u), cn = Number(c);
    if (!Number.isNaN(un) && !Number.isNaN(cn)) return Math.abs(un - cn) < 1e-6;
    return u.toLowerCase() === c.toLowerCase();
  }
  function isDue(qid) {
    if (state.learnedDue && state.learnedDue[qid] && state.learnedDue[qid] <= Date.now()) return true;
    const a = state.attempts[qid];
    if (!a) return false;
    if (a.nextDue && a.nextDue <= Date.now()) return true;
    return !a.correct && !a.nextDue;
  }
  function scheduleBlindRetry(q, days = 2) {
    if (!state.learnedDue) state.learnedDue = {};
    state.learnedDue[q.id] = Date.now() + days * DAY_MS;
    state.revisit[q.id] = true;
    const iso = todayIso();
    state.dailyLog[iso] = (state.dailyLog[iso] || 0) + 1;
    saveState();
    updateNavDueBadge();
    toast(`Scheduled "${q.id}" for blind test in ${days}d 💡`);
  }
  function getDueIds() {
    return QUESTIONS.filter(q => isDue(q.id)).map(q => q.id);
  }
  function getStreak() {
    let s = 0;
    const d = new Date();
    const today = todayIso();
    if ((state.dailyLog[today] || 0) === 0) d.setDate(d.getDate() - 1);
    for (let i = 0; i < 365; i++) {
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if ((state.dailyLog[iso] || 0) > 0) { s++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return s;
  }
  function chapterStats() {
    const m = new Map();
    for (const c of CHAPTERS) m.set(c.name, { name: c.name, total: c.total, mcq: c.mcq, num: c.num, att: 0, cor: 0, inc: 0, time: 0 });
    for (const q of QUESTIONS) {
      const a = state.attempts[q.id];
      if (!a) continue;
      const st = m.get(q.c);
      st.att++;
      st.time += (a.timeSpent || 0);
      if (a.correct) st.cor++; else st.inc++;
    }
    return Array.from(m.values());
  }
  function recordAttempt(q, ans, timeSpent, conf, reason) {
    const ok = isCorrect(q, ans);
    const prev = state.attempts[q.id];
    const now = Date.now();
    let srsStage = prev ? (prev.srsStage || 0) : 0;
    let nextDue = 0;
    if (ok) {
      srsStage = Math.min(SRS_DAYS.length - 1, srsStage + 1);
      // Only keep scheduling if it was ever missed or marked revisit
      nextDue = (prev && (!prev.correct || state.revisit[q.id])) ? now + SRS_DAYS[srsStage] * DAY_MS : 0;
    } else {
      srsStage = 0;
      nextDue = now + SRS_DAYS[0] * DAY_MS;
    }
    state.attempts[q.id] = {
      answer: String(ans).trim(),
      correct: ok,
      timeSpent: Math.round(timeSpent || 0),
      chapter: q.c,
      session: q.s,
      updatedAt: now,
      conf: conf ?? (prev ? prev.conf : ''),
      reason: ok ? '' : (reason ?? (prev ? prev.reason : '')),
      srsStage,
      nextDue,
      count: (prev ? (prev.count || 1) : 0) + 1
    };
    const iso = todayIso();
    state.dailyLog[iso] = (state.dailyLog[iso] || 0) + 1;
    if (ok && state.learnedDue && state.learnedDue[q.id]) delete state.learnedDue[q.id];
    saveState();
    updateNavDueBadge();
    return ok;
  }

  /* === Navigation & View Switching === */
  let currentView = 'dashboard';
  function showView(name) {
    currentView = name;
    document.body.classList.remove('zen-mode');
    for (const v of ['dashboard', 'builder', 'cbt', 'vault', 'browse', 'analytics', 'review']) {
      $('view' + v.charAt(0).toUpperCase() + v.slice(1)).classList.toggle('hidden', v !== name);
    }
    document.querySelectorAll('#mainNav .nav-tab').forEach(b => b.classList.toggle('active', b.dataset.view === name));
    if (name !== 'cbt') { stopCbtTimer(); closeVideoPane(); }
    if (name === 'dashboard') renderDashboard();
    else if (name === 'builder') { renderChapterGrid(); updateMatchCount(); }
    else if (name === 'vault') renderVault();
    else if (name === 'browse') renderBrowse();
    else if (name === 'analytics') renderAnalytics();
    updateResumeButtons();
    updateNavDueBadge();
    window.scrollTo({ top: 0 });
  }

  function updateNavDueBadge() {
    const due = getDueIds().length;
    const b = $('navDueBadge');
    b.textContent = due;
    b.classList.toggle('hidden', due === 0);
  }
  function updateResumeButtons() {
    const s = loadJson(K_SESSION, null);
    const has = s && Array.isArray(s.qIds) && s.qIds.length > 0 && !s.submitted;
    $('btnResumeTop').classList.toggle('hidden', !has || currentView === 'cbt');
    $('btnQuickResume').classList.toggle('hidden', !has);
    if (has) {
      $('btnResumeTop').textContent = `Resume (${s.qIds.length}Q)`;
      $('btnQuickResume').textContent = `▶ Resume Session (${s.qIds.length} ${s.qIds.length === 1 ? 'Q' : 'Qs'})`;
    }
  }

  /* === Apply Theme & Card Prefs === */
  function applyTheme(id) {
    prefs.theme = id;
    document.documentElement.setAttribute('data-theme', id);
    if (!loadJson(K_PREFS, null)?.cardMode) {
      prefs.cardMode = (id === 'paper' || id === 'studio') ? 'light' : 'dark';
    }
    savePrefs();
    renderThemeGrid();
    applyCardStyle();
  }
  function applyCardStyle() {
    const labels = { dark: 'Card: Dark', paper: 'Card: Paper', light: 'Card: Light' };
    $('btnCardMode').textContent = labels[prefs.cardMode] || 'Card: Dark';
    const card = $('qImageCard');
    if (card) {
      card.classList.remove('mode-dark', 'mode-paper', 'mode-light');
      card.classList.add('mode-' + (prefs.cardMode || 'dark'));
    }
    $('zoomLabel').textContent = `${prefs.zoom}%`;
    const img = $('qImage');
    if (img) img.style.width = `${prefs.zoom}%`;
  }
  function renderThemeGrid() {
    const g = $('themeGrid');
    g.innerHTML = THEMES.map(t => `
      <button type="button" class="theme-swatch ${prefs.theme === t.id ? 'active' : ''}" data-pick-theme="${t.id}">
        <div class="swatch-bar">${t.colors.map(c => `<span style="background:${c}"></span>`).join('')}</div>
        <strong style="font-size:12.5px;">${t.name}</strong>
      </button>`).join('');
    g.querySelectorAll('[data-pick-theme]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.pickTheme;
      prefs.cardMode = (id === 'paper' || id === 'studio') ? 'light' : 'dark';
      prefs.theme = id;
      document.documentElement.setAttribute('data-theme', id);
      savePrefs(); renderThemeGrid(); applyCardStyle(); sfxClick();
    }));
  }

  /* === VIEW 1: DASHBOARD === */
  let dashGroup = 'ALL';
  function renderDashboard() {
    const total = QUESTIONS.length;
    const stats = chapterStats();
    let att = 0, cor = 0, inc = 0;
    for (const s of stats) { att += s.att; cor += s.cor; inc += s.inc; }
    const due = getDueIds().length;
    const bm = Object.keys(state.bookmarks).filter(k => state.bookmarks[k]).length;
    const notesCnt = Object.keys(state.notes).filter(k => (state.notes[k] || '').trim()).length;
    const todaySolved = state.dailyLog[todayIso()] || 0;
    const goal = Math.max(1, prefs.dailyGoal || 25);

    const hr = new Date().getHours();
    $('heroGreeting').textContent = hr < 12 ? 'Good morning — sharpen your Maths.' : hr < 17 ? 'Afternoon grind — keep pushing.' : 'Evening lock-in — solve with focus.';

    // Goal Ring
    const circ = 2 * Math.PI * 42;
    const pct = Math.min(1, todaySolved / goal);
    $('goalRingFill').style.strokeDashoffset = String(circ * (1 - pct));
    $('goalTodayNum').textContent = todaySolved;
    $('goalTargetDen').textContent = `/ ${goal} today`;

    // Countdown
    if (prefs.examDate) {
      const target = new Date(prefs.examDate + 'T09:00:00');
      const diff = Math.ceil((target - Date.now()) / DAY_MS);
      $('cdDays').textContent = diff > 0 ? `${diff}d` : diff === 0 ? 'TODAY' : 'Past';
    } else $('cdDays').textContent = 'Set';
    $('dashStreak').textContent = `${getStreak()}d`;
    $('dashFocusMin').textContent = `${state.focusLog[todayIso()] || 0}m`;

    // KPI Cards
    const covPct = total ? Math.round((att / total) * 100) : 0;
    $('statCoverageVal').textContent = `${covPct}%`;
    $('statCoverageSub').textContent = `${att} / ${total} attempted`;
    $('statCoverageBar').style.width = `${covPct}%`;
    $('statAccuracyVal').textContent = att ? `${Math.round((cor / att) * 100)}%` : '—';
    $('statAccuracySub').textContent = `${cor} correct · ${inc} wrong`;
    $('statDueVal').textContent = due;
    $('statDueSub').textContent = due ? 'Ready for spaced review' : 'All caught up ✓';
    $('statSavedVal').textContent = bm + notesCnt;
    $('statSavedSub').textContent = `${bm} bookmarks · ${notesCnt} notes`;

    // Weak Chapter Detector
    const attemptedChaps = stats.filter(s => s.att > 0).sort((a, b) => (a.cor / a.att) - (b.cor / b.att) || b.inc - a.inc);
    const weakPicks = attemptedChaps.length >= 3
      ? attemptedChaps.slice(0, 4)
      : stats.filter(s => HIGH_WEIGHTAGE.includes(s.name)).sort((a, b) => a.att - b.att || b.total - a.total).slice(0, 4);

    $('weakList').innerHTML = weakPicks.map(s => {
      const acc = s.att ? `${Math.round((s.cor / s.att) * 100)}% acc` : 'Not started';
      const badgeCls = !s.att ? 'badge-blue' : (s.cor / s.att < 0.55 ? 'badge-red' : s.cor / s.att < 0.8 ? 'badge-amber' : 'badge-green');
      return `
        <div class="weak-item">
          <div>
            <div class="weak-name">${esc(s.name)}</div>
            <div class="panel-sub">${s.att}/${s.total} done · ${s.inc} wrong</div>
          </div>
          <div class="btn-row">
            <span class="badge ${badgeCls}">${acc}</span>
            <button type="button" class="btn btn-sm" data-drill-ch="${esc(s.name)}">Drill</button>
          </div>
        </div>`;
    }).join('');
    $('weakList').querySelectorAll('[data-drill-ch]').forEach(b => b.addEventListener('click', () => launchChapter(b.dataset.drillCh, 'practice')));
    $('btnDrillWeakTop').onclick = () => {
      if (weakPicks.length) launchChapter(weakPicks[0].name, 'practice');
    };

    // Unit Mastery Cards
    $('unitCards').innerHTML = Object.entries(UNITS).map(([key, u]) => {
      const chs = stats.filter(s => u.chapters.includes(s.name));
      const ut = chs.reduce((a, x) => a + x.total, 0);
      const ua = chs.reduce((a, x) => a + x.att, 0);
      const uc = chs.reduce((a, x) => a + x.cor, 0);
      const upct = ut ? Math.round((ua / ut) * 100) : 0;
      return `
        <div class="unit-card">
          <div class="unit-top">
            <div><strong>${esc(u.label)}</strong> <span class="panel-sub">(${ua}/${ut} · ${ua ? Math.round((uc / ua) * 100) + '% acc' : 'new'})</span></div>
            <div class="btn-row">
              <button type="button" class="btn btn-sm" data-unit-go="${key}" data-umode="practice">Practice</button>
              <button type="button" class="btn btn-sm btn-primary" data-unit-go="${key}" data-umode="cbt">CBT</button>
            </div>
          </div>
          <div class="bar-track" style="margin-top:2px;"><div class="bar-fill" style="width:${upct}%"></div></div>
        </div>`;
    }).join('');
    $('unitCards').querySelectorAll('[data-unit-go]').forEach(b => b.addEventListener('click', () => {
      const chSet = new Set(UNITS[b.dataset.unitGo].chapters);
      const qs = QUESTIONS.filter(q => chSet.has(q.c));
      startSession(b.dataset.umode === 'cbt' ? qs.slice(0, 30) : qs, b.dataset.umode, UNITS[b.dataset.unitGo].label);
    }));

    // 20-Chapter Grid
    const search = ($('dashChapterSearch').value || '').trim().toLowerCase();
    const filtered = stats.filter(s => {
      if (dashGroup !== 'ALL' && !UNITS[dashGroup].chapters.includes(s.name)) return false;
      if (search && !s.name.toLowerCase().includes(search)) return false;
      return true;
    });
    $('dashChapterGrid').innerHTML = filtered.map(s => {
      const pctC = s.total ? Math.round((s.att / s.total) * 100) : 0;
      const accTxt = s.att ? `${Math.round((s.cor / s.att) * 100)}%` : '—';
      const accCls = !s.att ? '' : (s.cor / s.att >= 0.75 ? 'badge-green' : s.cor / s.att >= 0.5 ? 'badge-amber' : 'badge-red');
      return `
        <div class="ch-card">
          <div class="ch-card-head">
            <div class="ch-card-title">${esc(s.name)}</div>
            <span class="badge ${accCls}">${accTxt}</span>
          </div>
          <div class="ch-card-meta">
            <span>${s.att}/${s.total}</span>
            <span>${s.mcq}M · ${s.num}N</span>
            ${s.inc ? `<span style="color:var(--red)">${s.inc}✗</span>` : ''}
          </div>
          <div class="bar-track" style="margin-top:0"><div class="bar-fill" style="width:${pctC}%"></div></div>
          <div class="ch-card-actions">
            <button type="button" class="btn btn-sm" style="flex:1" data-ch-open="${esc(s.name)}" data-cmode="practice">Practice</button>
            <button type="button" class="btn btn-sm btn-primary" data-ch-open="${esc(s.name)}" data-cmode="cbt">CBT</button>
          </div>
        </div>`;
    }).join('');
    $('dashChapterGrid').querySelectorAll('[data-ch-open]').forEach(b => b.addEventListener('click', () => launchChapter(b.dataset.chOpen, b.dataset.cmode)));
  }

  function launchChapter(name, mode) {
    const qs = QUESTIONS.filter(q => q.c === name);
    startSession(qs, mode, name);
  }

  /* === VIEW 2: BUILDER === */
  const builder = {
    chapters: new Set(CHAPTERS.map(c => c.name)),
    session: 'ALL',
    type: 'ALL',
    status: 'ALL',
    search: '',
    mode: 'practice',
    limit: 'ALL',
    order: 'CHAPTER'
  };

  function renderChapterGrid() {
    const g = $('chapterGrid');
    const frag = document.createDocumentFragment();
    for (const c of CHAPTERS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chapter-chip' + (builder.chapters.has(c.name) ? ' selected' : '');
      btn.innerHTML = `<span>${esc(c.name)}</span><span class="chapter-count">${c.total}</span>`;
      btn.addEventListener('click', () => {
        if (builder.chapters.has(c.name)) builder.chapters.delete(c.name);
        else builder.chapters.add(c.name);
        btn.classList.toggle('selected');
        updateSelectedChapSummary();
        updateMatchCount();
      });
      frag.appendChild(btn);
    }
    g.innerHTML = '';
    g.appendChild(frag);
    updateSelectedChapSummary();
  }
  function updateSelectedChapSummary() {
    const n = builder.chapters.size;
    $('selectedChaptersSummary').textContent = n === CHAPTERS.length ? `All ${CHAPTERS.length} chapters selected` : `${n} of ${CHAPTERS.length} chapters selected`;
  }
  function getBuilderMatches() {
    const q = builder.search.trim().toLowerCase();
    let list = QUESTIONS.filter(item => {
      if (!builder.chapters.has(item.c)) return false;
      if (builder.session !== 'ALL' && item.s !== builder.session) return false;
      if (builder.type !== 'ALL' && item.t !== builder.type) return false;
      const a = state.attempts[item.id];
      if (builder.status === 'UNATTEMPTED' && a) return false;
      if (builder.status === 'CORRECT' && (!a || !a.correct)) return false;
      if (builder.status === 'INCORRECT' && (!a || a.correct)) return false;
      if (builder.status === 'BOOKMARKED' && !state.bookmarks[item.id]) return false;
      if (builder.status === 'REVISIT' && !state.revisit[item.id]) return false;
      if (builder.status === 'DUE' && !isDue(item.id)) return false;
      if (builder.status === 'NOTES' && !(state.notes[item.id] || '').trim() && !(state.photoMeta[item.id])) return false;
      if (q && !item._search.includes(q)) return false;
      return true;
    });
    if (builder.order === 'SHUFFLE') {
      list = [...list];
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    } else if (builder.order === 'NEWEST') {
      const rank = { 'JAN 2024': 0, 'APRIL 2024': 1, '2023': 2, '2022': 3 };
      list = [...list].sort((a, b) => (rank[a.s] ?? 9) - (rank[b.s] ?? 9) || a.n - b.n);
    } else if (builder.order === 'BEGINNER') {
      list = [...list].sort((a, b) =>
        (BEGINNER_RANK.get(a.c) ?? 99) - (BEGINNER_RANK.get(b.c) ?? 99) ||
        (a.t === b.t ? 0 : (a.t === 'M' ? -1 : 1)) ||
        a.n - b.n
      );
    } else if (builder.order === 'WEAKEST') {
      const accMap = new Map(chapterStats().map(s => [s.name, s.att ? (s.cor / s.att) : 0.5]));
      list = [...list].sort((a, b) => (accMap.get(a.c) ?? 0.5) - (accMap.get(b.c) ?? 0.5) || a.n - b.n);
    }
    if (builder.limit !== 'ALL') {
      const lim = parseInt(builder.limit, 10);
      if (lim > 0) list = list.slice(0, lim);
    }
    return list;
  }
  function updateMatchCount() {
    const m = getBuilderMatches();
    const mc = m.filter(x => x.t === 'M').length;
    $('matchCount').textContent = `${m.length} Qs`;
    $('matchBreakdown').textContent = `${mc} MCQ · ${m.length - mc} Numerical`;
    $('btnStartSession').disabled = m.length === 0;
  }

  /* === VIEW 3: CBT / PRACTICE / SPRINT WORKSPACE === */
  let session = null;
  let cbtTimerId = null;
  let cbtLastTs = null;
  let paletteFilter = 'ALL';
  let reviewFilter = 'ALL';
  let activeReviewRecord = null;
  let autoNextTimeout = null;

  function persistSession() {
    if (!session) { localStorage.removeItem(K_SESSION); return; }
    try {
      localStorage.setItem(K_SESSION, JSON.stringify({
        title: session.title,
        mode: session.mode,
        qIds: session.questions.map(q => q.id),
        idx: session.idx,
        states: session.states,
        remaining: session.remaining,
        elapsed: session.elapsed,
        sprintSec: session.sprintSec,
        submitted: session.submitted
      }));
    } catch {}
  }

  function startSession(qs, mode = 'practice', title = 'Custom Session') {
    if (!qs || !qs.length) { toast('No matching questions found.'); return; }
    const mins = Math.max(5, parseInt($('timerMinutes').value || '60', 10));
    const spSec = Math.max(30, parseInt($('sprintSecPerQ').value || '120', 10));
    session = {
      title,
      mode,
      questions: qs,
      idx: 0,
      states: qs.map(() => ({ status: 'not-visited', response: '', draft: '', checked: false, timeSpent: 0, conf: '', reason: '' })),
      remaining: mins * 60,
      elapsed: 0,
      sprintSec: spSec,
      submitted: false
    };
    enterCbt();
  }

  function resumeSession() {
    const s = loadJson(K_SESSION, null);
    if (!s || !s.qIds) return;
    const qs = s.qIds.map(id => Q_BY_ID.get(id)).filter(Boolean);
    if (!qs.length) return;
    session = {
      title: s.title || 'Resumed Session',
      mode: s.mode || 'practice',
      questions: qs,
      idx: Math.min(s.idx || 0, qs.length - 1),
      states: s.states || qs.map(() => ({ status: 'not-visited', response: '', draft: '', checked: false, timeSpent: 0, conf: '', reason: '' })),
      remaining: s.remaining ?? 3600,
      elapsed: s.elapsed ?? 0,
      sprintSec: s.sprintSec ?? 120,
      submitted: false
    };
    enterCbt();
  }

  function enterCbt() {
    showView('cbt');
    const isExam = session.mode === 'cbt';
    const isLearn = session.mode === 'learn';
    $('cbtModeBadge').textContent = isExam ? 'CBT EXAM' : session.mode === 'sprint' ? 'SPEED SPRINT' : isLearn ? '🎓 LEARN MODE' : 'PRACTICE';
    $('btnCheckAnswer').classList.toggle('hidden', isExam);
    $('confidenceRow').classList.toggle('hidden', isExam || isLearn);
    $('learnActionRow').classList.toggle('hidden', !isLearn);
    $('sprintProgressWrap').classList.toggle('hidden', session.mode !== 'sprint');
    closePadPane();
    closeFormulasPane();
    if (isLearn) openVideoPane();
    else closeVideoPane();
    applyCardStyle();
    goToQ(session.idx);
    startCbtTimer();
    persistSession();
  }

  function startCbtTimer() {
    stopCbtTimer();
    cbtLastTs = Date.now();
    renderClock();
    cbtTimerId = setInterval(() => {
      if (!session || session.submitted) return;
      const now = Date.now();
      const dt = Math.max(1, Math.round((now - cbtLastTs) / 1000));
      cbtLastTs = now;
      session.elapsed += dt;
      const st = session.states[session.idx];
      st.timeSpent += dt;
      $('qTimeSpentBadge').textContent = `${st.timeSpent}s`;
      if (session.mode === 'cbt') {
        session.remaining = Math.max(0, session.remaining - dt);
        if (session.remaining === 0) { finalizeSession(); return; }
      }
      if (session.mode === 'sprint') {
        const pct = Math.min(100, (st.timeSpent / session.sprintSec) * 100);
        const fill = $('sprintProgressFill');
        fill.style.width = `${pct}%`;
        fill.style.backgroundColor = pct > 100 ? 'var(--red)' : pct > 75 ? 'var(--amber)' : 'var(--green)';
      }
      renderClock();
      if (session.elapsed % 5 === 0) persistSession();
    }, 1000);
  }
  function stopCbtTimer() {
    if (cbtTimerId) { clearInterval(cbtTimerId); cbtTimerId = null; }
    if (autoNextTimeout) { clearTimeout(autoNextTimeout); autoNextTimeout = null; }
  }
  function renderClock() {
    if (!session) return;
    const el = $('cbtTimer');
    if (session.mode === 'cbt') {
      el.textContent = `⏱ ${fmtTime(session.remaining)}`;
      el.classList.toggle('warning', session.remaining <= 300);
    } else {
      el.textContent = `⏱ ${fmtTime(session.elapsed)}`;
      el.classList.remove('warning');
    }
  }

  function goToQ(idx) {
    if (!session || idx < 0 || idx >= session.questions.length) return;
    if (autoNextTimeout) { clearTimeout(autoNextTimeout); autoNextTimeout = null; }
    session.idx = idx;
    const q = session.questions[idx];
    const st = session.states[idx];
    if (st.status === 'not-visited') st.status = 'not-answered';
    if (!st.draft && st.response) st.draft = st.response;

    $('cbtChapterBadge').textContent = q.c;
    $('cbtSessionBadge').textContent = q.s;
    $('cbtTypeBadge').textContent = q.t === 'M' ? 'MCQ (+4 / −1)' : 'Numerical (+4 / 0)';
    $('qIndexLabel').textContent = `Q ${idx + 1} / ${session.questions.length}`;
    $('qTimeSpentBadge').textContent = `${st.timeSpent}s`;
    $('qProvenance').textContent = `${q.id}${q.src ? ' · ' + q.src : ''}`;
    $('qVerifiedBadge').classList.toggle('hidden', !q.fx);

    const prev = state.attempts[q.id];
    const pb = $('qPrevStatusBadge');
    if (prev) {
      pb.classList.remove('hidden', 'badge-green', 'badge-red');
      pb.classList.add(prev.correct ? 'badge-green' : 'badge-red');
      pb.textContent = prev.correct ? 'Prev: ✓' : 'Prev: ✗';
    } else pb.classList.add('hidden');

    if (session.mode === 'sprint') {
      const pct = Math.min(100, (st.timeSpent / session.sprintSec) * 100);
      $('sprintProgressFill').style.width = `${pct}%`;
      $('sprintProgressFill').style.backgroundColor = pct > 100 ? 'var(--red)' : pct > 75 ? 'var(--amber)' : 'var(--green)';
    }

    // Crisp image + smart prefetch
    $('qImage').src = q.img;
    prefetchAround(session.questions, idx);

    // Bookmark & Revisit buttons
    const isBm = !!state.bookmarks[q.id];
    $('btnToggleBookmark').textContent = isBm ? '★' : '☆';
    $('btnToggleBookmark').classList.toggle('active', isBm);
    const isRev = !!state.revisit[q.id];
    $('btnToggleRevisit').classList.toggle('btn-amber', isRev);
    $('btnToggleRevisit').classList.toggle('active', isRev);

    // Notes drawer & quick 1-line takeaway
    $('noteInput').value = state.notes[q.id] || '';
    $('takeawayInput').value = state.notes[q.id] || '';
    renderSolPhotos(q.id);
    $('ocrBody').textContent = q.txt || '(No OCR text extracted)';

    // Controls
    renderAnswerUI(q, st);
    $('btnPrevQ').disabled = idx === 0;
    $('questionScroll').scrollTop = 0;

    // Reset video nudge offset & sync side panes
    videoOffsetSec = 0;
    if (!$('videoPane').classList.contains('hidden')) loadVideoIntoPane(q);
    if (!$('padPane').classList.contains('hidden')) loadPadForQ(q.id);
    if (!$('formulasPane').classList.contains('hidden')) renderFormulasPane(q.c);

    renderPalette();
    persistSession();
  }

  function renderAnswerUI(q, st) {
    const isExam = session.mode === 'cbt';
    const mcq = $('mcqArea');
    const num = $('numericalArea');
    if (q.t === 'M') {
      mcq.classList.remove('hidden');
      num.classList.add('hidden');
      mcq.querySelectorAll('.option-card').forEach(btn => {
        const opt = btn.dataset.opt;
        btn.classList.remove('selected', 'correct', 'wrong');
        if (st.draft === opt) btn.classList.add('selected');
        if (!isExam && st.checked) {
          if (opt === q.a) btn.classList.add('correct');
          else if (st.draft === opt && opt !== q.a) btn.classList.add('wrong');
        }
      });
    } else {
      mcq.classList.add('hidden');
      num.classList.remove('hidden');
      $('numInput').value = st.draft || '';
    }

    // Confidence chips
    $('confidenceRow').querySelectorAll('[data-conf]').forEach(b => b.classList.toggle('active', st.conf === b.dataset.conf));

    // Feedback Banner
    const fb = $('practiceFeedback');
    if (!isExam && st.checked) {
      fb.classList.remove('hidden', 'correct', 'wrong', 'neutral');
      const val = (st.draft || '').trim();
      const ok = val && isCorrect(q, val);
      const srsB = $('srsBadge');
      const mrRow = $('mistakeReasonRow');
      const gotItBtn = $('btnGotItQueue');
      if (!val) {
        fb.classList.add('neutral');
        $('feedbackTitle').textContent = `Answer: ${q.a}`;
        $('feedbackDetail').textContent = 'Revealed without entering an answer.';
        mrRow.classList.add('hidden'); srsB.classList.add('hidden');
        gotItBtn.classList.remove('hidden');
      } else if (ok) {
        fb.classList.add('correct');
        $('feedbackTitle').textContent = `Correct! (+4) · Key: ${q.a}`;
        $('feedbackDetail').textContent = `Solved in ${st.timeSpent}s`;
        mrRow.classList.add('hidden');
        gotItBtn.classList.add('hidden');
        const att = state.attempts[q.id];
        if (att && att.nextDue) { srsB.classList.remove('hidden'); srsB.textContent = daysFromNowLabel(att.nextDue); }
        else srsB.classList.add('hidden');
      } else {
        fb.classList.add('wrong');
        $('feedbackTitle').textContent = `Incorrect (${q.t === 'M' ? '−1' : '0'}) · Key: ${q.a}`;
        $('feedbackDetail').textContent = `Your answer: ${val} · Time: ${st.timeSpent}s · Added to Mistake Vault`;
        mrRow.classList.remove('hidden');
        gotItBtn.classList.remove('hidden');
        const curReason = st.reason || (state.attempts[q.id] && state.attempts[q.id].reason) || '';
        mrRow.querySelectorAll('[data-reason]').forEach(b => b.classList.toggle('active', b.dataset.reason === curReason));
        srsB.classList.remove('hidden'); srsB.textContent = 'Scheduled SRS: 1d';
      }
    } else fb.classList.add('hidden');
  }

  function renderPalette() {
    if (!session) return;
    const grid = $('paletteGrid');
    const frag = document.createDocumentFragment();
    const cnt = { 'not-visited': 0, 'not-answered': 0, 'answered': 0, 'marked': 0, 'answered-marked': 0 };
    session.states.forEach((st, i) => {
      cnt[st.status] = (cnt[st.status] || 0) + 1;
      const q = session.questions[i];
      const isBm = !!state.bookmarks[q.id];
      const btn = document.createElement('button');
      btn.type = 'button';
      let dim = false;
      if (paletteFilter === 'UNANS' && (st.status === 'answered' || st.status === 'answered-marked')) dim = true;
      else if (paletteFilter === 'MARKED' && st.status !== 'marked' && st.status !== 'answered-marked') dim = true;
      else if (paletteFilter === 'BM' && !isBm) dim = true;
      btn.className = `pal-btn st-${st.status}${i === session.idx ? ' current' : ''}${isBm ? ' bookmarked' : ''}${dim ? ' dimmed' : ''}`;
      btn.textContent = i + 1;
      btn.title = `${q.c} (${q.s})`;
      btn.addEventListener('click', () => goToQ(i));
      frag.appendChild(btn);
    });
    grid.innerHTML = '';
    grid.appendChild(frag);
    $('cntNotVisited').textContent = cnt['not-visited'];
    $('cntNotAnswered').textContent = cnt['not-answered'];
    $('cntAnswered').textContent = cnt['answered'];
    $('cntMarked').textContent = cnt['marked'];
    $('cntAnsweredMarked').textContent = cnt['answered-marked'];
  }

  /* === Side Panes: Video, Formulas & Scratchpad === */
  let videoOffsetSec = 0;
  const IS_FILE_PROTO = window.location.protocol === 'file:';
  function getEmbedUrl(q, offset = 0) {
    if (!q.vid) return '';
    const start = Math.max(0, (q.ts || 0) + offset);
    const originParam = IS_FILE_PROTO ? '' : `&origin=${encodeURIComponent(window.location.origin)}`;
    return `https://www.youtube.com/embed/${encodeURIComponent(q.vid)}?start=${start}&autoplay=1&rel=0&playsinline=1${originParam}`;
  }
  function getExtUrl(q, offset = 0) {
    const start = Math.max(0, (q.ts || 0) + offset);
    if (q.vid) return `https://www.youtube.com/watch?v=${q.vid}&t=${start}s`;
    return q.yt || 'https://www.youtube.com/@NehaAgrawalMathematicallyInclined';
  }
  function loadVideoIntoPane(q) {
    const start = Math.max(0, (q.ts || 0) + videoOffsetSec);
    $('btnOpenYouTubeExt').href = getExtUrl(q, videoOffsetSec);
    $('videoFileProtoNotice').classList.toggle('hidden', !IS_FILE_PROTO);
    if (q.vid) {
      $('videoTimestampLabel').textContent = `Starts at ${fmtTime(start)}${videoOffsetSec ? ` (${videoOffsetSec > 0 ? '+' : ''}${videoOffsetSec}s)` : ''}`;
      $('videoFallbackNotice').classList.add('hidden');
      $('videoFrameWrap').classList.remove('hidden');
      $('videoIframe').src = getEmbedUrl(q, videoOffsetSec);
    } else {
      $('videoTimestampLabel').textContent = 'No direct link in source PDF';
      $('videoFallbackNotice').classList.remove('hidden');
      $('videoFrameWrap').classList.add('hidden');
      $('videoIframe').src = '';
    }
  }
  function updateSidePaneLayout() {
    const anyOpen = !$('videoPane').classList.contains('hidden') || !$('padPane').classList.contains('hidden') || !$('formulasPane').classList.contains('hidden');
    $('cbtMain').classList.toggle('with-side', anyOpen);
  }
  function openVideoPane() {
    if (!session) return;
    closePadPane();
    closeFormulasPane();
    $('videoPane').classList.remove('hidden');
    updateSidePaneLayout();
    loadVideoIntoPane(session.questions[session.idx]);
  }
  function closeVideoPane() {
    $('videoPane').classList.add('hidden');
    $('videoIframe').src = '';
    updateSidePaneLayout();
  }
  function renderFormulaBody(chapName, bodyEl, levelEl) {
    const f = FORMULAS[chapName];
    if (levelEl) levelEl.textContent = f ? `${f.level} · Offline` : 'Offline';
    if (!f) { bodyEl.innerHTML = '<div class="panel-sub">No formula sheet found for this chapter.</div>'; return; }
    bodyEl.innerHTML = `
      <div class="formula-list">
        ${f.core.map(([lbl, expr]) => `<div class="formula-row"><div class="formula-label">${esc(lbl)}</div><div class="formula-expr">${esc(expr)}</div></div>`).join('')}
      </div>
      <div class="trick-box">
        <div class="trick-box-title">Beginner Shortcuts &amp; Traps</div>
        <ul>${f.tricks.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      </div>`;
  }
  function populateFormulaSelect(sel) {
    if (sel.options.length) return;
    for (const c of CHAPTERS) {
      const o = document.createElement('option');
      o.value = c.name; o.textContent = c.name;
      sel.appendChild(o);
    }
  }
  function renderFormulasPane(chapName) {
    const sel = $('formulaChapSelect');
    populateFormulaSelect(sel);
    if (chapName && FORMULAS[chapName]) sel.value = chapName;
    renderFormulaBody(sel.value, $('formulasPaneBody'), $('formulaLevelBadge'));
  }
  function openFormulasPane() {
    if (!session) return;
    closeVideoPane();
    closePadPane();
    $('formulasPane').classList.remove('hidden');
    updateSidePaneLayout();
    renderFormulasPane(session.questions[session.idx].c);
  }
  function closeFormulasPane() {
    $('formulasPane').classList.add('hidden');
    updateSidePaneLayout();
  }
  function openGlobalFormulasModal(chapName) {
    const sel = $('formulaModalSelect');
    populateFormulaSelect(sel);
    if (chapName && FORMULAS[chapName]) sel.value = chapName;
    renderFormulaBody(sel.value, $('formulaModalBody'), null);
    $('formulasModal').classList.remove('hidden');
  }

  // Scratchpad Canvas
  let padTool = 'pen', padColor = '#f8fafc', padDrawing = false, padHistory = [], padQid = '';
  const padCanvas = $('padCanvas');
  const padCtx = padCanvas.getContext('2d');
  function resizePadPreserve() {
    const wrap = padCanvas.parentElement;
    if (!wrap || wrap.clientWidth === 0) return;
    const prev = padCanvas.width > 0 ? padCanvas.toDataURL() : null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    padCanvas.width = wrap.clientWidth * dpr;
    padCanvas.height = Math.max(wrap.clientHeight, 320) * dpr;
    padCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    padCtx.lineCap = 'round';
    padCtx.lineJoin = 'round';
    if (prev && padHistory.length) {
      const im = new Image();
      im.onload = () => padCtx.drawImage(im, 0, 0, wrap.clientWidth, wrap.clientHeight);
      im.src = prev;
    }
  }
  async function loadPadForQ(qid) {
    padQid = qid;
    padHistory = [];
    resizePadPreserve();
    const w = padCanvas.parentElement.clientWidth, h = Math.max(padCanvas.parentElement.clientHeight, 320);
    padCtx.clearRect(0, 0, w, h);
    const saved = await idbGet(`pad:${qid}`);
    if (saved && padQid === qid) {
      const im = new Image();
      im.onload = () => padCtx.drawImage(im, 0, 0, w, h);
      im.src = saved;
    }
  }
  function pushPadHistory() {
    if (padHistory.length > 15) padHistory.shift();
    padHistory.push(padCanvas.toDataURL());
  }
  function openPadPane() {
    if (!session) return;
    closeVideoPane();
    closeFormulasPane();
    $('padPane').classList.remove('hidden');
    updateSidePaneLayout();
    requestAnimationFrame(() => loadPadForQ(session.questions[session.idx].id));
  }
  function closePadPane() {
    $('padPane').classList.add('hidden');
    updateSidePaneLayout();
  }
  function getPadPos(e) {
    const r = padCanvas.getBoundingClientRect();
    const t = e.touches ? e.touches[0] : e;
    return { x: t.clientX - r.left, y: t.clientY - r.top };
  }
  function padStart(e) {
    padDrawing = true;
    pushPadHistory();
    const p = getPadPos(e);
    padCtx.beginPath();
    padCtx.moveTo(p.x, p.y);
    padCtx.globalCompositeOperation = padTool === 'eraser' ? 'destination-out' : 'source-over';
    padCtx.strokeStyle = padTool === 'hi' ? padColor + '55' : padColor;
    padCtx.lineWidth = padTool === 'eraser' ? 22 : padTool === 'hi' ? 14 : 2.5;
  }
  function padMove(e) {
    if (!padDrawing) return;
    e.preventDefault();
    const p = getPadPos(e);
    padCtx.lineTo(p.x, p.y);
    padCtx.stroke();
  }
  function padEnd() {
    if (!padDrawing) return;
    padDrawing = false;
    padCtx.closePath();
    if (padQid) idbPut(`pad:${padQid}`, padCanvas.toDataURL('image/png'));
  }

  /* === Notes & Photo Solutions (IndexedDB) === */
  async function renderSolPhotos(qid) {
    const arr = (await idbGet(`photo:${qid}`)) || [];
    state.photoMeta[qid] = arr.length;
    $('notesCountBadge').textContent = arr.length + ((state.notes[qid] || '').trim() ? 1 : 0);
    const wrap = $('savedSolPhotos');
    wrap.innerHTML = arr.map((src, i) => `
      <div class="sol-photo-item">
        <img src="${src}" alt="Solution ${i + 1}" data-zoom-src="${src}" />
        <button type="button" class="sol-photo-del" data-del-photo="${i}" title="Delete">✕</button>
      </div>`).join('');
    wrap.querySelectorAll('[data-zoom-src]').forEach(im => im.addEventListener('click', () => openLightbox(im.dataset.zoomSrc)));
    wrap.querySelectorAll('[data-del-photo]').forEach(btn => btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const idx = parseInt(btn.dataset.delPhoto, 10);
      const cur = (await idbGet(`photo:${qid}`)) || [];
      cur.splice(idx, 1);
      if (cur.length) await idbPut(`photo:${qid}`, cur); else await idbDel(`photo:${qid}`);
      state.photoMeta[qid] = cur.length;
      saveState();
      renderSolPhotos(qid);
    }));
  }
  function compressImageFile(file) {
    return new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => {
        const im = new Image();
        im.onload = () => {
          const maxW = 1400;
          const sc = Math.min(1, maxW / im.width);
          const cv = document.createElement('canvas');
          cv.width = Math.round(im.width * sc);
          cv.height = Math.round(im.height * sc);
          cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          resolve(cv.toDataURL('image/jpeg', 0.82));
        };
        im.src = r.result;
      };
      r.readAsDataURL(file);
    });
  }

  /* === Submit & Scorecard === */
  function promptSubmit() {
    if (!session) return;
    if (session.mode !== 'cbt') { finalizeSession(); return; }
    let ans = 0, un = 0, mk = 0, nv = 0;
    for (const st of session.states) {
      if (st.status === 'answered') ans++;
      else if (st.status === 'answered-marked') { ans++; mk++; }
      else if (st.status === 'marked') mk++;
      else if (st.status === 'not-answered') un++;
      else nv++;
    }
    $('submitSummaryStats').innerHTML = `
      <div class="stat-card"><div class="stat-label">Answered</div><div class="stat-value" style="color:var(--green)">${ans}</div></div>
      <div class="stat-card"><div class="stat-label">Unanswered</div><div class="stat-value" style="color:var(--red)">${un}</div></div>
      <div class="stat-card"><div class="stat-label">Marked</div><div class="stat-value" style="color:var(--purple)">${mk}</div></div>
      <div class="stat-card"><div class="stat-label">Not Visited</div><div class="stat-value">${nv}</div></div>`;
    $('submitConfirmModal').classList.remove('hidden');
  }

  function finalizeSession() {
    if (!session) return;
    $('submitConfirmModal').classList.add('hidden');
    stopCbtTimer();
    closeVideoPane();
    closePadPane();
    session.submitted = true;

    let score = 0, cor = 0, inc = 0;
    const snapStates = [];
    session.questions.forEach((q, i) => {
      const st = session.states[i];
      const val = (st.response || st.draft || '').trim();
      const shouldCommit = st.status === 'answered' || st.status === 'answered-marked' || (session.mode !== 'cbt' && val);
      const finalAns = shouldCommit ? val : '';
      st.response = finalAns;
      if (finalAns) {
        const ok = isCorrect(q, finalAns);
        if (ok) { cor++; score += 4; }
        else { inc++; if (q.t === 'M') score -= 1; }
        if (!st.checked) recordAttempt(q, finalAns, st.timeSpent, st.conf, st.reason);
      }
      snapStates.push({ response: finalAns, timeSpent: st.timeSpent, reason: st.reason || '' });
    });
    const att = cor + inc;
    const rec = {
      id: 'S_' + Date.now(),
      ts: Date.now(),
      title: session.title,
      mode: session.mode,
      total: session.questions.length,
      score,
      maxScore: session.questions.length * 4,
      cor, inc,
      acc: att ? Math.round((cor / att) * 100) : 0,
      elapsed: session.elapsed,
      qIds: session.questions.map(q => q.id),
      states: snapStates
    };
    state.mockHistory.unshift(rec);
    state.mockHistory = state.mockHistory.slice(0, 30);
    saveState();
    persistSession();
    openReview(rec);
    sfxBell();
  }

  function openReview(rec) {
    activeReviewRecord = rec;
    reviewFilter = 'ALL';
    document.querySelectorAll('#reviewFilterPills .pill').forEach(b => b.classList.toggle('active', b.dataset.rfilter === 'ALL'));
    showView('review');
    $('scoreTitleLabel').textContent = `${rec.title} · ${rec.mode.toUpperCase()}`;
    $('scoreTotalText').textContent = `${rec.score} / ${rec.maxScore}`;
    $('scoreSubText').textContent = `Accuracy: ${rec.acc}% · Time: ${fmtTime(rec.elapsed)} · ${fmtShortDate(rec.ts)}`;
    const un = rec.total - rec.cor - rec.inc;
    $('reviewMetricCards').innerHTML = `
      <div class="stat-card"><div class="stat-label">Correct (+4)</div><div class="stat-value" style="color:var(--green)">${rec.cor}</div></div>
      <div class="stat-card"><div class="stat-label">Incorrect (−1/0)</div><div class="stat-value" style="color:var(--red)">${rec.inc}</div></div>
      <div class="stat-card"><div class="stat-label">Unattempted</div><div class="stat-value">${un}</div></div>
      <div class="stat-card"><div class="stat-label">Avg Time / Q</div><div class="stat-value">${Math.round(rec.elapsed / Math.max(1, rec.total))}s</div></div>`;
    $('btnRetryIncorrect').disabled = rec.inc === 0;
    $('btnBookmarkWrong').disabled = rec.inc === 0;

    // Chapter table
    const byChap = new Map();
    rec.qIds.forEach((id, i) => {
      const q = Q_BY_ID.get(id); if (!q) return;
      const st = rec.states[i] || {};
      const c = byChap.get(q.c) || { total: 0, att: 0, cor: 0, inc: 0, time: 0 };
      c.total++; c.time += st.timeSpent || 0;
      if (st.response) { c.att++; if (isCorrect(q, st.response)) c.cor++; else c.inc++; }
      byChap.set(q.c, c);
    });
    $('chapterBreakdownBody').innerHTML = Array.from(byChap.entries()).map(([ch, s]) => `
      <tr>
        <td><strong>${esc(ch)}</strong></td>
        <td>${s.total}</td><td>${s.att}</td>
        <td style="color:var(--green); font-weight:700">${s.cor}</td>
        <td style="color:var(--red); font-weight:700">${s.inc}</td>
        <td>${s.att ? Math.round((s.cor / s.att) * 100) + '%' : '—'}</td>
        <td>${Math.round(s.time / s.total)}s</td>
      </tr>`).join('');
    renderReviewList();
  }

  function renderReviewList() {
    if (!activeReviewRecord) return;
    const rec = activeReviewRecord;
    const wrap = $('reviewQList');
    const frag = document.createDocumentFragment();
    let shown = 0;
    rec.qIds.forEach((id, i) => {
      const q = Q_BY_ID.get(id); if (!q) return;
      const st = rec.states[i] || {};
      const ans = (st.response || '').trim();
      const ok = ans ? isCorrect(q, ans) : false;
      const bm = !!state.bookmarks[id];
      if (reviewFilter === 'INCORRECT' && (!ans || ok)) return;
      if (reviewFilter === 'CORRECT' && (!ans || !ok)) return;
      if (reviewFilter === 'UNATTEMPTED' && ans) return;
      if (reviewFilter === 'BOOKMARKED' && !bm) return;
      shown++;
      const badge = !ans ? '<span class="badge">Unattempted</span>'
        : ok ? '<span class="badge badge-green">Correct (+4)</span>'
        : `<span class="badge badge-red">Incorrect (${q.t === 'M' ? '−1' : '0'})</span>`;
      const curReason = (state.attempts[id] && state.attempts[id].reason) || st.reason || '';
      const card = document.createElement('div');
      card.className = 'review-q-card';
      card.innerHTML = `
        <div class="q-header-row">
          <div class="btn-row">
            <strong>Q.${i + 1}</strong> ${badge}
            <span class="badge badge-blue">${esc(q.c)}</span>
            <span class="badge">${esc(q.s)}</span>
            <span class="badge mono">${st.timeSpent || 0}s</span>
            ${q.fx ? '<span class="badge badge-green">✓ Verified</span>' : ''}
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-sm ${bm ? 'btn-amber active' : ''}" data-rv-bm="${q.id}">${bm ? '★' : '☆'}</button>
            <button type="button" class="btn btn-video btn-sm" data-rv-vid="${q.id}">▶ Video</button>
          </div>
        </div>
        <div class="q-image-card mode-${prefs.cardMode}" data-rv-zoom="${q.img}"><img src="${q.img}" loading="lazy" decoding="async" alt="${q.id}" /></div>
        <div class="btn-row" style="gap:18px; font-size:13px;">
          <div>Your Answer: <strong class="mono">${ans ? esc(ans) : '—'}</strong></div>
          <div>Correct Key: <strong class="mono" style="color:var(--green)">${esc(q.a)}</strong></div>
        </div>
        ${ans && !ok ? `
          <div class="meta-tag-row" style="margin-top:8px; margin-bottom:0;">
            <span class="meta-tag-label">Tag mistake:</span>
            ${['Silly Error', 'Concept Gap', 'Formula Forgot', 'Time Pressure', 'Calculation'].map(r =>
              `<button type="button" class="chip-sm ${curReason === r ? 'active' : ''}" data-rv-reason="${r}" data-rv-qid="${q.id}">${r}</button>`).join('')}
          </div>` : ''}`;
      card.querySelector('[data-rv-vid]').addEventListener('click', () => openVideoModal(q));
      card.querySelector('[data-rv-bm]').addEventListener('click', (e) => {
        state.bookmarks[q.id] = !state.bookmarks[q.id];
        if (!state.bookmarks[q.id]) delete state.bookmarks[q.id];
        saveState();
        e.currentTarget.textContent = state.bookmarks[q.id] ? '★' : '☆';
        e.currentTarget.classList.toggle('btn-amber', !!state.bookmarks[q.id]);
        e.currentTarget.classList.toggle('active', !!state.bookmarks[q.id]);
      });
      card.querySelector('[data-rv-zoom]').addEventListener('click', () => openLightbox(q.img));
      card.querySelectorAll('[data-rv-reason]').forEach(b => b.addEventListener('click', () => {
        if (!state.attempts[q.id]) return;
        state.attempts[q.id].reason = b.dataset.rvReason;
        saveState();
        card.querySelectorAll('[data-rv-reason]').forEach(x => x.classList.toggle('active', x === b));
        toast(`Tagged: ${b.dataset.rvReason}`);
      }));
      frag.appendChild(card);
    });
    wrap.innerHTML = '';
    if (!shown) wrap.innerHTML = '<div class="panel-sub" style="padding:12px;">No questions match this filter.</div>';
    else wrap.appendChild(frag);
  }

  /* === VIEW 4: MISTAKE VAULT === */
  let vaultTab = 'DUE', vaultPage = 1;
  function getVaultQuestions() {
    if (vaultTab === 'DUE') return QUESTIONS.filter(q => isDue(q.id));
    if (vaultTab === 'INCORRECT') return QUESTIONS.filter(q => state.attempts[q.id] && !state.attempts[q.id].correct);
    if (vaultTab === 'BOOKMARKED') return QUESTIONS.filter(q => state.bookmarks[q.id]);
    if (vaultTab === 'REVISIT') return QUESTIONS.filter(q => state.revisit[q.id]);
    if (vaultTab === 'NOTES') return QUESTIONS.filter(q => (state.notes[q.id] || '').trim() || state.photoMeta[q.id]);
    return [];
  }
  function renderVault() {
    const list = getVaultQuestions();
    const reasonCounts = {};
    for (const q of QUESTIONS) {
      const a = state.attempts[q.id];
      if (a && !a.correct && a.reason) reasonCounts[a.reason] = (reasonCounts[a.reason] || 0) + 1;
    }
    const strip = $('vaultReasonStrip');
    const rKeys = Object.keys(reasonCounts);
    if (rKeys.length && (vaultTab === 'DUE' || vaultTab === 'INCORRECT')) {
      strip.classList.remove('hidden');
      strip.innerHTML = rKeys.map(k => `<span class="badge badge-amber">${esc(k)}: ${reasonCounts[k]}</span>`).join('');
    } else strip.classList.add('hidden');

    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    vaultPage = Math.min(vaultPage, totalPages);
    const slice = list.slice((vaultPage - 1) * PAGE_SIZE, vaultPage * PAGE_SIZE);
    const wrap = $('vaultList');
    if (!slice.length) {
      wrap.innerHTML = '<div class="panel-sub" style="padding:18px; text-align:center;">Nothing here yet — you\'re clean! 🎉</div>';
    } else {
      wrap.innerHTML = slice.map(q => {
        const a = state.attempts[q.id];
        const dueTs = (state.learnedDue && state.learnedDue[q.id]) || (a && a.nextDue) || 0;
        return `
          <div class="review-q-card">
            <div class="q-header-row">
              <div class="btn-row">
                <strong class="mono">${q.id}</strong>
                <span class="badge badge-blue">${esc(q.c)}</span>
                <span class="badge">${esc(q.s)}</span>
                <span class="badge">${q.t === 'M' ? 'MCQ' : 'Numerical'}</span>
                ${dueTs ? `<span class="badge badge-amber">${daysFromNowLabel(dueTs)}</span>` : ''}
                ${a && a.reason ? `<span class="badge badge-red">${esc(a.reason)}</span>` : ''}
              </div>
              <div class="btn-row">
                <button type="button" class="btn btn-sm" data-v-master="${q.id}">Mark Mastered ✓</button>
                <button type="button" class="btn btn-video btn-sm" data-v-vid="${q.id}">▶ Video</button>
                <button type="button" class="btn btn-primary btn-sm" data-v-solve="${q.id}">Solve</button>
              </div>
            </div>
            <div class="q-image-card mode-${prefs.cardMode}" style="padding:10px;" data-v-zoom="${q.img}"><img src="${q.img}" loading="lazy" alt="${q.id}" /></div>
            ${state.notes[q.id] ? `<div class="panel-sub"><strong>Note:</strong> ${esc(state.notes[q.id])}</div>` : ''}
          </div>`;
      }).join('');
      wrap.querySelectorAll('[data-v-vid]').forEach(b => b.addEventListener('click', () => openVideoModal(Q_BY_ID.get(b.dataset.vVid))));
      wrap.querySelectorAll('[data-v-solve]').forEach(b => b.addEventListener('click', () => startSession([Q_BY_ID.get(b.dataset.vSolve)], 'practice', b.dataset.vSolve)));
      wrap.querySelectorAll('[data-v-zoom]').forEach(b => b.addEventListener('click', () => openLightbox(b.dataset.vZoom)));
      wrap.querySelectorAll('[data-v-master]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.vMaster;
        if (state.attempts[id]) { state.attempts[id].correct = true; state.attempts[id].nextDue = 0; }
        if (state.learnedDue) delete state.learnedDue[id];
        delete state.revisit[id];
        saveState(); updateNavDueBadge(); renderVault(); toast('Marked mastered ✓');
      }));
    }
    renderPager($('vaultPager'), vaultPage, totalPages, (p) => { vaultPage = p; renderVault(); });
    $('btnVaultPractice').disabled = list.length === 0;
    $('btnVaultCbt').disabled = list.length === 0;
  }

  /* === VIEW 5: ALL 643 QUESTIONS BROWSER === */
  let browsePage = 1;
  function getBrowseFiltered() {
    const q = ($('browseSearch').value || '').trim().toLowerCase();
    const ch = $('browseChapter').value;
    const se = $('browseSession').value;
    const ty = $('browseType').value;
    const st = $('browseStatus').value;
    return QUESTIONS.filter(item => {
      if (ch !== 'ALL' && item.c !== ch) return false;
      if (se !== 'ALL' && item.s !== se) return false;
      if (ty !== 'ALL' && item.t !== ty) return false;
      const a = state.attempts[item.id];
      if (st === 'UNATTEMPTED' && a) return false;
      if (st === 'CORRECT' && (!a || !a.correct)) return false;
      if (st === 'INCORRECT' && (!a || a.correct)) return false;
      if (st === 'BOOKMARKED' && !state.bookmarks[item.id]) return false;
      if (q && !item._search.includes(q)) return false;
      return true;
    });
  }
  function renderBrowse() {
    const list = getBrowseFiltered();
    $('browseCountLabel').textContent = `Showing ${list.length} of ${QUESTIONS.length} questions`;
    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    browsePage = Math.min(browsePage, totalPages);
    const slice = list.slice((browsePage - 1) * PAGE_SIZE, browsePage * PAGE_SIZE);
    const wrap = $('browseGrid');
    wrap.innerHTML = slice.map(item => {
      const a = state.attempts[item.id];
      const bm = !!state.bookmarks[item.id];
      const statusBadge = !a ? '<span class="badge">New</span>' : a.correct ? '<span class="badge badge-green">✓</span>' : '<span class="badge badge-red">✗</span>';
      return `
        <div class="q-preview-card">
          <div class="btn-row" style="justify-content:space-between;">
            <span class="mono" style="font-size:11.5px; font-weight:700;">${item.id}</span>
            <div class="btn-row" style="gap:4px;">${statusBadge}<span class="badge">${item.t === 'M' ? 'MCQ' : 'NUM'}</span></div>
          </div>
          <div class="q-preview-thumb" data-br-zoom="${item.img}"><img src="${item.img}" loading="lazy" decoding="async" alt="${item.id}" /></div>
          <div class="panel-sub">${esc(item.c)} · <strong>${esc(item.s)}</strong></div>
          <div class="btn-row" style="justify-content:space-between; margin-top:auto;">
            <div class="btn-row" style="gap:4px;">
              <button type="button" class="btn btn-sm ${bm ? 'btn-amber active' : ''}" data-br-bm="${item.id}">${bm ? '★' : '☆'}</button>
              <button type="button" class="btn btn-sm" data-br-key="${esc(item.a)}">Key</button>
              <button type="button" class="btn btn-video btn-sm" data-br-vid="${item.id}">▶</button>
            </div>
            <button type="button" class="btn btn-primary btn-sm" data-br-solve="${item.id}">Solve →</button>
          </div>
        </div>`;
    }).join('');
    wrap.querySelectorAll('[data-br-zoom]').forEach(el => el.addEventListener('click', () => openLightbox(el.dataset.brZoom)));
    wrap.querySelectorAll('[data-br-vid]').forEach(b => b.addEventListener('click', () => openVideoModal(Q_BY_ID.get(b.dataset.brVid))));
    wrap.querySelectorAll('[data-br-solve]').forEach(b => b.addEventListener('click', () => {
      const target = Q_BY_ID.get(b.dataset.brSolve);
      const startList = list.length ? list : [target];
      const idx = Math.max(0, startList.findIndex(x => x.id === target.id));
      startSession(startList, 'practice', 'Browse Session');
      goToQ(idx);
    }));
    wrap.querySelectorAll('[data-br-key]').forEach(b => b.addEventListener('click', () => {
      b.textContent = b.textContent === 'Key' ? `Key: ${b.dataset.brKey}` : 'Key';
    }));
    wrap.querySelectorAll('[data-br-bm]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.brBm;
      state.bookmarks[id] = !state.bookmarks[id];
      if (!state.bookmarks[id]) delete state.bookmarks[id];
      saveState();
      b.textContent = state.bookmarks[id] ? '★' : '☆';
      b.classList.toggle('btn-amber', !!state.bookmarks[id]);
      b.classList.toggle('active', !!state.bookmarks[id]);
    }));
    renderPager($('browsePager'), browsePage, totalPages, (p) => { browsePage = p; renderBrowse(); window.scrollTo({ top: 0 }); });
  }

  function renderPager(container, page, totalPages, onPick) {
    if (totalPages <= 1) { container.innerHTML = ''; return; }
    container.innerHTML = `
      <button type="button" class="btn btn-sm" ${page <= 1 ? 'disabled' : ''} data-pg="${page - 1}">← Prev</button>
      <span class="panel-sub mono">Page ${page} / ${totalPages}</span>
      <button type="button" class="btn btn-sm" ${page >= totalPages ? 'disabled' : ''} data-pg="${page + 1}">Next →</button>`;
    container.querySelectorAll('[data-pg]').forEach(b => b.addEventListener('click', () => onPick(parseInt(b.dataset.pg, 10))));
  }

  /* === VIEW 6: ANALYTICS (Pure Inline SVG Charts) === */
  let anSortKey = 'att', anSortDir = -1;
  function renderAnalytics() {
    // 1. 7-day bar chart
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      days.push({ label: d.toLocaleDateString(undefined, { weekday: 'short' }), val: state.dailyLog[iso] || 0 });
    }
    const maxD = Math.max(5, ...days.map(x => x.val));
    const total7 = days.reduce((a, x) => a + x.val, 0);
    $('an7DaySub').textContent = `${total7} solved in 7 days`;
    $('chart7Day').innerHTML = `<svg viewBox="0 0 320 150" width="100%" height="150">
      ${days.map((x, i) => {
        const bw = 30, gap = 14, h = Math.round((x.val / maxD) * 98);
        const cx = 14 + i * (bw + gap), y = 122 - h;
        return `<rect x="${cx}" y="${y}" width="${bw}" height="${Math.max(2, h)}" rx="6" fill="var(--accent)" opacity="${x.val ? 0.95 : 0.2}"/>
          <text x="${cx + bw / 2}" y="${y - 5}" text-anchor="middle" fill="var(--text)" font-size="11" font-weight="700">${x.val || ''}</text>
          <text x="${cx + bw / 2}" y="140" text-anchor="middle" fill="var(--text-2)" font-size="10.5">${x.label}</text>`;
      }).join('')}
    </svg>`;

    // 2. Session breakdown chart
    const sessOrder = ['JAN 2024', 'APRIL 2024', '2023', '2022'];
    const sessRows = sessOrder.map(s => {
      const qs = QUESTIONS.filter(q => q.s === s);
      const att = qs.filter(q => state.attempts[q.id]).length;
      const cor = qs.filter(q => state.attempts[q.id]?.correct).length;
      return { s, total: qs.length, att, acc: att ? Math.round((cor / att) * 100) : 0 };
    });
    $('chartSessions').innerHTML = `<div style="width:100%; display:flex; flex-direction:column; gap:10px;">
      ${sessRows.map(r => `<div>
        <div style="display:flex; justify-content:space-between; font-size:12px;">
          <strong>${r.s}</strong><span class="mono" style="color:var(--text-2)">${r.att}/${r.total} · ${r.att ? r.acc + '% acc' : '—'}</span>
        </div>
        <div class="bar-track" style="margin-top:4px;"><div class="bar-fill" style="width:${Math.round((r.att / r.total) * 100)}%"></div></div>
      </div>`).join('')}
    </div>`;

    // 3. Mistake reason bars
    const rc = {};
    for (const q of QUESTIONS) {
      const a = state.attempts[q.id];
      if (a && !a.correct && a.reason) rc[a.reason] = (rc[a.reason] || 0) + 1;
    }
    const rEntries = Object.entries(rc).sort((a, b) => b[1] - a[1]);
    if (!rEntries.length) {
      $('chartReasons').innerHTML = '<div class="panel-sub">Tag wrong answers in Practice or Review to see mistake patterns here.</div>';
    } else {
      const mx = Math.max(...rEntries.map(x => x[1]));
      $('chartReasons').innerHTML = `<div style="width:100%; display:flex; flex-direction:column; gap:9px;">
        ${rEntries.map(([k, v]) => `<div>
          <div style="display:flex; justify-content:space-between; font-size:12px;"><strong>${esc(k)}</strong><span class="mono">${v}</span></div>
          <div class="bar-track" style="margin-top:3px;"><div class="bar-fill" style="width:${Math.round((v / mx) * 100)}%; background:var(--red)"></div></div>
        </div>`).join('')}
      </div>`;
    }

    // Chapter table
    const chRows = chapterStats().map(s => ({
      ...s,
      acc: s.att ? (s.cor / s.att) * 100 : -1,
      avg: s.att ? s.time / s.att : 0
    })).sort((a, b) => {
      if (anSortKey === 'name') return a.name.localeCompare(b.name) * anSortDir;
      return ((a[anSortKey] ?? 0) - (b[anSortKey] ?? 0)) * anSortDir;
    });
    $('anChapterBody').innerHTML = chRows.map(s => `
      <tr>
        <td><strong>${esc(s.name)}</strong></td>
        <td class="mono">${s.total}</td>
        <td class="mono">${s.att}</td>
        <td class="mono" style="color:var(--green); font-weight:700">${s.cor}</td>
        <td class="mono" style="color:var(--red); font-weight:700">${s.inc}</td>
        <td class="mono">${s.acc >= 0 ? Math.round(s.acc) + '%' : '—'}</td>
        <td class="mono">${s.att ? Math.round(s.avg) + 's' : '—'}</td>
        <td><button type="button" class="btn btn-sm" data-an-drill="${esc(s.name)}">Drill</button></td>
      </tr>`).join('');
    $('anChapterBody').querySelectorAll('[data-an-drill]').forEach(b => b.addEventListener('click', () => launchChapter(b.dataset.anDrill, 'practice')));

    // Mock history table
    const mh = state.mockHistory || [];
    $('mockHistorySub').textContent = `${mh.length} submitted session${mh.length === 1 ? '' : 's'}`;
    if (!mh.length) {
      $('mockHistoryBody').innerHTML = '<tr><td colspan="7" class="panel-sub" style="text-align:center; padding:18px;">No submitted sessions yet.</td></tr>';
    } else {
      $('mockHistoryBody').innerHTML = mh.map((r, i) => `
        <tr>
          <td>${fmtShortDate(r.ts)}</td>
          <td><span class="badge">${esc(r.mode.toUpperCase())}</span></td>
          <td class="mono">${r.total}</td>
          <td class="mono"><strong>${r.score}/${r.maxScore}</strong></td>
          <td class="mono">${r.acc}%</td>
          <td class="mono">${fmtTime(r.elapsed)}</td>
          <td><button type="button" class="btn btn-sm" data-mh-open="${i}">Scorecard</button></td>
        </tr>`).join('');
      $('mockHistoryBody').querySelectorAll('[data-mh-open]').forEach(b => b.addEventListener('click', () => openReview(mh[parseInt(b.dataset.mhOpen, 10)])));
    }
  }

  /* === Modals === */
  function openVideoModal(q) {
    $('modalVideoTitle').textContent = `${q.id} · ${q.c} (${q.s})`;
    $('modalVideoSub').textContent = q.vid ? `Starts at ${fmtTime(q.ts || 0)}` : 'No direct timestamp — use YouTube link';
    $('modalVideoExt').href = getExtUrl(q);
    $('modalVideoIframe').src = q.vid ? getEmbedUrl(q) : '';
    $('reviewVideoModal').classList.remove('hidden');
  }
  function closeVideoModal() {
    $('modalVideoIframe').src = '';
    $('reviewVideoModal').classList.add('hidden');
  }
  function openLightbox(src) {
    $('lightboxImg').src = src;
    $('lightboxModal').classList.remove('hidden');
  }

  /* === Focus Timer === */
  let focModeMin = 25, focSec = 25 * 60, focRunning = false, focTimerId = null, focAccSec = 0;
  function renderFocusClock() {
    $('focusClock').textContent = fmtTime(focSec);
    $('focusNavLabel').textContent = focRunning ? fmtTime(focSec) : 'Focus';
    $('focusNavDot').classList.toggle('running', focRunning);
    $('btnFocusStart').textContent = focRunning ? 'Pause' : 'Start';
  }
  function toggleFocusRun() {
    if (focRunning) {
      focRunning = false;
      clearInterval(focTimerId); focTimerId = null;
    } else {
      focRunning = true;
      focTimerId = setInterval(() => {
        focAccSec++;
        if (focAccSec >= 60) {
          focAccSec = 0;
          const iso = todayIso();
          state.focusLog[iso] = (state.focusLog[iso] || 0) + 1;
          saveState();
          if (currentView === 'dashboard') $('dashFocusMin').textContent = `${state.focusLog[iso]}m`;
        }
        if (focModeMin === 0) focSec++;
        else {
          focSec = Math.max(0, focSec - 1);
          if (focSec === 0) {
            focRunning = false; clearInterval(focTimerId); focTimerId = null;
            sfxBell(); toast('Focus session complete! 🎉', 4000);
          }
        }
        renderFocusClock();
      }, 1000);
    }
    renderFocusClock();
  }

  /* === Import / Export Backup === */
  let pendingImportData = null;
  function mergeStates(base, inc) {
    const out = JSON.parse(JSON.stringify(base));
    for (const [k, v] of Object.entries(inc.attempts || {})) {
      if (!out.attempts[k] || (v.updatedAt || 0) >= (out.attempts[k].updatedAt || 0)) out.attempts[k] = v;
    }
    for (const [k, v] of Object.entries(inc.bookmarks || {})) if (v) out.bookmarks[k] = true;
    for (const [k, v] of Object.entries(inc.revisit || {})) if (v) out.revisit[k] = true;
    out.learnedDue = out.learnedDue || {};
    for (const [k, v] of Object.entries(inc.learnedDue || {})) if (v) out.learnedDue[k] = v;
    for (const [k, v] of Object.entries(inc.notes || {})) if (v && !out.notes[k]) out.notes[k] = v;
    for (const [k, v] of Object.entries(inc.dailyLog || {})) out.dailyLog[k] = Math.max(out.dailyLog[k] || 0, v);
    for (const [k, v] of Object.entries(inc.focusLog || {})) out.focusLog[k] = Math.max(out.focusLog[k] || 0, v);
    const seenIds = new Set((out.mockHistory || []).map(x => x.id));
    for (const m of (inc.mockHistory || [])) if (!seenIds.has(m.id)) out.mockHistory.push(m);
    out.mockHistory.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    out.mockHistory = out.mockHistory.slice(0, 30);
    return out;
  }

  /* === Event Binding === */
  function bindEvents() {
    // Nav
    $('brandHome').addEventListener('click', () => showView('dashboard'));
    document.querySelectorAll('#mainNav .nav-tab').forEach(b => b.addEventListener('click', () => { sfxClick(); showView(b.dataset.view); }));
    $('btnResumeTop').addEventListener('click', resumeSession);
    $('btnQuickResume').addEventListener('click', resumeSession);

    // Close modals via data-close or backdrop click
    document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => $(b.dataset.close).classList.add('hidden')));
    document.querySelectorAll('.modal-backdrop').forEach(bg => bg.addEventListener('click', (e) => {
      if (e.target === bg) {
        if (bg.id === 'reviewVideoModal') closeVideoModal();
        else bg.classList.add('hidden');
      }
    }));

    // Topbar modals
    $('btnThemeToggle').addEventListener('click', () => {
      $('chkSfx').checked = !!prefs.sfx;
      $('chkAutoNext').checked = !!prefs.autoNext;
      renderThemeGrid();
      $('themeModal').classList.remove('hidden');
    });
    $('chkSfx').addEventListener('change', (e) => { prefs.sfx = e.target.checked; savePrefs(); });
    $('chkAutoNext').addEventListener('change', (e) => { prefs.autoNext = e.target.checked; savePrefs(); });
    $('btnShortcutsOpen').addEventListener('click', () => $('shortcutsModal').classList.remove('hidden'));
    $('btnBackupOpen').addEventListener('click', () => {
      $('inpGoal').value = prefs.dailyGoal || 25;
      $('inpExamDate').value = prefs.examDate || '2027-01-01';
      $('backupModal').classList.remove('hidden');
    });
    $('dailyGoalCard').addEventListener('click', () => $('btnBackupOpen').click());
    $('countdownCard').addEventListener('click', () => $('btnBackupOpen').click());
    $('btnSaveGoals').addEventListener('click', () => {
      prefs.dailyGoal = Math.max(1, parseInt($('inpGoal').value || '25', 10));
      prefs.examDate = $('inpExamDate').value || '';
      savePrefs();
      $('backupModal').classList.add('hidden');
      if (currentView === 'dashboard') renderDashboard();
      toast('Goals saved ✓');
    });

    // Dashboard CTAs
    $('btnQuickBeginner').addEventListener('click', () => {
      const starter = ['Statistics', 'Matrices & Determinants', 'Vectors', '3D Geometry', 'Quadratic Equations'];
      const qs = QUESTIONS
        .filter(q => starter.includes(q.c) && !state.attempts[q.id])
        .sort((a, b) => (BEGINNER_RANK.get(a.c) ?? 99) - (BEGINNER_RANK.get(b.c) ?? 99) || (a.t === b.t ? 0 : (a.t === 'M' ? -1 : 1)) || a.n - b.n);
      startSession((qs.length ? qs : QUESTIONS.filter(q => starter.includes(q.c))).slice(0, 20), 'practice', 'Beginner Easy-Start');
    });
    $('btnQuickLearn').addEventListener('click', () => {
      const qs = QUESTIONS
        .slice()
        .sort((a, b) => (BEGINNER_RANK.get(a.c) ?? 99) - (BEGINNER_RANK.get(b.c) ?? 99) || (a.t === b.t ? 0 : (a.t === 'M' ? -1 : 1)) || a.n - b.n)
        .filter(q => !state.attempts[q.id] && !(state.learnedDue && state.learnedDue[q.id]));
      startSession((qs.length ? qs : QUESTIONS).slice(0, 15), 'learn', 'Guided Learn Mode');
    });
    $('btnQuickSprint').addEventListener('click', () => {
      const un = QUESTIONS.filter(q => !state.attempts[q.id]);
      const pool = (un.length ? un : QUESTIONS).slice();
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      startSession(pool.slice(0, 20), 'sprint', '20-Q Unsolved Sprint');
    });
    $('btnQuickMistakes').addEventListener('click', () => {
      const qs = QUESTIONS.filter(q => isDue(q.id) || (state.attempts[q.id] && !state.attempts[q.id].correct));
      if (!qs.length) { toast('No mistakes due right now! 🎉'); return; }
      startSession(qs, 'practice', 'Mistakes & Due Review');
    });
    $('btnQuickWeak').addEventListener('click', () => $('btnDrillWeakTop').click());
    document.querySelectorAll('#dashGroupPills .pill').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#dashGroupPills .pill').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      dashGroup = b.dataset.group;
      renderDashboard();
    }));
    $('dashChapterSearch').addEventListener('input', renderDashboard);

    // Builder
    $('btnSelectAllChapters').addEventListener('click', () => { builder.chapters = new Set(CHAPTERS.map(c => c.name)); renderChapterGrid(); updateMatchCount(); });
    $('btnClearChapters').addEventListener('click', () => { builder.chapters.clear(); renderChapterGrid(); updateMatchCount(); });
    let searchDeb = null;
    $('builderSearch').addEventListener('input', (e) => {
      clearTimeout(searchDeb);
      searchDeb = setTimeout(() => { builder.search = e.target.value; updateMatchCount(); }, 90);
    });
    document.querySelectorAll('#builderPresets [data-preset]').forEach(b => b.addEventListener('click', () => {
      const p = b.dataset.preset;
      builder.status = 'ALL'; builder.session = 'ALL';
      if (p === 'BEGINNER') {
        builder.chapters = new Set(BEGINNER_ORDER.slice(0, 8));
        builder.status = 'UNATTEMPTED';
        builder.order = 'BEGINNER';
        $('orderSelect').value = 'BEGINNER';
      } else if (p === 'ALL') builder.chapters = new Set(CHAPTERS.map(c => c.name));
      else if (p === 'ALGEBRA') builder.chapters = new Set(UNITS.ALGEBRA.chapters);
      else if (p === 'CALCULUS') builder.chapters = new Set(UNITS.CALCULUS.chapters);
      else if (p === 'VECTORS_COORDINATE') builder.chapters = new Set(UNITS.VEC_COORD.chapters);
      else if (p === 'HIGH_WEIGHTAGE') builder.chapters = new Set(HIGH_WEIGHTAGE);
      else if (p === 'FRESH_2024') { builder.chapters = new Set(CHAPTERS.map(c => c.name)); builder.session = 'JAN 2024'; }
      else { builder.chapters = new Set(CHAPTERS.map(c => c.name)); builder.status = p === 'MISTAKES' ? 'INCORRECT' : p; }
      document.querySelectorAll('#sessionPills .pill').forEach(x => x.classList.toggle('active', x.dataset.session === builder.session));
      document.querySelectorAll('#statusPills .pill').forEach(x => x.classList.toggle('active', x.dataset.status === builder.status));
      renderChapterGrid(); updateMatchCount();
    }));
    document.querySelectorAll('.mode-card').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('.mode-card').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      builder.mode = b.dataset.mode;
      $('cbtTimerWrap').classList.toggle('hidden', builder.mode !== 'cbt');
      $('sprintTargetWrap').classList.toggle('hidden', builder.mode !== 'sprint');
    }));
    for (const [cid, key, attr] of [['sessionPills', 'session', 'session'], ['typePills', 'type', 'type'], ['statusPills', 'status', 'status']]) {
      document.querySelectorAll(`#${cid} .pill`).forEach(b => b.addEventListener('click', () => {
        document.querySelectorAll(`#${cid} .pill`).forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        builder[key] = b.dataset[attr];
        updateMatchCount();
      }));
    }
    $('limitSelect').addEventListener('change', (e) => { builder.limit = e.target.value; updateMatchCount(); });
    $('orderSelect').addEventListener('change', (e) => { builder.order = e.target.value; updateMatchCount(); });
    $('btnStartSession').addEventListener('click', () => startSession(getBuilderMatches(), builder.mode, 'Custom Session'));

    // CBT Controls
    $('btnZoomIn').addEventListener('click', () => { prefs.zoom = Math.min(175, prefs.zoom + 15); savePrefs(); applyCardStyle(); });
    $('btnZoomOut').addEventListener('click', () => { prefs.zoom = Math.max(70, prefs.zoom - 15); savePrefs(); applyCardStyle(); });
    $('btnCardMode').addEventListener('click', () => {
      prefs.cardMode = CARD_MODES[(CARD_MODES.indexOf(prefs.cardMode) + 1) % CARD_MODES.length];
      savePrefs(); applyCardStyle();
    });
    $('qImageCard').addEventListener('click', () => { if ($('qImage').src) openLightbox($('qImage').src); });
    $('btnToggleZen').addEventListener('click', () => document.body.classList.toggle('zen-mode'));
    $('btnToggleBookmark').addEventListener('click', () => {
      if (!session) return;
      const id = session.questions[session.idx].id;
      state.bookmarks[id] = !state.bookmarks[id];
      if (!state.bookmarks[id]) delete state.bookmarks[id];
      saveState(); sfxClick(); goToQ(session.idx);
    });
    $('btnToggleRevisit').addEventListener('click', () => {
      if (!session) return;
      const id = session.questions[session.idx].id;
      state.revisit[id] = !state.revisit[id];
      if (!state.revisit[id]) delete state.revisit[id];
      saveState(); sfxClick();
      $('btnToggleRevisit').classList.toggle('btn-amber', !!state.revisit[id]);
      $('btnToggleRevisit').classList.toggle('active', !!state.revisit[id]);
      toast(state.revisit[id] ? 'Flagged for revisit' : 'Revisit flag removed');
    });
    $('btnTogglePad').addEventListener('click', () => $('padPane').classList.contains('hidden') ? openPadPane() : closePadPane());
    $('btnClosePad').addEventListener('click', closePadPane);
    $('btnToggleFormulas').addEventListener('click', () => $('formulasPane').classList.contains('hidden') ? openFormulasPane() : closeFormulasPane());
    $('btnCloseFormulas').addEventListener('click', closeFormulasPane);
    $('formulaChapSelect').addEventListener('change', (e) => renderFormulaBody(e.target.value, $('formulasPaneBody'), $('formulaLevelBadge')));
    $('btnOpenFormulasGlobal').addEventListener('click', () => openGlobalFormulasModal(session ? session.questions[session.idx]?.c : 'Vectors'));
    $('formulaModalSelect').addEventListener('change', (e) => renderFormulaBody(e.target.value, $('formulaModalBody'), null));
    $('btnOpenVideo').addEventListener('click', () => $('videoPane').classList.contains('hidden') ? openVideoPane() : closeVideoPane());
    $('btnFeedbackVideo').addEventListener('click', openVideoPane);
    $('btnCloseVideo').addEventListener('click', closeVideoPane);
    $('btnSeekVideo').addEventListener('click', () => { if (session) { videoOffsetSec = 0; loadVideoIntoPane(session.questions[session.idx]); } });
    $('btnSeekMinus30').addEventListener('click', () => { if (session) { videoOffsetSec -= 30; loadVideoIntoPane(session.questions[session.idx]); } });
    $('btnSeekPlus30').addEventListener('click', () => { if (session) { videoOffsetSec += 30; loadVideoIntoPane(session.questions[session.idx]); } });

    // 1-Line Takeaway quick save inside Video pane
    const saveTakeaway = () => {
      if (!session) return;
      const id = session.questions[session.idx].id;
      const txt = $('takeawayInput').value.trim();
      if (txt) state.notes[id] = txt; else delete state.notes[id];
      $('noteInput').value = txt;
      saveState(); renderSolPhotos(id); toast('Takeaway saved ✓');
    };
    $('btnSaveTakeaway').addEventListener('click', saveTakeaway);
    $('takeawayInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveTakeaway(); } });

    // Guided Learn Mode & "Got It -> Test Blind in 2d" buttons
    $('btnGotItQueue').addEventListener('click', () => {
      if (!session) return;
      const q = session.questions[session.idx];
      scheduleBlindRetry(q, 2);
      if (session.idx < session.questions.length - 1) goToQ(session.idx + 1);
    });
    $('btnLearnGotIt').addEventListener('click', () => {
      if (!session) return;
      const q = session.questions[session.idx];
      const st = session.states[session.idx];
      st.status = 'marked';
      scheduleBlindRetry(q, 2);
      if (session.idx < session.questions.length - 1) goToQ(session.idx + 1);
      else renderPalette();
    });
    $('btnLearnSolvedHint').addEventListener('click', () => {
      if (!session) return;
      const q = session.questions[session.idx];
      const st = session.states[session.idx];
      st.response = q.a; st.draft = q.a; st.status = 'answered'; st.checked = true;
      recordAttempt(q, q.a, st.timeSpent, '50-50', '');
      sfxCorrect();
      if (session.idx < session.questions.length - 1) goToQ(session.idx + 1);
      else { renderAnswerUI(q, st); renderPalette(); }
    });
    $('btnLearnConfused').addEventListener('click', () => {
      if (!session) return;
      const q = session.questions[session.idx];
      const st = session.states[session.idx];
      st.status = 'marked';
      scheduleBlindRetry(q, 1);
      if (session.idx < session.questions.length - 1) goToQ(session.idx + 1);
      else renderPalette();
    });

    // MCQ & Numerical
    $('mcqArea').querySelectorAll('.option-card').forEach(b => b.addEventListener('click', () => {
      if (!session) return;
      const st = session.states[session.idx];
      st.draft = b.dataset.opt; st.checked = false;
      sfxClick();
      renderAnswerUI(session.questions[session.idx], st);
    }));
    $('numInput').addEventListener('input', (e) => {
      if (!session) return;
      session.states[session.idx].draft = e.target.value;
      session.states[session.idx].checked = false;
    });
    $('numKeypad').querySelectorAll('.num-key').forEach(b => b.addEventListener('click', () => {
      if (!session) return;
      const inp = $('numInput');
      const k = b.dataset.key;
      let v = inp.value || '';
      if (k === 'CLEAR') v = '';
      else if (k === 'BACK') v = v.slice(0, -1);
      else if (k === '-') v = v.startsWith('-') ? v.slice(1) : '-' + v;
      else if (k === '.') { if (!v.includes('.')) v += '.'; }
      else v += k;
      inp.value = v;
      session.states[session.idx].draft = v;
      session.states[session.idx].checked = false;
      sfxClick();
    }));

    // Confidence & Mistake Reasons
    $('confidenceRow').querySelectorAll('[data-conf]').forEach(b => b.addEventListener('click', () => {
      if (!session) return;
      const st = session.states[session.idx];
      st.conf = st.conf === b.dataset.conf ? '' : b.dataset.conf;
      $('confidenceRow').querySelectorAll('[data-conf]').forEach(x => x.classList.toggle('active', st.conf === x.dataset.conf));
    }));
    $('mistakeReasonRow').querySelectorAll('[data-reason]').forEach(b => b.addEventListener('click', () => {
      if (!session) return;
      const q = session.questions[session.idx];
      const st = session.states[session.idx];
      st.reason = b.dataset.reason;
      if (state.attempts[q.id]) { state.attempts[q.id].reason = b.dataset.reason; saveState(); }
      $('mistakeReasonRow').querySelectorAll('[data-reason]').forEach(x => x.classList.toggle('active', x === b));
      toast(`Tagged: ${b.dataset.reason}`);
    }));

    // Bottom Actions
    $('btnPrevQ').addEventListener('click', () => { if (session && session.idx > 0) goToQ(session.idx - 1); });
    $('btnClearResp').addEventListener('click', () => {
      if (!session) return;
      const st = session.states[session.idx];
      st.draft = ''; st.response = ''; st.checked = false; st.status = 'not-answered';
      renderAnswerUI(session.questions[session.idx], st);
      renderPalette(); persistSession();
    });
    $('btnSaveNext').addEventListener('click', () => {
      if (!session) return;
      const q = session.questions[session.idx];
      const st = session.states[session.idx];
      const val = (st.draft || '').trim();
      st.response = val;
      st.status = val ? 'answered' : 'not-answered';
      if (session.mode !== 'cbt' && val && !st.checked) recordAttempt(q, val, st.timeSpent, st.conf, st.reason);
      if (session.idx < session.questions.length - 1) goToQ(session.idx + 1);
      else { renderPalette(); persistSession(); toast('Reached last question — click Submit to see scorecard.'); }
    });
    $('btnMarkReview').addEventListener('click', () => {
      if (!session) return;
      const st = session.states[session.idx];
      const val = (st.draft || '').trim();
      st.response = val;
      st.status = val ? 'answered-marked' : 'marked';
      if (session.idx < session.questions.length - 1) goToQ(session.idx + 1);
      else { renderPalette(); persistSession(); }
    });
    $('btnCheckAnswer').addEventListener('click', () => {
      if (!session || session.mode === 'cbt') return;
      const q = session.questions[session.idx];
      const st = session.states[session.idx];
      const val = (st.draft || '').trim();
      st.response = val; st.checked = true;
      if (val) {
        st.status = 'answered';
        const ok = recordAttempt(q, val, st.timeSpent, st.conf, st.reason);
        if (ok) {
          sfxCorrect();
          if (prefs.autoNext && session.idx < session.questions.length - 1) {
            autoNextTimeout = setTimeout(() => goToQ(session.idx + 1), 1000);
          }
        } else sfxWrong();
      }
      renderAnswerUI(q, st); renderPalette(); persistSession();
    });

    // Notes & Photos
    $('btnSaveNote').addEventListener('click', () => {
      if (!session) return;
      const id = session.questions[session.idx].id;
      const txt = $('noteInput').value.trim();
      if (txt) state.notes[id] = txt; else delete state.notes[id];
      $('takeawayInput').value = txt;
      saveState(); renderSolPhotos(id); toast('Note saved ✓');
    });
    $('notePhotoInput').addEventListener('change', async (e) => {
      if (!session || !e.target.files.length) return;
      const id = session.questions[session.idx].id;
      const cur = (await idbGet(`photo:${id}`)) || [];
      for (const f of Array.from(e.target.files)) cur.push(await compressImageFile(f));
      await idbPut(`photo:${id}`, cur);
      state.photoMeta[id] = cur.length; saveState();
      renderSolPhotos(id); toast('Photo saved offline ✓');
      e.target.value = '';
    });

    // Scratchpad events
    document.querySelectorAll('.tool-btn').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('.tool-btn').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); padTool = b.dataset.tool;
    }));
    $('padColors').querySelectorAll('.c-dot').forEach(b => b.addEventListener('click', () => {
      $('padColors').querySelectorAll('.c-dot').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); padColor = b.dataset.color;
    }));
    $('btnPadUndo').addEventListener('click', () => {
      if (!padHistory.length) return;
      const last = padHistory.pop();
      const im = new Image();
      const w = padCanvas.parentElement.clientWidth, h = Math.max(padCanvas.parentElement.clientHeight, 320);
      im.onload = () => { padCtx.clearRect(0, 0, w, h); padCtx.drawImage(im, 0, 0, w, h); if (padQid) idbPut(`pad:${padQid}`, padCanvas.toDataURL('image/png')); };
      im.src = last;
    });
    $('btnPadClear').addEventListener('click', () => {
      pushPadHistory();
      const w = padCanvas.parentElement.clientWidth, h = Math.max(padCanvas.parentElement.clientHeight, 320);
      padCtx.clearRect(0, 0, w, h);
      if (padQid) idbDel(`pad:${padQid}`);
    });
    $('btnPadSavePhoto').addEventListener('click', async () => {
      if (!session) return;
      const id = session.questions[session.idx].id;
      const cur = (await idbGet(`photo:${id}`)) || [];
      cur.push(padCanvas.toDataURL('image/png'));
      await idbPut(`photo:${id}`, cur);
      state.photoMeta[id] = cur.length; saveState();
      renderSolPhotos(id); toast('Rough work saved to Notes ✓');
    });
    padCanvas.addEventListener('mousedown', padStart);
    padCanvas.addEventListener('mousemove', padMove);
    window.addEventListener('mouseup', padEnd);
    padCanvas.addEventListener('touchstart', padStart, { passive: true });
    padCanvas.addEventListener('touchmove', padMove, { passive: false });
    window.addEventListener('touchend', padEnd);

    // Palette filters
    document.querySelectorAll('#paletteFilters .chip-sm').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#paletteFilters .chip-sm').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); paletteFilter = b.dataset.pfilter; renderPalette();
    }));

    // Submit & Exit
    $('btnFinishTest').addEventListener('click', promptSubmit);
    $('btnSubmitFromPalette').addEventListener('click', promptSubmit);
    $('btnConfirmSubmit').addEventListener('click', finalizeSession);
    $('btnExitCbt').addEventListener('click', () => { persistSession(); showView('dashboard'); });

    // Review actions
    $('btnBackFromReview').addEventListener('click', () => showView('dashboard'));
    $('btnRetryIncorrect').addEventListener('click', () => {
      if (!activeReviewRecord) return;
      const wrong = activeReviewRecord.qIds.filter((id, i) => {
        const q = Q_BY_ID.get(id); const ans = (activeReviewRecord.states[i]?.response || '').trim();
        return q && ans && !isCorrect(q, ans);
      }).map(id => Q_BY_ID.get(id));
      if (wrong.length) startSession(wrong, 'practice', 'Retry Incorrect');
    });
    $('btnBookmarkWrong').addEventListener('click', () => {
      if (!activeReviewRecord) return;
      let c = 0;
      activeReviewRecord.qIds.forEach((id, i) => {
        const q = Q_BY_ID.get(id); const ans = (activeReviewRecord.states[i]?.response || '').trim();
        if (q && ans && !isCorrect(q, ans)) { state.bookmarks[id] = true; c++; }
      });
      saveState(); renderReviewList(); toast(`Bookmarked ${c} wrong question${c === 1 ? '' : 's'} ★`);
    });
    document.querySelectorAll('#reviewFilterPills .pill').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#reviewFilterPills .pill').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); reviewFilter = b.dataset.rfilter; renderReviewList();
    }));
    $('btnCloseReviewVideo').addEventListener('click', closeVideoModal);

    // Vault
    document.querySelectorAll('#vaultTabs .pill').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#vaultTabs .pill').forEach(x => x.classList.remove('active'));
      b.classList.add('active'); vaultTab = b.dataset.vtab; vaultPage = 1; renderVault();
    }));
    $('btnVaultPractice').addEventListener('click', () => startSession(getVaultQuestions(), 'practice', `Vault: ${vaultTab}`));
    $('btnVaultCbt').addEventListener('click', () => startSession(getVaultQuestions(), 'cbt', `Vault Test: ${vaultTab}`));

    // Browse
    const chSel = $('browseChapter');
    for (const c of CHAPTERS) {
      const opt = document.createElement('option');
      opt.value = c.name; opt.textContent = `${c.name} (${c.total})`;
      chSel.appendChild(opt);
    }
    let brDeb = null;
    $('browseSearch').addEventListener('input', () => { clearTimeout(brDeb); brDeb = setTimeout(() => { browsePage = 1; renderBrowse(); }, 100); });
    for (const id of ['browseChapter', 'browseSession', 'browseType', 'browseStatus']) {
      $(id).addEventListener('change', () => { browsePage = 1; renderBrowse(); });
    }
    $('btnBrowseLaunch').addEventListener('click', () => startSession(getBrowseFiltered(), 'practice', 'Filtered Browse'));

    // Analytics sorting
    document.querySelectorAll('#anChapterTable th[data-sort]').forEach(th => th.addEventListener('click', () => {
      const k = th.dataset.sort;
      if (anSortKey === k) anSortDir *= -1; else { anSortKey = k; anSortDir = k === 'name' ? 1 : -1; }
      renderAnalytics();
    }));

    // Focus widget
    $('btnFocusToggle').addEventListener('click', () => $('focusWidget').classList.toggle('hidden'));
    $('btnFocusClose').addEventListener('click', () => $('focusWidget').classList.add('hidden'));
    document.querySelectorAll('#focusWidget [data-fmin]').forEach(b => b.addEventListener('click', () => {
      document.querySelectorAll('#focusWidget [data-fmin]').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      focModeMin = parseInt(b.dataset.fmin, 10);
      focRunning = false; clearInterval(focTimerId); focTimerId = null;
      focSec = focModeMin * 60; renderFocusClock();
    }));
    $('btnFocusStart').addEventListener('click', toggleFocusRun);
    $('btnFocusPlus5').addEventListener('click', () => { focSec += 300; renderFocusClock(); });
    $('btnFocusReset').addEventListener('click', () => { focRunning = false; clearInterval(focTimerId); focTimerId = null; focSec = focModeMin * 60; renderFocusClock(); });
    document.querySelectorAll('#ambPills [data-amb]').forEach(b => b.addEventListener('click', () => setAmbient(b.dataset.amb)));
    $('ambVol').addEventListener('input', () => {
      if (ambNodes && ambNodes[0]) ambNodes[0].gain.value = (Number($('ambVol').value) / 100) * 0.22;
    });

    // Backup / Export / Import
    $('btnExportJson').addEventListener('click', async () => {
      const payload = { version: 2, exportedAt: new Date().toISOString(), state, prefs };
      if ($('chkIncludePhotos').checked) payload.media = await idbAll();
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `neha_pyq_studio_backup_${todayIso()}.json`; a.click();
      URL.revokeObjectURL(url); toast('Backup exported ✓');
    });
    $('btnExportCsv').addEventListener('click', () => {
      const rows = [['ID', 'Chapter', 'Session', 'Type', 'Key', 'YourAnswer', 'Correct', 'TimeSec', 'Confidence', 'Reason', 'Updated']];
      for (const q of QUESTIONS) {
        const a = state.attempts[q.id];
        if (!a) continue;
        rows.push([q.id, q.c, q.s, q.t === 'M' ? 'MCQ' : 'NUM', q.a, a.answer, a.correct ? 'YES' : 'NO', a.timeSpent || 0, a.conf || '', a.reason || '', a.updatedAt ? new Date(a.updatedAt).toISOString() : '']);
      }
      const csv = rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `neha_pyq_attempts_${todayIso()}.csv`; a.click();
      URL.revokeObjectURL(url); toast('CSV exported ✓');
    });
    $('inputImportJson').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        const st = parsed.state || parsed;
        if (!st || typeof st !== 'object') throw new Error('bad');
        pendingImportData = { state: st, prefs: parsed.prefs, media: parsed.media };
        const attCount = Object.keys(st.attempts || {}).length;
        const bmCount = Object.keys(st.bookmarks || {}).length;
        $('importPreviewText').textContent = `Found ${attCount} attempts and ${bmCount} bookmarks${parsed.media ? ' + saved photos/scratchpads' : ''}. Choose Merge or Replace:`;
        $('importChoiceModal').classList.remove('hidden');
      } catch { toast('Invalid JSON backup file.'); }
      e.target.value = '';
    });
    $('btnImportMerge').addEventListener('click', async () => {
      if (!pendingImportData) return;
      state = mergeStates(state, pendingImportData.state);
      if (pendingImportData.media) for (const [k, v] of Object.entries(pendingImportData.media)) await idbPut(k, v);
      saveState(); pendingImportData = null;
      $('importChoiceModal').classList.add('hidden'); $('backupModal').classList.add('hidden');
      showView(currentView); toast('Merged backup ✓');
    });
    $('btnImportReplace').addEventListener('click', async () => {
      if (!pendingImportData) return;
      state = { ...defaultState(), ...pendingImportData.state };
      if (pendingImportData.prefs) { prefs = { ...defaultPrefs(), ...pendingImportData.prefs }; savePrefs(); applyTheme(prefs.theme); }
      if (pendingImportData.media) { await idbClear(); for (const [k, v] of Object.entries(pendingImportData.media)) await idbPut(k, v); }
      saveState(); pendingImportData = null;
      $('importChoiceModal').classList.add('hidden'); $('backupModal').classList.add('hidden');
      showView(currentView); toast('Backup restored ✓');
    });
    $('btnResetAll').addEventListener('click', async () => {
      if (!confirm('Reset ALL attempts, notes, bookmarks, mock history, and scratchpads?')) return;
      state = defaultState(); saveState(); await idbClear(); localStorage.removeItem(K_SESSION);
      $('backupModal').classList.add('hidden'); showView('dashboard'); toast('All progress reset.');
    });

    // Global Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop:not(.hidden)').forEach(m => {
          if (m.id === 'reviewVideoModal') closeVideoModal();
          else m.classList.add('hidden');
        });
        return;
      }
      if (!inInput && e.key === '?') { $('shortcutsModal').classList.remove('hidden'); return; }
      if (currentView !== 'cbt' || !session) return;
      if (inInput) {
        if (e.key === 'Enter' && tag === 'INPUT') {
          if (session.mode !== 'cbt') $('btnCheckAnswer').click();
          else $('btnSaveNext').click();
        }
        return;
      }
      const q = session.questions[session.idx];
      const k = e.key.toLowerCase();
      if (q.t === 'M') {
        const map = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', a: 'A', b: 'B', c: 'C', d: 'D' };
        if (map[k]) {
          const btn = $('mcqArea').querySelector(`[data-opt="${map[k]}"]`);
          if (btn) btn.click();
          return;
        }
      }
      if (e.key === 'ArrowRight') $('btnSaveNext').click();
      else if (e.key === 'ArrowLeft') $('btnPrevQ').click();
      else if (e.key === 'Enter') (session.mode !== 'cbt' ? $('btnCheckAnswer') : $('btnSaveNext')).click();
      else if (k === 'm') $('btnMarkReview').click();
      else if (k === 'c') $('btnClearResp').click();
      else if (k === 'b') $('btnToggleBookmark').click();
      else if (k === 'r') $('btnToggleRevisit').click();
      else if (k === 'v') $('btnOpenVideo').click();
      else if (k === 's') $('btnTogglePad').click();
      else if (k === 'g') $('btnToggleFormulas').click();
      else if (k === 'i') $('btnCardMode').click();
      else if (k === 'z') $('btnToggleZen').click();
      else if (e.key === '+' || e.key === '=') $('btnZoomIn').click();
      else if (e.key === '-') $('btnZoomOut').click();
    });
  }

  /* === Init === */
  function init() {
    document.documentElement.setAttribute('data-theme', prefs.theme || 'obsidian');
    applyCardStyle();
    renderFocusClock();
    bindEvents();
    showView('dashboard');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
