/* =========================================================
   ADVANCED STUDIO v2 — Interactive JEE Advanced CBT Engine
   Isolated localStorage: adv_studio_v2
   ========================================================= */
(() => {
  'use strict';

  const STORE_KEY = 'adv_studio_v2';
  const DATA_FALLBACK = window.ADV_DATA || { papers: [] };
  const Q_BANK = window.ADV_QUESTIONS || null;
  const QUESTIONS = (Q_BANK && Array.isArray(Q_BANK.questions)) ? Q_BANK.questions : [];
  const HAS_SLICES = QUESTIONS.length > 0;

  const $ = (id) => document.getElementById(id);

  // =========================================================
  // INDEXES & HELPERS
  // =========================================================
  const qById = new Map();
  QUESTIONS.forEach((q) => qById.set(q.id, q));

  const subjOrder = ['Physics', 'Chemistry', 'Maths'];
  const diffOrder = ['doable', 'mod', 'hard'];
  const diffLabel = { doable: 'DOABLE', mod: 'MOD', hard: 'HARD' };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  function toast(msg, tone = '') {
    const wrap = $('toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  function normLetters(str) {
    return Array.from(new Set(
      String(str || '').toUpperCase().replace(/[^A-D]/g, '').split('')
    )).sort();
  }

  function hasValidKey(q) {
    if (!q) return false;
    if (q.hasKey === false) return false;
    return String(q.ans == null ? '' : q.ans).trim().length > 0;
  }

  function effectiveMode(q) {
    if (!hasValidKey(q)) return 'self';
    const t = String(q.type || 'single').toLowerCase();
    if (t === 'num') return 'num';
    if (t === 'multi') return 'multi';
    if (t === 'match') {
      const raw = String(q.ans || '').trim().toUpperCase();
      if (/^[A-D]$/.test(raw)) return 'single';
      if (/^[A-D](\s*,\s*[A-D])+$/i.test(raw)) return 'multi';
      if (/^-?\d+(\.\d+)?$/.test(raw)) return 'num';
      if (raw.includes(':')) return 'matrix';
      return 'self';
    }
    return 'single';
  }

  function maxMarksFor(q) {
    const m = effectiveMode(q);
    return m === 'single' ? 3 : 4;
  }

  function typeBadgeText(q) {
    const t = String(q.type || 'single').toLowerCase();
    const m = effectiveMode(q);
    if (!hasValidKey(q)) return `${t.toUpperCase()} · SELF-GRADE`;
    if (m === 'multi') return 'MULTI +4 / −2';
    if (m === 'num') return 'NUM +4 / 0';
    if (t === 'match') return m === 'single' ? 'MATCH +3 / −1' : 'MATCH +4';
    return 'SINGLE +3 / −1';
  }

  // =========================================================
  // STATE (isolated adv_studio_v2)
  // =========================================================
  function defaultState() {
    return {
      version: 2,
      attempts: {},   // { [id]: { status, marks, maxMarks, picked, tries, firstTryWrong, timeSec, confidence, selfGraded, firstTryCorrect, date, ts } }
      overrides: {},  // { [id]: 'doable'|'mod'|'hard' }
      bookmarks: {},  // { [id]: true }
      revisit: {},    // { [id]: true }
      notes: {},      // { [id]: string }
      mistakes: {},   // { [id]: { date, ts, picked, marks } }
      paperDone: {},  // { [subjId]: true }
      prefs: {
        invert: false,
        zoom: 100,
        mute: false,
        strictMode: false
      }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const base = defaultState();
      return {
        version: 2,
        attempts: parsed.attempts || {},
        overrides: parsed.overrides || {},
        bookmarks: parsed.bookmarks || {},
        revisit: parsed.revisit || {},
        notes: parsed.notes || {},
        mistakes: parsed.mistakes || {},
        paperDone: parsed.paperDone || {},
        prefs: Object.assign(base.prefs, parsed.prefs || {})
      };
    } catch {
      return defaultState();
    }
  }

  let state = loadState();
  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {}
  }

  function getDiff(q) {
    const ov = state.overrides[q.id];
    if (ov === 'doable' || ov === 'mod' || ov === 'hard') return ov;
    if (q.difficulty === 'doable' || q.difficulty === 'mod' || q.difficulty === 'hard') return q.difficulty;
    return 'mod';
  }

  function cycleDiff(q) {
    const cur = getDiff(q);
    const next = diffOrder[(diffOrder.indexOf(cur) + 1) % diffOrder.length];
    state.overrides[q.id] = next;
    saveState();
    return next;
  }

  // =========================================================
  // WEB AUDIO SFX (zero-dep, subtle & tasteful)
  // =========================================================
  let audioCtx = null;
  function getAC() {
    if (state.prefs.mute) return null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, gainPeak, type = 'sine', delay = 0, freqEnd = null) {
    const ctx = getAC();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd != null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  const sfx = {
    key: () => tone(520, 0.04, 0.035, 'triangle', 0, 320),
    nav: () => tone(380, 0.035, 0.025, 'sine', 0, 460),
    correct: () => {
      tone(523.25, 0.19, 0.08, 'sine', 0);
      tone(783.99, 0.28, 0.075, 'sine', 0.07);
    },
    partial: () => {
      tone(659.25, 0.22, 0.065, 'sine', 0);
    },
    retry: () => {
      tone(185, 0.14, 0.085, 'sine', 0, 120);
    },
    wrong: () => {
      tone(138, 0.22, 0.085, 'triangle', 0, 74);
    }
  };

  // =========================================================
  // RUNTIME UI STATE
  // =========================================================
  let currentView = 'dash'; // dash | arena | vault | saved | analytics | full
  let dashSubj = 'All';
  let dashDiff = 'all';
  let savedTab = 'bookmarked';
  let chSort = 'roi';

  // Active CBT Session
  let session = null; // { title, queue: [qId], idx, palFilter, solOpen, scratchOpen, startTs, sessionIds: Set, pendingDraft: { [qId]: { single, multi, num, conf } } }
  let qTimerId = null;
  let qElapsed = 0;
  let qTimerRunning = false;

  // Full Papers fallback viewer state
  let fullSubjFilter = 'All';
  let activeFullSubj = null;
  let fullSolOpen = false;
  let fullZoom = 100;
  let fullPeekQ = null;

  // Scratchpad state
  let scTool = 'pen'; // pen | eraser
  let scColor = '#f59e0b';
  let scWidth = 2;
  let scDrawing = false;
  let scStrokes = []; // per current question
  let scActiveStroke = null;
  let scByQ = new Map(); // in-memory per Q scratchpad strokes

  // Lightbox
  let lbZoomed = false;

  // =========================================================
  // MARKING ENGINE
  // =========================================================
  function evalNumerical(userStr, ansStr) {
    const clean = (s) => String(s || '').trim().replace(/,/g, '').replace(/−/g, '-');
    const uRaw = clean(userStr);
    const aRaw = clean(ansStr);
    if (!uRaw) return null;
    const uVal = Number(uRaw);
    if (!Number.isFinite(uVal)) return null;

    // Range format: "2.4-2.6" or "2.4 to 2.6" or "2.4..2.6"
    const rangeMatch = aRaw.match(/^(-?\d+(?:\.\d+)?)\s*(?:to|\.\.|-|–)\s*(-?\d+(?:\.\d+)?)$/i);
    if (rangeMatch) {
      const lo = Math.min(Number(rangeMatch[1]), Number(rangeMatch[2]));
      const hi = Math.max(Number(rangeMatch[1]), Number(rangeMatch[2]));
      return uVal >= lo - 1e-6 && uVal <= hi + 1e-6;
    }

    // Multiple accepted values separated by OR / /
    const parts = aRaw.split(/\s*(?:or|\/)\s*/i).map((p) => Number(p)).filter(Number.isFinite);
    if (!parts.length) {
      const aVal = Number(aRaw);
      if (!Number.isFinite(aVal)) return uRaw.toLowerCase() === aRaw.toLowerCase();
      parts.push(aVal);
    }
    return parts.some((target) => {
      const tol = Math.max(0.02, Math.abs(target) * 0.008);
      return Math.abs(uVal - target) <= tol;
    });
  }

  function gradeMulti(pickedArr, ansStr) {
    const C = normLetters(ansStr);
    const P = Array.from(new Set(pickedArr)).sort();
    if (!P.length) return { status: 'skipped', marks: 0, maxMarks: 4 };
    const hasWrong = P.some((x) => !C.includes(x));
    if (hasWrong) return { status: 'wrong', marks: -2, maxMarks: 4 };
    if (P.length === C.length) return { status: 'solved', marks: 4, maxMarks: 4 };
    if (C.length === 4 && P.length === 3) return { status: 'partial', marks: 3, maxMarks: 4 };
    if (C.length >= 3 && P.length >= 2) return { status: 'partial', marks: 2, maxMarks: 4 };
    return { status: 'partial', marks: 1, maxMarks: 4 };
  }

  function gradeQuestion(q, rawPick) {
    const mode = effectiveMode(q);
    if (mode === 'single') {
      const target = normLetters(q.ans)[0] || String(q.ans || '').trim().toUpperCase();
      const pick = String(rawPick || '').toUpperCase();
      if (pick === target) return { status: 'solved', marks: 3, maxMarks: 3 };
      return { status: 'wrong', marks: -1, maxMarks: 3 };
    }
    if (mode === 'multi') {
      return gradeMulti(rawPick, q.ans);
    }
    if (mode === 'num') {
      const ok = evalNumerical(rawPick, q.ans);
      if (ok === true) return { status: 'solved', marks: 4, maxMarks: 4 };
      return { status: 'wrong', marks: 0, maxMarks: 4 };
    }
    return null;
  }

  // =========================================================
  // GLOBAL PREFS & TOPBAR SYNC
  // =========================================================
  function applyCardTone() {
    document.body.classList.toggle('tone-dark-cards', !!state.prefs.invert);
    $('btnCardTone').textContent = state.prefs.invert ? 'Soft Dark' : 'Paper';
  }

  function applyMuteUI() {
    const btn = $('btnMuteToggle');
    btn.classList.toggle('muted', !!state.prefs.mute);
    $('muteGlyph').textContent = state.prefs.mute ? 'MUTE' : 'SFX';
  }

  function applyAttemptModeUI() {
    const strict = !!state.prefs.strictMode;
    const hudBtn = $('btnAttemptMode');
    hudBtn.textContent = strict ? 'Strict Adv' : '2-Try';
    hudBtn.classList.toggle('strict', strict);

    const anBtn = $('btnAnAttemptMode');
    if (anBtn) {
      anBtn.textContent = strict ? 'Strict Adv Mode' : 'Practice 2-Try';
      anBtn.classList.toggle('strict', strict);
    }
  }

  function applyZoom() {
    const z = Math.min(180, Math.max(60, state.prefs.zoom || 100));
    state.prefs.zoom = z;
    document.documentElement.style.setProperty('--zoom', String(z));
    $('zoomLbl').textContent = `${z}%`;
  }

  function applyFsZoom() {
    document.documentElement.style.setProperty('--fs-zoom', String(fullZoom));
    $('fsZoomLbl').textContent = `${fullZoom}%`;
  }

  function getMistakeIds() {
    return Object.keys(state.mistakes).filter((id) => qById.has(id));
  }

  function getSavedCount() {
    const set = new Set([
      ...Object.keys(state.bookmarks).filter((id) => state.bookmarks[id] && qById.has(id)),
      ...Object.keys(state.revisit).filter((id) => state.revisit[id] && qById.has(id))
    ]);
    return set.size;
  }

  function updateNavBadges() {
    const mCnt = getMistakeIds().length;
    const sCnt = getSavedCount();
    const mb = $('navMistakeBadge');
    mb.textContent = String(mCnt);
    mb.classList.toggle('hidden', mCnt === 0);
    const sb = $('navSavedBadge');
    sb.textContent = String(sCnt);
    sb.classList.toggle('hidden', sCnt === 0);
    $('drillMistakeCount').textContent = String(mCnt);
    $('drillSavedCount').textContent = String(sCnt);
  }

  // =========================================================
  // VIEW SWITCHING
  // =========================================================
  function switchView(view) {
    if (currentView === 'arena' && view !== 'arena') {
      flushCurrentQTime();
      stopQTimer();
      closeScratchpad();
      closePaletteMobile();
    }
    currentView = view;

    const views = {
      dash: $('viewDash'),
      arena: $('viewArena'),
      vault: $('viewVault'),
      saved: $('viewSaved'),
      analytics: $('viewAnalytics'),
      full: $('viewFull')
    };
    Object.entries(views).forEach(([k, el]) => {
      if (el) el.classList.toggle('hidden', k !== view);
    });

    document.querySelectorAll('#mainNav .nav-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });

    const inArena = view === 'arena';
    $('arenaHud').classList.toggle('hidden', !inArena);
    $('btnBackDash').classList.toggle('hidden', !inArena);
    $('mainNav').classList.toggle('hidden', inArena);
    $('crossAppLinks').classList.toggle('hidden', inArena);

    updateNavBadges();

    if (view === 'dash') renderDash();
    else if (view === 'vault') renderVault();
    else if (view === 'saved') renderSaved();
    else if (view === 'analytics') renderAnalytics();
    else if (view === 'full') renderFullPapers();
  }

  // =========================================================
  // ANALYTICS / STATS COMPUTATION
  // =========================================================
  function computeGlobalStats(list = QUESTIONS) {
    let doable = 0;
    let solved = 0;
    let partial = 0;
    let wrong = 0;
    let attempted = 0;
    let totalMarks = 0;
    let totalTimeSec = 0;
    let gradedAttempted = 0;

    for (const q of list) {
      if (getDiff(q) === 'doable') doable++;
      const a = state.attempts[q.id];
      if (!a || a.status === 'skipped' || !a.status) continue;
      attempted++;
      totalTimeSec += (a.timeSec || 0);
      totalMarks += (a.marks || 0);
      if (a.status === 'solved') solved++;
      else if (a.status === 'partial') partial++;
      else if (a.status === 'wrong') wrong++;
      gradedAttempted++;
    }

    const accuracy = gradedAttempted > 0 ? ((solved + partial * 0.5) / gradedAttempted) * 100 : null;
    const avgTime = attempted > 0 ? totalTimeSec / attempted : null;
    const roi = totalTimeSec > 0 ? totalMarks / (totalTimeSec / 60) : 0;

    return {
      total: list.length,
      doable,
      solved,
      partial,
      wrong,
      attempted,
      totalMarks,
      totalTimeSec,
      accuracy,
      avgTime,
      roi
    };
  }

  // =========================================================
  // VIEW 1: COMMAND DASHBOARD
  // =========================================================
  function renderDash() {
    $('fallbackBanner').classList.toggle('hidden', HAS_SLICES);

    const st = computeGlobalStats();
    $('statTotalQs').textContent = HAS_SLICES ? String(st.total) : String(countFallbackPages());
    $('statDoableQs').textContent = HAS_SLICES ? String(st.doable) : String(countFallbackDoable());
    $('statSolvedQs').textContent = `${st.solved + st.partial}`;
    $('statAccuracy').textContent = st.accuracy == null ? '—' : `${st.accuracy.toFixed(0)}%`;
    $('statAvgTime').textContent = st.avgTime == null ? '—' : fmtTime(st.avgTime);
    $('statRoi').textContent = st.roi.toFixed(2);

    renderStrategyStrip();

    document.querySelectorAll('#dashSubjFilters .f-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.subj === dashSubj);
    });
    document.querySelectorAll('#dashDiffFilters .f-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.diff === dashDiff);
    });

    renderPaperCards();
  }

  function countFallbackPages() {
    let n = 0;
    for (const p of (DATA_FALLBACK.papers || [])) {
      for (const s of (p.subjects || [])) n += (s.qMeta || []).length || (s.qPages || []).length;
    }
    return n;
  }
  function countFallbackDoable() {
    let n = 0;
    for (const p of (DATA_FALLBACK.papers || [])) {
      for (const s of (p.subjects || [])) {
        for (const qm of (s.qMeta || [])) if (qm.tag === 'doable') n++;
      }
    }
    return n;
  }

  function renderStrategyStrip() {
    const strip = $('strategyStrip');
    if (!HAS_SLICES) {
      strip.innerHTML = `
        <div class="strat-left">
          <span class="strat-tag">FALLBACK MODE</span>
          <span class="strat-text">Full PDF sheets available for all <strong>6 Papers · PCM</strong>.</span>
        </div>
        <button type="button" class="strat-go" id="btnStratGoFallback">Open Full Papers →</button>`;
      const b = $('btnStratGoFallback');
      if (b) b.onclick = () => switchView('full');
      return;
    }

    const buckets = [];
    for (let p = 1; p <= 6; p++) {
      for (const s of subjOrder) {
        const list = QUESTIONS.filter((q) => Number(q.paper) === p && q.subject === s);
        if (!list.length) continue;
        const unseen = list.filter((q) => !state.attempts[q.id] || state.attempts[q.id].status === 'skipped');
        const doableAll = list.filter((q) => getDiff(q) === 'doable').length;
        const doableUnseen = unseen.filter((q) => getDiff(q) === 'doable').length;
        const density = unseen.length ? (doableUnseen / unseen.length) : 0;
        buckets.push({ p, s, total: list.length, unseen: unseen.length, doableAll, doableUnseen, density });
      }
    }
    buckets.sort((a, b) => (b.density - a.density) || (b.doableUnseen - a.doableUnseen));
    const best = buckets[0];
    const totalDoableUnseen = QUESTIONS.filter((q) => getDiff(q) === 'doable' && (!state.attempts[q.id] || state.attempts[q.id].status === 'skipped')).length;

    if (!best) {
      strip.innerHTML = `<div class="strat-left"><span class="strat-tag">STRATEGY</span><span class="strat-text">No questions loaded yet.</span></div>`;
      return;
    }
    const runner = buckets[1];
    strip.innerHTML = `
      <div class="strat-left">
        <span class="strat-tag">HIGHEST DOABLE DENSITY</span>
        <span class="strat-text">
          <strong>Paper ${best.p} · ${best.s}</strong>
          — ${best.doableUnseen} unseen doable (${Math.round(best.density * 100)}%)
        </span>
        <span class="strat-meta">
          ${runner ? `Next: P${runner.p} ${runner.s} (${Math.round(runner.density * 100)}%) · ` : ''}${totalDoableUnseen} doable remaining overall
        </span>
      </div>
      <button type="button" class="strat-go" id="btnStratLaunch">Launch P${best.p} ${best.s} →</button>`;
    const btn = $('btnStratLaunch');
    if (btn) {
      btn.onclick = () => launchPaperSubject(best.p, best.s, 'doable');
    }
  }

  function renderPaperCards() {
    const grid = $('papersGrid');
    const paperNums = [1, 2, 3, 4, 5, 6];

    if (!HAS_SLICES) {
      // Fallback cards straight from ADV_DATA
      grid.innerHTML = (DATA_FALLBACK.papers || []).map((p) => {
        const list = (p.subjects || []).filter((s) => dashSubj === 'All' || s.subject === dashSubj);
        if (!list.length) return '';
        return `
          <article class="paper-card">
            <div class="pc-head">
              <div class="pc-title-wrap">
                <span class="pc-title">Paper ${p.paper}</span>
                <span class="pc-pct">PDF Archive</span>
              </div>
              <span class="pc-qcnt">${list.reduce((a, s) => a + s.qPages.length, 0)} sheets</span>
            </div>
            <div class="subj-rows">
              ${list.map((s) => {
                const qm = s.qMeta || [];
                const d = qm.filter((x) => x.tag === 'doable').length;
                const m = qm.filter((x) => x.tag === 'mod').length;
                const h = qm.filter((x) => x.tag === 'hard').length;
                const tot = Math.max(1, d + m + h);
                return `
                  <button type="button" class="subj-row" data-fallback-open="${esc(s.id)}">
                    <div class="sr-top">
                      <div class="sr-left">
                        <span class="sr-dot ${esc(s.subject)}"></span>
                        <span class="sr-name">${esc(s.subject)}</span>
                        <span class="sr-counts"><span class="c-d">${d}D</span> · <span class="c-m">${m}M</span> · <span class="c-h">${h}H</span></span>
                      </div>
                      <div class="sr-right">
                        <span class="sr-pct">${state.paperDone[s.id] ? 'DONE' : `${s.qPages.length}p`}</span>
                        <span class="sr-go">→</span>
                      </div>
                    </div>
                    <div class="hairline-bar">
                      <span class="hb-d" style="width:${(d / tot) * 100}%"></span>
                      <span class="hb-m" style="width:${(m / tot) * 100}%"></span>
                      <span class="hb-h" style="width:${(h / tot) * 100}%"></span>
                    </div>
                  </button>`;
              }).join('')}
            </div>
          </article>`;
      }).join('');
      grid.querySelectorAll('[data-fallback-open]').forEach((b) => {
        b.onclick = () => { switchView('full'); openFullSheet(b.dataset.fallbackOpen); };
      });
      return;
    }

    grid.innerHTML = paperNums.map((pNum) => {
      const pAll = QUESTIONS.filter((q) => Number(q.paper) === pNum);
      const pFiltered = pAll.filter((q) =>
        (dashSubj === 'All' || q.subject === dashSubj) &&
        (dashDiff === 'all' || getDiff(q) === dashDiff)
      );
      if (!pFiltered.length) return '';

      const pDone = pAll.filter((q) => {
        const a = state.attempts[q.id];
        return a && (a.status === 'solved' || a.status === 'partial' || a.status === 'wrong');
      }).length;
      const pPct = pAll.length ? Math.round((pDone / pAll.length) * 100) : 0;

      const rowsHtml = subjOrder
        .filter((s) => dashSubj === 'All' || s === dashSubj)
        .map((s) => {
          const list = pAll.filter((q) => q.subject === s);
          if (!list.length) return '';
          const filt = list.filter((q) => dashDiff === 'all' || getDiff(q) === dashDiff);
          if (!filt.length && dashDiff !== 'all') return '';

          const d = list.filter((q) => getDiff(q) === 'doable').length;
          const m = list.filter((q) => getDiff(q) === 'mod').length;
          const h = list.filter((q) => getDiff(q) === 'hard').length;
          const tot = Math.max(1, list.length);
          const done = list.filter((q) => {
            const a = state.attempts[q.id];
            return a && a.status && a.status !== 'skipped';
          }).length;
          const pct = Math.round((done / tot) * 100);

          return `
            <button type="button" class="subj-row" data-paper="${pNum}" data-subj="${s}">
              <div class="sr-top">
                <div class="sr-left">
                  <span class="sr-dot ${s}"></span>
                  <span class="sr-name">${s}</span>
                  <span class="sr-counts"><span class="c-d">${d}D</span> · <span class="c-m">${m}M</span> · <span class="c-h">${h}H</span></span>
                </div>
                <div class="sr-right">
                  <span class="sr-pct">${done}/${list.length} · ${pct}%</span>
                  <span class="sr-go">→</span>
                </div>
              </div>
              <div class="hairline-bar" title="${d} doable · ${m} mod · ${h} hard">
                <span class="hb-d" style="width:${(d / tot) * 100}%"></span>
                <span class="hb-m" style="width:${(m / tot) * 100}%"></span>
                <span class="hb-h" style="width:${(h / tot) * 100}%"></span>
              </div>
              <div class="prog-hairline" title="${pct}% attempted"><span style="width:${pct}%"></span></div>
            </button>`;
        }).join('');

      return `
        <article class="paper-card">
          <div class="pc-head">
            <div class="pc-title-wrap">
              <span class="pc-title">Paper ${pNum}</span>
              <span class="pc-pct">${pPct}% done</span>
            </div>
            <div class="pc-head-right">
              <span class="pc-qcnt">${pFiltered.length} Qs</span>
              <button type="button" class="pc-launch-all" data-launch-paper="${pNum}">All P${pNum} →</button>
            </div>
          </div>
          <div class="subj-rows">${rowsHtml}</div>
        </article>`;
    }).join('');

    grid.querySelectorAll('.subj-row[data-paper]').forEach((btn) => {
      btn.onclick = () => launchPaperSubject(Number(btn.dataset.paper), btn.dataset.subj, dashDiff);
    });
    grid.querySelectorAll('[data-launch-paper]').forEach((btn) => {
      btn.onclick = () => {
        const p = Number(btn.dataset.launchPaper);
        const list = QUESTIONS
          .filter((q) => Number(q.paper) === p && (dashSubj === 'All' || q.subject === dashSubj) && (dashDiff === 'all' || getDiff(q) === dashDiff))
          .sort((a, b) => subjOrder.indexOf(a.subject) - subjOrder.indexOf(b.subject) || (a.qNum || 0) - (b.qNum || 0));
        startSession(`Paper ${p}${dashSubj !== 'All' ? ` · ${dashSubj}` : ''}`, list.map((q) => q.id));
      };
    });
  }

  function launchPaperSubject(paper, subject, palFilter = 'all') {
    const list = QUESTIONS
      .filter((q) => Number(q.paper) === paper && q.subject === subject)
      .sort((a, b) => (a.qNum || 0) - (b.qNum || 0));
    if (!list.length) { toast('No questions found for this set', 'warn'); return; }
    startSession(`Paper ${paper} · ${subject}`, list.map((q) => q.id), palFilter || 'all');
  }

  // =========================================================
  // VIEW 2: INTERACTIVE CBT ARENA
  // =========================================================
  function startSession(title, ids, palFilter = 'all', startId = null) {
    const valid = ids.filter((id) => qById.has(id));
    if (!valid.length) {
      toast('No questions in this drill yet', 'warn');
      return;
    }
    const startIdx = startId ? Math.max(0, valid.indexOf(startId)) : 0;
    session = {
      title,
      queue: valid,
      idx: startIdx,
      palFilter: ['all', 'doable', 'mod', 'hard', 'unseen'].includes(palFilter) ? palFilter : 'all',
      solOpen: false,
      scratchOpen: false,
      startTs: Date.now(),
      sessionIds: new Set(valid),
      sessionMistakes: new Set(),
      drafts: {}
    };
    switchView('arena');
    applyAttemptModeUI();
    applyZoom();
    renderArenaQuestion();
  }

  function currentQ() {
    if (!session) return null;
    return qById.get(session.queue[session.idx]) || null;
  }

  function getDraft(q) {
    if (!session.drafts[q.id]) {
      const a = state.attempts[q.id];
      session.drafts[q.id] = {
        single: '',
        multi: [],
        num: '',
        conf: (a && a.confidence) || ''
      };
    }
    return session.drafts[q.id];
  }

  // Timer
  function startQTimer() {
    stopQTimer();
    const q = currentQ();
    if (!q) return;
    const a = state.attempts[q.id];
    qElapsed = (a && a.timeSec) || 0;
    qTimerRunning = true;
    $('btnTimerToggle').textContent = 'Pause';
    paintTimer();
    qTimerId = setInterval(() => {
      if (!qTimerRunning || currentView !== 'arena') return;
      qElapsed++;
      paintTimer();
    }, 1000);
  }

  function stopQTimer() {
    if (qTimerId) { clearInterval(qTimerId); qTimerId = null; }
    qTimerRunning = false;
  }

  function paintTimer() {
    const chip = $('qTimerChip');
    chip.textContent = fmtTime(qElapsed);
    chip.classList.toggle('warn', qElapsed >= 120 && qElapsed < 240);
    chip.classList.toggle('crit', qElapsed >= 240);
  }

  function flushCurrentQTime() {
    const q = currentQ();
    if (!q) return;
    if (!state.attempts[q.id]) {
      if (qElapsed > 0) {
        state.attempts[q.id] = {
          status: '', marks: 0, maxMarks: maxMarksFor(q), picked: '',
          tries: 0, firstTryWrong: [], timeSec: qElapsed,
          confidence: (session && session.drafts[q.id] && session.drafts[q.id].conf) || '',
          selfGraded: false, firstTryCorrect: false, date: todayStr(), ts: Date.now()
        };
        saveState();
      }
    } else if (qElapsed > (state.attempts[q.id].timeSec || 0)) {
      state.attempts[q.id].timeSec = qElapsed;
      saveState();
    }
  }

  // Navigate to index
  function goToIdx(newIdx) {
    if (!session) return;
    if (newIdx < 0 || newIdx >= session.queue.length) return;
    flushCurrentQTime();
    saveScratchForCurrent();
    session.idx = newIdx;
    session.solOpen = false;
    sfx.nav();
    renderArenaQuestion();
  }

  function renderArenaQuestion() {
    const q = currentQ();
    if (!q) return;

    $('arenaTitle').textContent = session.title;
    $('arenaProgress').textContent = `${session.idx + 1} / ${session.queue.length}`;

    // Meta bar
    const qNumPad = String(q.qNum || (session.idx + 1)).padStart(2, '0');
    $('qMetaId').textContent = `P${q.paper} · ${q.subject} · Q${qNumPad}`;
    $('qMetaType').textContent = typeBadgeText(q);
    $('qMetaChapter').textContent = q.chapter || q.section || 'General';
    $('qMetaChapter').title = q.chapter || q.section || '';

    const diff = getDiff(q);
    const db = $('btnCycleDoab');
    db.textContent = diffLabel[diff];
    db.className = `doab-btn ${diff}`;
    $('qMetaRoi').textContent = q.roiScore != null ? `ROI ${q.roiScore}` : '';

    // Bookmarks / Revisit buttons
    $('btnBookmark').textContent = state.bookmarks[q.id] ? '★' : '☆';
    $('btnBookmark').classList.toggle('active', !!state.bookmarks[q.id]);
    $('btnRevisit').classList.toggle('active', !!state.revisit[q.id]);

    // Question slices (with automatic fullQPage fallback!)
    renderQuestionImages(q);

    // Note input
    $('qNoteInput').value = state.notes[q.id] || '';

    // Solution drawer sync
    syncSolDrawer(q);

    // Grading console
    renderAnswerConsole(q);

    // Prev/Next buttons
    $('btnPrevQ').disabled = session.idx <= 0;
    $('btnNextQ').disabled = session.idx >= session.queue.length - 1;

    // Palette
    renderPalette();

    // Scratchpad reload for this Q
    loadScratchForCurrent();

    // Scroll top
    $('qCanvasScroll').scrollTop = 0;

    // Timer
    startQTimer();
  }

  function renderQuestionImages(q) {
    const stack = $('qImgStack');
    const imgs = Array.isArray(q.qImgs) && q.qImgs.length ? q.qImgs : (q.fullQPage ? [q.fullQPage] : []);
    if (!imgs.length) {
      stack.innerHTML = `<div class="empty-slice">No question image available for ${esc(q.id)}.<br/>Try <strong>Full (F)</strong> or check preview: ${esc(q.preview || '')}</div>`;
      return;
    }
    stack.innerHTML = imgs.map((src, i) => `
      <div class="slice-card" data-lb-src="${esc(src)}" data-lb-cap="P${q.paper} ${esc(q.subject)} Q${q.qNum || ''} · Slice ${i + 1}">
        <img src="${esc(src)}" alt="Question P${q.paper} ${esc(q.subject)} Q${q.qNum || ''}" loading="eager" data-fallback-src="${esc(q.fullQPage || '')}" />
        <div class="slice-cap">
          <span>P${q.paper} · ${esc(q.subject)} · Q${String(q.qNum || '').padStart(2, '0')}</span>
          <span>${imgs.length > 1 ? `Part ${i + 1}/${imgs.length} · ` : ''}Click to zoom</span>
        </div>
      </div>`).join('');

    stack.querySelectorAll('img').forEach((im) => {
      im.onerror = () => {
        const fb = im.dataset.fallbackSrc;
        if (fb && im.getAttribute('src') !== fb) {
          im.setAttribute('src', fb);
          im.closest('.slice-card').dataset.lbSrc = fb;
        }
      };
    });
    stack.querySelectorAll('.slice-card').forEach((card) => {
      card.onclick = () => openLightbox(card.dataset.lbSrc, card.dataset.lbCap);
    });
  }

  function renderAnswerConsole(q) {
    const a = state.attempts[q.id];
    const finalized = a && (a.status === 'solved' || a.status === 'partial' || a.status === 'wrong');
    const mode = effectiveMode(q);
    const draft = getDraft(q);

    // Confidence row
    const curConf = finalized ? (a.confidence || draft.conf) : draft.conf;
    document.querySelectorAll('#confRow .conf-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.conf === curConf);
    });

    // Rule hint
    const rule = $('attemptRuleHint');
    if (mode === 'self') rule.textContent = 'Self-Grade Mode · Open Solution (S)';
    else if (mode === 'matrix') rule.textContent = 'Matrix Match · Reveal Key & Self-Grade (+4 / 0)';
    else if (state.prefs.strictMode) rule.textContent = 'Strict Adv · 1 Attempt';
    else rule.textContent = `Practice 2-Try${a && a.tries === 1 && !finalized ? ' · 1/2 Used' : ''}`;

    const zone = $('acInputZone');
    const selfBar = $('selfGradeBar');
    const fb = $('acFeedback');

    // Reset visibility
    selfBar.classList.add('hidden');
    fb.classList.add('hidden');
    fb.className = 'ac-feedback hidden';

    if (mode === 'matrix') {
      const revealed = finalized || !!draft.mxRevealed || !!(session && session.solOpen);
      const pairs = String(q.ans || '').split(';').map((s) => s.trim()).filter(Boolean);
      if (revealed) {
        zone.innerHTML = `
          <div class="matrix-bar">
            <div class="matrix-chips">
              ${pairs.map((p) => {
                const idx = p.indexOf(':');
                if (idx < 0) return `<span class="mx-chip">${esc(p)}</span>`;
                return `<span class="mx-chip"><strong>${esc(p.slice(0, idx).trim())}</strong>→ ${esc(p.slice(idx + 1).trim())}</span>`;
              }).join('')}
            </div>
          </div>`;
      } else {
        zone.innerHTML = `
          <div class="mx-hidden-msg">
            <span>Solve matrix-match on paper, then reveal the official key to self-grade:</span>
            <button type="button" class="check-btn" id="btnRevealMatrix">Reveal Key</button>
          </div>`;
        const rb = $('btnRevealMatrix');
        if (rb) rb.onclick = () => { sfx.key(); draft.mxRevealed = true; renderAnswerConsole(q); };
      }
      selfBar.classList.remove('hidden');
      $('sgMsg').textContent = finalized
        ? `Self-graded: ${a.status === 'solved' ? 'Got It (+4)' : 'Missed (0)'}. You can update below:`
        : 'Score your match result:';
      if (finalized) showFeedback(q, a);
      return;
    }

    if (mode === 'self') {
      zone.innerHTML = '';
      selfBar.classList.remove('hidden');
      $('sgMsg').textContent = finalized
        ? `Self-graded: ${a.status === 'solved' ? 'Got It (+4)' : 'Missed (0)'}. You can update below:`
        : 'No parsed key — open Solution (S) and self-grade:';
      if (finalized) showFeedback(q, a);
      return;
    }

    if (mode === 'single') {
      const target = normLetters(q.ans)[0] || String(q.ans || '').trim().toUpperCase();
      const crossed = (a && Array.isArray(a.firstTryWrong)) ? a.firstTryWrong : [];
      zone.innerHTML = `
        <div class="opt-grid">
          ${['A', 'B', 'C', 'D'].map((opt) => {
            const cls = ['opt-btn'];
            if (finalized) {
              if (opt === target) cls.push('correct');
              else if (opt === a.picked) cls.push('wrong');
            } else {
              if (crossed.includes(opt)) cls.push('crossed');
              else if (draft.single === opt) cls.push('selected');
            }
            const dis = finalized || crossed.includes(opt);
            return `<button type="button" class="${cls.join(' ')}" data-opt="${opt}" ${dis ? 'disabled' : ''}>${opt}</button>`;
          }).join('')}
        </div>`;
      zone.querySelectorAll('.opt-btn').forEach((btn) => {
        btn.onclick = () => pickSingle(q, btn.dataset.opt);
      });
    } else if (mode === 'multi') {
      const C = normLetters(q.ans);
      const pickedArr = finalized ? normLetters(a.picked) : draft.multi;
      zone.innerHTML = `
        <div class="multi-wrap">
          <div class="opt-grid">
            ${['A', 'B', 'C', 'D'].map((opt) => {
              const cls = ['opt-btn'];
              const isPicked = pickedArr.includes(opt);
              const isKey = C.includes(opt);
              if (finalized) {
                if (isPicked && isKey) cls.push('correct');
                else if (isPicked && !isKey) cls.push('wrong');
                else if (!isPicked && isKey) cls.push('missed-key');
              } else if (isPicked) {
                cls.push('selected');
              }
              return `<button type="button" class="${cls.join(' ')}" data-mopt="${opt}" ${finalized ? 'disabled' : ''}>
                <span class="opt-check">${isPicked ? '✓' : ''}</span>${opt}
              </button>`;
            }).join('')}
          </div>
          <div class="multi-foot">
            <span class="multi-hint">Partial: +4 all · +3 (3/4) · +2 (2/3+) · +1 (1 right, 0 wrong) · −2 any wrong</span>
            <button type="button" class="check-btn" id="btnCheckMulti" ${finalized || !pickedArr.length ? 'disabled' : ''}>Check (Enter)</button>
          </div>
        </div>`;
      zone.querySelectorAll('[data-mopt]').forEach((btn) => {
        btn.onclick = () => toggleMultiOpt(q, btn.dataset.mopt);
      });
      const cm = $('btnCheckMulti');
      if (cm) cm.onclick = () => submitCurrentAnswer();
    } else if (mode === 'num') {
      const curVal = finalized ? (a.picked || '') : (draft.num || '');
      zone.innerHTML = `
        <div class="num-wrap">
          <div class="num-entry">
            <input type="text" inputmode="decimal" class="num-input" id="numAnsInput" value="${esc(curVal)}" placeholder="Enter numerical value…" ${finalized ? 'disabled' : ''} />
            <button type="button" class="check-btn" id="btnCheckNum" ${finalized ? 'disabled' : ''}>Check</button>
          </div>
          ${!finalized ? `
          <div class="num-keypad" id="numKeypad">
            ${['7','8','9','4','5','6','1','2','3','0','.','-'].map((k) => `<button type="button" class="kp-btn" data-kp="${k}">${k}</button>`).join('')}
            <button type="button" class="kp-btn wide" data-kp="bs">⌫</button>
            <button type="button" class="kp-btn wide" data-kp="clr">C</button>
          </div>` : ''}
        </div>`;
      const inp = $('numAnsInput');
      if (inp && !finalized) {
        inp.addEventListener('input', () => {
          draft.num = inp.value;
        });
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); submitCurrentAnswer(); }
        });
      }
      const cn = $('btnCheckNum');
      if (cn) cn.onclick = () => submitCurrentAnswer();
      const kp = $('numKeypad');
      if (kp) {
        kp.querySelectorAll('.kp-btn').forEach((b) => {
          b.onclick = () => {
            sfx.key();
            const k = b.dataset.kp;
            if (k === 'bs') draft.num = draft.num.slice(0, -1);
            else if (k === 'clr') draft.num = '';
            else draft.num += k;
            if (inp) inp.value = draft.num;
          };
        });
      }
    }

    if (finalized) showFeedback(q, a);
    else if (a && a.tries === 1 && !state.prefs.strictMode) {
      fb.className = 'ac-feedback retry';
      fb.classList.remove('hidden');
      fb.innerHTML = `<span class="fb-marks">1/2 · Not quite — Try again</span><span>${mode === 'single' ? 'Wrong option crossed out' : 'Re-check your work'}</span>`;
    }
  }

  function showFeedback(q, a) {
    const fb = $('acFeedback');
    const sign = a.marks > 0 ? `+${a.marks}` : `${a.marks}`;
    let cls = 'wrong';
    let label = 'MISSED';
    if (a.status === 'solved') { cls = 'correct'; label = a.tries === 2 ? 'CORRECT (2nd Try)' : 'CORRECT'; }
    else if (a.status === 'partial') { cls = 'partial'; label = 'PARTIAL CREDIT'; }
    const keyTxt = hasValidKey(q) ? `Key: ${esc(q.ans)}` : 'Self-Graded';
    const tryTxt = a.picked ? ` · You: ${esc(a.picked)}` : '';
    fb.className = `ac-feedback ${cls}`;
    fb.classList.remove('hidden');
    fb.innerHTML = `
      <span class="fb-marks">${label} · ${sign}</span>
      <span>${keyTxt}${tryTxt} · ${fmtTime(a.timeSec || 0)}</span>`;
  }

  function pickSingle(q, opt) {
    const a = state.attempts[q.id];
    if (a && (a.status === 'solved' || a.status === 'partial' || a.status === 'wrong')) return;
    if (a && Array.isArray(a.firstTryWrong) && a.firstTryWrong.includes(opt)) return;
    sfx.key();
    const draft = getDraft(q);
    draft.single = opt;
    submitSingle(q, opt);
  }

  function toggleMultiOpt(q, opt) {
    const a = state.attempts[q.id];
    if (a && (a.status === 'solved' || a.status === 'partial' || a.status === 'wrong')) return;
    sfx.key();
    const draft = getDraft(q);
    const idx = draft.multi.indexOf(opt);
    if (idx >= 0) draft.multi.splice(idx, 1);
    else draft.multi.push(opt);
    draft.multi.sort();
    renderAnswerConsole(q);
  }

  function ensureAttempt(q) {
    if (!state.attempts[q.id]) {
      state.attempts[q.id] = {
        status: '',
        marks: 0,
        maxMarks: maxMarksFor(q),
        picked: '',
        tries: 0,
        firstTryWrong: [],
        timeSec: qElapsed,
        confidence: getDraft(q).conf || '',
        selfGraded: false,
        firstTryCorrect: false,
        date: todayStr(),
        ts: Date.now()
      };
    }
    return state.attempts[q.id];
  }

  function finalizeAttempt(q, result, pickedStr, selfGraded = false) {
    const a = ensureAttempt(q);
    const wasFirstTry = (a.tries === 0);
    a.tries = Math.max(1, a.tries + 1);
    a.status = result.status;
    a.marks = result.marks;
    a.maxMarks = result.maxMarks;
    a.picked = pickedStr;
    a.timeSec = Math.max(1, qElapsed);
    a.confidence = getDraft(q).conf || a.confidence || '';
    a.selfGraded = selfGraded;
    a.firstTryCorrect = wasFirstTry && result.status === 'solved';
    a.date = todayStr();
    a.ts = Date.now();

    if (result.status === 'wrong') {
      state.mistakes[q.id] = { date: todayStr(), ts: Date.now(), picked: pickedStr, marks: result.marks };
      if (session) session.sessionMistakes.add(q.id);
      sfx.wrong();
    } else if (result.status === 'partial') {
      sfx.partial();
    } else if (result.status === 'solved') {
      if (state.mistakes[q.id]) {
        delete state.mistakes[q.id];
        toast('Cleared from Mistakes Vault', 'ok');
      }
      sfx.correct();
    }

    saveState();
    updateNavBadges();
    renderAnswerConsole(q);
    renderPalette();
    syncSolDrawer(q);
  }

  function submitSingle(q, opt) {
    const res = gradeQuestion(q, opt);
    if (!res) return;
    const a = ensureAttempt(q);
    if (res.status === 'wrong' && !state.prefs.strictMode && a.tries === 0) {
      a.tries = 1;
      if (!Array.isArray(a.firstTryWrong)) a.firstTryWrong = [];
      if (!a.firstTryWrong.includes(opt)) a.firstTryWrong.push(opt);
      a.timeSec = qElapsed;
      a.confidence = getDraft(q).conf || '';
      saveState();
      sfx.retry();
      renderAnswerConsole(q);
      return;
    }
    finalizeAttempt(q, res, opt, false);
  }

  function submitCurrentAnswer() {
    const q = currentQ();
    if (!q) return;
    const existing = state.attempts[q.id];
    if (existing && (existing.status === 'solved' || existing.status === 'partial' || existing.status === 'wrong')) return;

    const mode = effectiveMode(q);
    const draft = getDraft(q);

    if (mode === 'single') {
      if (!draft.single) { toast('Pick A–D first', 'warn'); return; }
      submitSingle(q, draft.single);
      return;
    }
    if (mode === 'multi') {
      if (!draft.multi.length) { toast('Select at least one option', 'warn'); return; }
      const res = gradeQuestion(q, draft.multi);
      const a = ensureAttempt(q);
      if (res.status === 'wrong' && !state.prefs.strictMode && a.tries === 0) {
        a.tries = 1;
        a.timeSec = qElapsed;
        a.confidence = draft.conf || '';
        saveState();
        sfx.retry();
        renderAnswerConsole(q);
        return;
      }
      finalizeAttempt(q, res, draft.multi.join(','), false);
      return;
    }
    if (mode === 'num') {
      const inp = $('numAnsInput');
      const val = (inp ? inp.value : draft.num).trim();
      draft.num = val;
      if (!val) { toast('Enter a numerical value', 'warn'); return; }
      const res = gradeQuestion(q, val);
      const a = ensureAttempt(q);
      if (res.status === 'wrong' && !state.prefs.strictMode && a.tries === 0) {
        a.tries = 1;
        a.timeSec = qElapsed;
        a.confidence = draft.conf || '';
        saveState();
        sfx.retry();
        renderAnswerConsole(q);
        return;
      }
      finalizeAttempt(q, res, val, false);
    }
  }

  function applySelfGrade(gotIt) {
    const q = currentQ();
    if (!q) return;
    const res = gotIt
      ? { status: 'solved', marks: 4, maxMarks: 4 }
      : { status: 'wrong', marks: 0, maxMarks: 4 };
    finalizeAttempt(q, res, gotIt ? 'Self: Got It' : 'Self: Missed', true);
    toast(gotIt ? 'Marked Got It (+4)' : 'Logged to Mistakes Vault', gotIt ? 'ok' : 'bad');
  }

  function skipCurrentQ() {
    const q = currentQ();
    if (!q) return;
    const a = ensureAttempt(q);
    if (!a.status) {
      a.status = 'skipped';
      a.timeSec = Math.max(a.timeSec || 0, qElapsed);
      saveState();
    }
    if (session.idx < session.queue.length - 1) goToIdx(session.idx + 1);
    else renderPalette();
  }

  // Palette
  function renderPalette() {
    if (!session) return;
    let sOk = 0, sBad = 0, sRev = 0, sUn = 0;
    for (const id of session.queue) {
      const a = state.attempts[id];
      if (state.revisit[id]) sRev++;
      if (!a || !a.status || a.status === 'skipped') sUn++;
      else if (a.status === 'solved' || a.status === 'partial') sOk++;
      else if (a.status === 'wrong') sBad++;
    }
    $('palStats').innerHTML = `
      <div class="ps-box ok"><div class="ps-num">${sOk}</div><div class="ps-lbl">OK</div></div>
      <div class="ps-box bad"><div class="ps-num">${sBad}</div><div class="ps-lbl">MISS</div></div>
      <div class="ps-box rev"><div class="ps-num">${sRev}</div><div class="ps-lbl">REV</div></div>
      <div class="ps-box"><div class="ps-num">${sUn}</div><div class="ps-lbl">LEFT</div></div>`;

    document.querySelectorAll('#palFilters .pf-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.pf === session.palFilter);
    });

    const grid = $('palGrid');
    const items = session.queue.map((id, i) => ({ id, i, q: qById.get(id) })).filter(({ id, q }) => {
      if (!q) return false;
      const f = session.palFilter;
      if (f === 'all') return true;
      if (f === 'unseen') {
        const a = state.attempts[id];
        return !a || !a.status || a.status === 'skipped';
      }
      return getDiff(q) === f;
    });

    if (!items.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--text-3);font-family:var(--mono);font-size:10.5px;padding:14px 0">None</div>`;
      return;
    }

    grid.innerHTML = items.map(({ id, i, q }) => {
      const a = state.attempts[id];
      const d = getDiff(q);
      const cls = ['pal-pill'];
      if (i === session.idx) cls.push('active');
      if (a && a.status) cls.push(a.status);
      if (state.revisit[id]) cls.push('revisit');
      const lbl = q.qNum != null ? q.qNum : (i + 1);
      return `<button type="button" class="${cls.join(' ')}" data-jump="${i}" title="P${q.paper} ${esc(q.subject)} Q${lbl} · ${d.toUpperCase()}">
        ${lbl}<span class="pal-dot ${d}"></span>
      </button>`;
    }).join('');

    grid.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.onclick = () => {
        goToIdx(Number(btn.dataset.jump));
        closePaletteMobile();
      };
    });
  }

  function openPaletteMobile() {
    $('arenaPalette').classList.add('open');
    $('palBackdrop').classList.remove('hidden');
  }
  function closePaletteMobile() {
    $('arenaPalette').classList.remove('open');
    $('palBackdrop').classList.add('hidden');
  }

  // Solution Drawer
  function syncSolDrawer(q) {
    const open = !!(session && session.solOpen);
    $('solDrawer').classList.toggle('hidden', !open);
    $('stageSplit').classList.toggle('sol-open', open);
    $('btnSolToggle').classList.toggle('active', open);
    $('btnSolToggle').textContent = open ? 'Hide Sol (S)' : 'Sol (S)';

    const noKey = !hasValidKey(q);
    const isSelfLike = noKey || effectiveMode(q) === 'matrix';
    $('solKeyChip').textContent = noKey ? 'Key: Unparsed' : `Key: ${q.ans}`;
    $('solSgInline').classList.toggle('hidden', !isSelfLike);

    if (!open) return;

    const stack = $('solImgStack');
    const imgs = Array.isArray(q.sImgs) && q.sImgs.length ? q.sImgs : (q.fullSPage ? [q.fullSPage] : []);
    if (!imgs.length) {
      stack.innerHTML = `<div class="empty-slice">No cropped solution slice for ${esc(q.id)}.<br/>Click <strong>Full Sheet</strong> above to check the original solution PDF page.</div>`;
      return;
    }
    stack.innerHTML = imgs.map((src, i) => `
      <div class="slice-card" data-lb-src="${esc(src)}" data-lb-cap="P${q.paper} ${esc(q.subject)} Q${q.qNum || ''} · Solution ${i + 1}">
        <img src="${esc(src)}" alt="Solution" loading="eager" data-fallback-src="${esc(q.fullSPage || '')}" />
        <div class="slice-cap">
          <span>Solution · P${q.paper} ${esc(q.subject)} Q${q.qNum || ''}</span>
          <span>Click to zoom</span>
        </div>
      </div>`).join('');

    stack.querySelectorAll('img').forEach((im) => {
      im.onerror = () => {
        const fb = im.dataset.fallbackSrc;
        if (fb && im.getAttribute('src') !== fb) {
          im.setAttribute('src', fb);
          im.closest('.slice-card').dataset.lbSrc = fb;
        }
      };
    });
    stack.querySelectorAll('.slice-card').forEach((card) => {
      card.onclick = () => openLightbox(card.dataset.lbSrc, card.dataset.lbCap);
    });
  }

  function toggleSolDrawer() {
    if (!session) return;
    session.solOpen = !session.solOpen;
    const q = currentQ();
    if (q) syncSolDrawer(q);
  }

  // =========================================================
  // SCRATCHPAD CANVAS (P)
  // =========================================================
  function resizeScratchCanvas() {
    const canvas = $('scratchCanvas');
    const ov = $('scratchOverlay');
    if (!canvas || ov.classList.contains('hidden')) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redrawScratch();
  }

  function redrawScratch() {
    const canvas = $('scratchCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of scStrokes) {
      if (!s.pts.length) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = s.width;
      if (s.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = s.color;
      }
      ctx.beginPath();
      ctx.moveTo(s.pts[0].x, s.pts[0].y);
      for (let i = 1; i < s.pts.length; i++) ctx.lineTo(s.pts[i].x, s.pts[i].y);
      ctx.stroke();
      ctx.restore();
    }
  }

  function saveScratchForCurrent() {
    const q = currentQ();
    if (q) scByQ.set(q.id, scStrokes.slice());
  }

  function loadScratchForCurrent() {
    const q = currentQ();
    scStrokes = q ? (scByQ.get(q.id) || []).slice() : [];
    if (session && session.scratchOpen) redrawScratch();
  }

  function openScratchpad() {
    if (!session) return;
    session.scratchOpen = true;
    $('scratchOverlay').classList.remove('hidden');
    $('btnScratchToggle').classList.add('active');
    requestAnimationFrame(resizeScratchCanvas);
  }

  function closeScratchpad() {
    if (session) session.scratchOpen = false;
    $('scratchOverlay').classList.add('hidden');
    $('btnScratchToggle').classList.remove('active');
  }

  function toggleScratchpad() {
    if (!session) return;
    if (session.scratchOpen) closeScratchpad();
    else openScratchpad();
  }

  function initScratchEvents() {
    const canvas = $('scratchCanvas');
    const getPt = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      scDrawing = true;
      scActiveStroke = {
        tool: scTool,
        color: scColor,
        width: scTool === 'eraser' ? Math.max(16, scWidth * 5) : scWidth,
        pts: [getPt(e)]
      };
      scStrokes.push(scActiveStroke);
      redrawScratch();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!scDrawing || !scActiveStroke) return;
      scActiveStroke.pts.push(getPt(e));
      redrawScratch();
    });
    const endDraw = () => {
      scDrawing = false;
      scActiveStroke = null;
      saveScratchForCurrent();
    };
    canvas.addEventListener('pointerup', endDraw);
    canvas.addEventListener('pointercancel', endDraw);

    $('btnScPen').onclick = () => {
      scTool = 'pen';
      $('btnScPen').classList.add('active');
      $('btnScEraser').classList.remove('active');
    };
    $('btnScEraser').onclick = () => {
      scTool = 'eraser';
      $('btnScEraser').classList.add('active');
      $('btnScPen').classList.remove('active');
    };
    document.querySelectorAll('.sc-swatch').forEach((sw) => {
      sw.onclick = () => {
        scTool = 'pen';
        scColor = sw.dataset.color;
        $('btnScPen').classList.add('active');
        $('btnScEraser').classList.remove('active');
        document.querySelectorAll('.sc-swatch').forEach((x) => x.classList.toggle('active', x === sw));
      };
    });
    $('btnScSize').onclick = () => {
      const sizes = [2, 4, 6];
      scWidth = sizes[(sizes.indexOf(scWidth) + 1) % sizes.length];
      $('btnScSize').textContent = `${scWidth}px`;
    };
    $('btnScUndo').onclick = () => { scStrokes.pop(); saveScratchForCurrent(); redrawScratch(); };
    $('btnScClear').onclick = () => { scStrokes = []; saveScratchForCurrent(); redrawScratch(); };
    $('btnScClose').onclick = closeScratchpad;

    window.addEventListener('resize', () => {
      if (session && session.scratchOpen) resizeScratchCanvas();
    });
  }

  // =========================================================
  // LIGHTBOX & FULL PAGE PEEK (F)
  // =========================================================
  function openLightbox(src, caption = 'Diagram') {
    if (!src) return;
    lbZoomed = false;
    $('lbImg').classList.remove('zoomed');
    $('lbImg').src = src;
    $('lbCaption').textContent = caption;
    $('btnLbZoom').textContent = '1.5×';
    $('lightboxModal').classList.remove('hidden');
    document.body.classList.add('modal-open');
  }
  function closeLightbox() {
    $('lightboxModal').classList.add('hidden');
    if (!anyModalOpen()) document.body.classList.remove('modal-open');
  }

  function openFullPeek(tab = 'q') {
    const q = currentQ();
    if (!q) return;
    fullPeekQ = q;
    $('fpTitle').textContent = `Full Sheet Peek · P${q.paper} ${q.subject} Q${q.qNum || ''}`;
    renderFullPeekTab(tab);
    $('fullPeekModal').classList.remove('hidden');
    document.body.classList.add('modal-open');
  }

  function renderFullPeekTab(tab) {
    if (!fullPeekQ) return;
    $('btnFpQ').classList.toggle('active', tab === 'q');
    $('btnFpS').classList.toggle('active', tab === 's');
    const src = tab === 'q' ? fullPeekQ.fullQPage : fullPeekQ.fullSPage;
    const body = $('fpBody');
    if (!src) {
      body.innerHTML = `<div class="empty-slice">No full ${tab === 'q' ? 'question' : 'solution'} sheet mapped for this question.</div>`;
      return;
    }
    body.innerHTML = `
      <div class="page-card" style="max-width:860px">
        <img src="${esc(src)}" alt="Full sheet" />
        <div class="page-tag">${esc(src)}</div>
      </div>`;
    const pc = body.querySelector('.page-card');
    if (pc) pc.onclick = () => openLightbox(src, $('fpTitle').textContent);
  }

  function closeFullPeek() {
    $('fullPeekModal').classList.add('hidden');
    if (!anyModalOpen()) document.body.classList.remove('modal-open');
  }

  function openSummaryModal() {
    if (!session) return;
    flushCurrentQTime();
    const list = session.queue.map((id) => qById.get(id)).filter(Boolean);
    const st = computeGlobalStats(list);
    const mList = Array.from(session.sessionMistakes).filter((id) => qById.has(id));
    $('sumBody').innerHTML = `
      <div class="sum-grid">
        <div class="sum-box"><div class="sum-lbl">ATTEMPTED</div><div class="sum-val">${st.attempted}/${st.total}</div></div>
        <div class="sum-box"><div class="sum-lbl">ACCURACY</div><div class="sum-val" style="color:var(--emerald)">${st.accuracy == null ? '—' : `${st.accuracy.toFixed(0)}%`}</div></div>
        <div class="sum-box"><div class="sum-lbl">NET MARKS</div><div class="sum-val" style="color:var(--gold)">${st.totalMarks >= 0 ? '+' : ''}${st.totalMarks}</div></div>
        <div class="sum-box"><div class="sum-lbl">SOLVED</div><div class="sum-val">${st.solved}</div></div>
        <div class="sum-box"><div class="sum-lbl">AVG TIME</div><div class="sum-val">${st.avgTime == null ? '—' : fmtTime(st.avgTime)}</div></div>
        <div class="sum-box"><div class="sum-lbl">ROI (m/m)</div><div class="sum-val" style="color:var(--gold)">${st.roi.toFixed(2)}</div></div>
      </div>`;
    const dm = $('btnSumDrillMistakes');
    dm.classList.toggle('hidden', mList.length === 0);
    dm.textContent = `Drill ${mList.length} Mistake${mList.length === 1 ? '' : 's'}`;
    dm.onclick = () => {
      closeSummaryModal();
      startSession('Session Mistakes', mList);
    };
    $('summaryModal').classList.remove('hidden');
    document.body.classList.add('modal-open');
  }
  function closeSummaryModal() {
    $('summaryModal').classList.add('hidden');
    if (!anyModalOpen()) document.body.classList.remove('modal-open');
  }

  function anyModalOpen() {
    return ['lightboxModal', 'fullPeekModal', 'summaryModal', 'shortcutsModal', 'resetModal']
      .some((id) => !$(id).classList.contains('hidden'));
  }

  function closeTopModal() {
    for (const id of ['lightboxModal', 'fullPeekModal', 'summaryModal', 'shortcutsModal', 'resetModal']) {
      if (!$(id).classList.contains('hidden')) {
        $(id).classList.add('hidden');
        if (!anyModalOpen()) document.body.classList.remove('modal-open');
        return true;
      }
    }
    return false;
  }

  // =========================================================
  // VIEW 3: MISTAKES VAULT & VIEW 4: SAVED LIBRARY
  // =========================================================
  function populateChapterSelect(selectEl, ids) {
    const cur = selectEl.value || 'All';
    const chSet = new Set();
    ids.forEach((id) => {
      const q = qById.get(id);
      if (q && q.chapter) chSet.add(q.chapter);
    });
    const list = Array.from(chSet).sort();
    selectEl.innerHTML = `<option value="All">All Chapters</option>` +
      list.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if (list.includes(cur)) selectEl.value = cur;
  }

  function renderVault() {
    const allIds = getMistakeIds();
    populateChapterSelect($('vaultChapter'), allIds);

    const dateSel = $('vaultDate');
    const curDate = dateSel.value || 'All';
    const dates = Array.from(new Set(allIds.map((id) => state.mistakes[id].date).filter(Boolean))).sort().reverse();
    dateSel.innerHTML = `<option value="All">All Dates</option>` +
      dates.map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join('');
    if (dates.includes(curDate)) dateSel.value = curDate;

    const filtered = filterIdList(allIds, {
      search: $('vaultSearch').value,
      subj: $('vaultSubj').value,
      diff: $('vaultDiff').value,
      chapter: $('vaultChapter').value,
      date: $('vaultDate').value
    });

    $('btnVaultDrill').onclick = () => {
      if (!filtered.length) { toast('No mistakes match this filter', 'warn'); return; }
      startSession('Mistakes Vault Drill', shuffle(filtered));
    };

    const wrap = $('vaultList');
    if (!filtered.length) {
      wrap.innerHTML = `<div class="empty-state">${allIds.length ? 'No mistakes match your filter.' : 'Mistakes Vault is empty — clean sheet.'}</div>`;
      return;
    }

    wrap.innerHTML = filtered.map((id) => {
      const q = qById.get(id);
      const m = state.mistakes[id] || {};
      const d = getDiff(q);
      const note = state.notes[id] || '';
      return `
        <article class="q-list-card">
          <div class="qlc-top">
            <span class="qlc-id">P${q.paper} · ${esc(q.subject)} · Q${String(q.qNum || '').padStart(2, '0')}</span>
            <div class="qlc-badges">
              <span class="diff-tag ${d}">${d}</span>
              <span class="qlc-date">${esc(m.date || '')}</span>
            </div>
          </div>
          <div class="qlc-chapter">${esc(q.chapter || q.section || 'General')}</div>
          <div class="qlc-preview">${esc(q.preview || '(Open question slice)')}</div>
          ${note ? `<div class="qlc-note">${esc(note)}</div>` : ''}
          <div class="qlc-foot">
            <span class="qlc-date">Marks: ${m.marks != null ? m.marks : 0}</span>
            <div class="qlc-btns">
              <button type="button" class="tool-btn sm" data-v-clear="${esc(id)}">Clear</button>
              <button type="button" class="tool-btn sm active" data-v-open="${esc(id)}">Open →</button>
            </div>
          </div>
        </article>`;
    }).join('');

    wrap.querySelectorAll('[data-v-open]').forEach((b) => {
      b.onclick = () => startSession('Mistakes Vault', filtered, 'all', b.dataset.vOpen);
    });
    wrap.querySelectorAll('[data-v-clear]').forEach((b) => {
      b.onclick = () => {
        delete state.mistakes[b.dataset.vClear];
        saveState();
        updateNavBadges();
        renderVault();
      };
    });
  }

  function renderSaved() {
    document.querySelectorAll('#savedTabs .f-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.stab === savedTab);
    });

    let baseIds = [];
    if (savedTab === 'bookmarked') baseIds = Object.keys(state.bookmarks).filter((id) => state.bookmarks[id] && qById.has(id));
    else if (savedTab === 'revisit') baseIds = Object.keys(state.revisit).filter((id) => state.revisit[id] && qById.has(id));
    else baseIds = Object.keys(state.notes).filter((id) => String(state.notes[id] || '').trim() && qById.has(id));

    populateChapterSelect($('savedChapter'), baseIds);

    const filtered = filterIdList(baseIds, {
      search: $('savedSearch').value,
      subj: $('savedSubj').value,
      diff: $('savedDiff').value,
      chapter: $('savedChapter').value
    });

    $('btnSavedDrill').onclick = () => {
      if (!filtered.length) { toast('No questions in this list', 'warn'); return; }
      startSession(`Saved · ${savedTab}`, shuffle(filtered));
    };

    const wrap = $('savedList');
    if (!filtered.length) {
      wrap.innerHTML = `<div class="empty-state">No ${esc(savedTab)} questions yet.</div>`;
      return;
    }

    wrap.innerHTML = filtered.map((id) => {
      const q = qById.get(id);
      const d = getDiff(q);
      const note = state.notes[id] || '';
      return `
        <article class="q-list-card">
          <div class="qlc-top">
            <span class="qlc-id">P${q.paper} · ${esc(q.subject)} · Q${String(q.qNum || '').padStart(2, '0')}</span>
            <div class="qlc-badges">
              <span class="diff-tag ${d}">${d}</span>
            </div>
          </div>
          <div class="qlc-chapter">${esc(q.chapter || q.section || 'General')}</div>
          <div class="qlc-preview">${esc(q.preview || '(Open question slice)')}</div>
          ${note ? `<div class="qlc-note">${esc(note)}</div>` : ''}
          <div class="qlc-foot">
            <span class="qlc-date">${esc(q.type || 'single').toUpperCase()}</span>
            <div class="qlc-btns">
              <button type="button" class="tool-btn sm" data-s-rm="${esc(id)}">Remove</button>
              <button type="button" class="tool-btn sm active" data-s-open="${esc(id)}">Open →</button>
            </div>
          </div>
        </article>`;
    }).join('');

    wrap.querySelectorAll('[data-s-open]').forEach((b) => {
      b.onclick = () => startSession(`Saved · ${savedTab}`, filtered, 'all', b.dataset.sOpen);
    });
    wrap.querySelectorAll('[data-s-rm]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.sRm;
        if (savedTab === 'bookmarked') delete state.bookmarks[id];
        else if (savedTab === 'revisit') delete state.revisit[id];
        else delete state.notes[id];
        saveState();
        updateNavBadges();
        renderSaved();
      };
    });
  }

  function filterIdList(ids, { search = '', subj = 'All', diff = 'all', chapter = 'All', date = 'All' }) {
    const qStr = String(search || '').trim().toLowerCase();
    return ids.filter((id) => {
      const q = qById.get(id);
      if (!q) return false;
      if (subj !== 'All' && q.subject !== subj) return false;
      if (diff !== 'all' && getDiff(q) !== diff) return false;
      if (chapter !== 'All' && (q.chapter || '') !== chapter) return false;
      if (date !== 'All' && state.mistakes[id] && state.mistakes[id].date !== date) return false;
      if (qStr) {
        const hay = `${q.id} ${q.subject} ${q.chapter || ''} ${q.preview || ''} ${state.notes[id] || ''}`.toLowerCase();
        if (!hay.includes(qStr)) return false;
      }
      return true;
    }).sort((a, b) => {
      const ta = (state.mistakes[a] && state.mistakes[a].ts) || (state.attempts[a] && state.attempts[a].ts) || 0;
      const tb = (state.mistakes[b] && state.mistakes[b].ts) || (state.attempts[b] && state.attempts[b].ts) || 0;
      return tb - ta;
    });
  }

  // =========================================================
  // VIEW 5: ANALYTICS & BACKUP
  // =========================================================
  function renderAnalytics() {
    applyAttemptModeUI();
    const st = computeGlobalStats();
    $('anKpiRow').innerHTML = `
      <div class="an-kpi"><div class="stat-lbl">ATTEMPTED</div><div class="stat-val">${st.attempted}/${st.total}</div></div>
      <div class="an-kpi"><div class="stat-lbl">NET MARKS</div><div class="stat-val" style="color:var(--gold)">${st.totalMarks >= 0 ? '+' : ''}${st.totalMarks}</div></div>
      <div class="an-kpi"><div class="stat-lbl">ACCURACY</div><div class="stat-val" style="color:var(--emerald)">${st.accuracy == null ? '—' : `${st.accuracy.toFixed(0)}%`}</div></div>
      <div class="an-kpi"><div class="stat-lbl">TOTAL TIME</div><div class="stat-val">${fmtTime(st.totalTimeSec)}</div></div>
      <div class="an-kpi"><div class="stat-lbl">ROI (M/M)</div><div class="stat-val" style="color:var(--gold)">${st.roi.toFixed(2)}</div></div>`;

    // Subject bars
    $('anSubjBars').innerHTML = subjOrder.map((s) => {
      const sl = computeGlobalStats(QUESTIONS.filter((q) => q.subject === s));
      const pct = sl.accuracy == null ? 0 : sl.accuracy;
      return `
        <div class="bar-item">
          <div class="bar-meta">
            <strong>${s}</strong>
            <span>${sl.attempted}/${sl.total} Qs · ${sl.accuracy == null ? '—' : `${pct.toFixed(0)}%`} · ${sl.avgTime == null ? '—' : fmtTime(sl.avgTime)}/Q</span>
          </div>
          <div class="bar-track"><div class="bar-fill ${s}" style="width:${pct}%"></div></div>
        </div>`;
    }).join('');

    // Difficulty conversion bars
    $('anDiffBars').innerHTML = diffOrder.map((d) => {
      const dl = computeGlobalStats(QUESTIONS.filter((q) => getDiff(q) === d));
      const pct = dl.accuracy == null ? 0 : dl.accuracy;
      return `
        <div class="bar-item">
          <div class="bar-meta">
            <strong>${diffLabel[d]}</strong>
            <span>${dl.solved}/${dl.attempted} solved · ${dl.accuracy == null ? '—' : `${pct.toFixed(0)}%`} · ${dl.roi.toFixed(2)} m/m</span>
          </div>
          <div class="bar-track"><div class="bar-fill ${d}" style="width:${pct}%"></div></div>
        </div>`;
    }).join('');

    // Confidence calibration
    const confs = [
      { k: 'sure', lbl: 'Sure', color: 'Chemistry' },
      { k: 'half', lbl: '50-50', color: 'mod' },
      { k: 'guess', lbl: 'Guess', color: 'hard' }
    ];
    let sureStats = null;
    const rows = confs.map((c) => {
      const matching = Object.values(state.attempts).filter((a) => a && a.status && a.status !== 'skipped' && a.confidence === c.k);
      const right = matching.filter((a) => a.status === 'solved').length;
      const pct = matching.length ? (right / matching.length) * 100 : null;
      if (c.k === 'sure') sureStats = { n: matching.length, pct };
      return `
        <div class="bar-item">
          <div class="bar-meta">
            <strong>${c.lbl}</strong>
            <span>${right}/${matching.length} right${pct == null ? '' : ` · ${pct.toFixed(0)}%`}</span>
          </div>
          <div class="bar-track"><div class="bar-fill ${c.color}" style="width:${pct || 0}%"></div></div>
        </div>`;
    }).join('');

    let callout = '';
    if (sureStats && sureStats.n >= 3 && sureStats.pct < 80) {
      callout = `<div class="cal-trap"><strong>Overconfidence Trap:</strong> Your "Sure" picks hit ${sureStats.pct.toFixed(0)}%. Double-check signs and boundary cases before locking.</div>`;
    } else if (sureStats && sureStats.n >= 3) {
      callout = `<div class="cal-ok"><strong>Sharp Calibration:</strong> Your "Sure" picks hit ${sureStats.pct.toFixed(0)}%. Keep trusting strong instincts.</div>`;
    }
    $('anConfBody').innerHTML = `<div class="cal-grid">${rows}${callout}</div>`;

    // Chapter ROI table
    renderChapterRoiTable();
  }

  function renderChapterRoiTable() {
    document.querySelectorAll('#chSortRow .pf-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.sort === chSort);
    });

    const map = new Map();
    for (const q of QUESTIONS) {
      const ch = q.chapter || 'General';
      const key = `${q.subject}__${ch}`;
      if (!map.has(key)) map.set(key, { chapter: ch, subject: q.subject, qs: [] });
      map.get(key).qs.push(q);
    }

    const rows = Array.from(map.values()).map((g) => {
      const s = computeGlobalStats(g.qs);
      return { ...g, ...s };
    });

    rows.sort((a, b) => {
      if (chSort === 'acc') return (b.accuracy || -1) - (a.accuracy || -1);
      if (chSort === 'attempted') return b.attempted - a.attempted;
      if (chSort === 'time') return (a.avgTime || 99999) - (b.avgTime || 99999);
      return (b.roi - a.roi) || (b.attempted - a.attempted);
    });

    const body = $('chapterRoiBody');
    if (!rows.length) {
      body.innerHTML = `<tr><td colspan="8" style="color:var(--text-3);text-align:center;padding:20px">No chapter data loaded yet.</td></tr>`;
      return;
    }

    body.innerHTML = rows.slice(0, 60).map((r) => `
      <tr>
        <td>${esc(r.chapter)}</td>
        <td><span class="sr-dot ${esc(r.subject)}" style="display:inline-block;margin-right:6px"></span>${esc(r.subject)}</td>
        <td>${r.total}</td>
        <td>${r.attempted}</td>
        <td>${r.accuracy == null ? '—' : `${r.accuracy.toFixed(0)}%`}</td>
        <td>${r.avgTime == null ? '—' : fmtTime(r.avgTime)}</td>
        <td style="color:${r.roi > 0 ? 'var(--gold)' : 'var(--text-3)'}">${r.roi.toFixed(2)}</td>
        <td><button type="button" class="tool-btn sm" data-ch-subj="${esc(r.subject)}" data-ch-name="${esc(r.chapter)}">Drill →</button></td>
      </tr>`).join('');

    body.querySelectorAll('[data-ch-name]').forEach((b) => {
      b.onclick = () => {
        const list = QUESTIONS.filter((q) => q.subject === b.dataset.chSubj && (q.chapter || 'General') === b.dataset.chName);
        startSession(b.dataset.chName, list.map((q) => q.id));
      };
    });
  }

  // Backup Export / Import
  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `adv_studio_v2_backup_${todayStr()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    $('backupStatus').textContent = 'Backup exported successfully.';
    toast('JSON backup exported', 'ok');
  }

  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (typeof parsed !== 'object' || !parsed) throw new Error('Invalid JSON');
        const base = defaultState();
        state = {
          version: 2,
          attempts: parsed.attempts || {},
          overrides: parsed.overrides || {},
          bookmarks: parsed.bookmarks || {},
          revisit: parsed.revisit || {},
          notes: parsed.notes || {},
          mistakes: parsed.mistakes || {},
          paperDone: parsed.paperDone || {},
          prefs: Object.assign(base.prefs, parsed.prefs || {})
        };
        saveState();
        applyCardTone();
        applyMuteUI();
        applyAttemptModeUI();
        updateNavBadges();
        renderAnalytics();
        $('backupStatus').textContent = 'Backup restored.';
        toast('Backup imported cleanly', 'ok');
      } catch (err) {
        $('backupStatus').textContent = `Import failed: ${err.message}`;
        toast('Invalid backup file', 'bad');
      }
    };
    reader.readAsText(file);
  }

  // =========================================================
  // VIEW 6: FULL PAPERS ARCHIVE (ADV_DATA FALLBACK)
  // =========================================================
  function renderFullPapers() {
    $('fullDashWrap').classList.remove('hidden');
    $('fullSheetWrap').classList.add('hidden');
    activeFullSubj = null;

    document.querySelectorAll('#fullSubjFilters .f-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.fsubj === fullSubjFilter);
    });

    $('fullPapersGrid').innerHTML = (DATA_FALLBACK.papers || []).map((p) => {
      const list = (p.subjects || []).filter((s) => fullSubjFilter === 'All' || s.subject === fullSubjFilter);
      if (!list.length) return '';
      return `
        <article class="paper-card">
          <div class="pc-head">
            <span class="pc-title">${esc(p.title || `Paper ${p.paper}`)}</span>
            <span class="pc-qcnt">${list.reduce((a, s) => a + s.qPages.length, 0)} Q pages</span>
          </div>
          <div class="subj-rows">
            ${list.map((s) => `
              <button type="button" class="subj-row" data-fs-open="${esc(s.id)}">
                <div class="sr-top">
                  <div class="sr-left">
                    <span class="sr-dot ${esc(s.subject)}"></span>
                    <span class="sr-name">${esc(s.subject)}</span>
                    <span class="sr-counts">${s.qPages.length} Q · ${s.sPages.length} Sol</span>
                  </div>
                  <div class="sr-right">
                    <span class="sr-pct">${state.paperDone[s.id] ? 'DONE' : 'Open'}</span>
                    <span class="sr-go">→</span>
                  </div>
                </div>
              </button>`).join('')}
          </div>
        </article>`;
    }).join('');

    $('fullPapersGrid').querySelectorAll('[data-fs-open]').forEach((btn) => {
      btn.onclick = () => openFullSheet(btn.dataset.fsOpen);
    });
  }

  function openFullSheet(subjId) {
    let hit = null;
    for (const p of (DATA_FALLBACK.papers || [])) {
      const f = (p.subjects || []).find((s) => s.id === subjId);
      if (f) { hit = f; break; }
    }
    if (!hit) return;
    activeFullSubj = hit;
    fullSolOpen = false;
    $('fullDashWrap').classList.add('hidden');
    $('fullSheetWrap').classList.remove('hidden');
    $('fullSheetWrap').classList.remove('split');
    $('fsPaneS').classList.add('hidden');
    $('fsPaneLbl').textContent = `Paper ${hit.paper} · ${hit.subject} (${hit.qPages.length} pages)`;

    $('fsQPages').innerHTML = hit.qPages.map((src, i) => `
      <div class="page-card" data-lb-src="${esc(src)}" data-lb-cap="P${hit.paper} ${esc(hit.subject)} Page ${i + 1}">
        <img src="${esc(src)}" alt="Page ${i + 1}" loading="${i < 2 ? 'eager' : 'lazy'}" />
        <div class="page-tag">P${hit.paper} ${esc(hit.subject)} · Page ${i + 1} / ${hit.qPages.length}</div>
      </div>`).join('');

    const keys = Object.entries(hit.keys || {}).sort((a, b) => Number(a[0]) - Number(b[0]));
    $('fsKeyStrip').innerHTML = keys.length
      ? keys.map(([k, v]) => `<span class="key-chip">${esc(k)}. ${esc(v)}</span>`).join('')
      : `<span class="sr-counts">Full written solutions below</span>`;

    $('fsSPages').innerHTML = hit.sPages.map((src, i) => `
      <div class="page-card" data-lb-src="${esc(src)}" data-lb-cap="S${hit.paper} ${esc(hit.subject)} Page ${i + 1}">
        <img src="${esc(src)}" alt="Sol ${i + 1}" loading="lazy" />
        <div class="page-tag">S${hit.paper} ${esc(hit.subject)} · Page ${i + 1} / ${hit.sPages.length}</div>
      </div>`).join('');

    $('fullSheetWrap').querySelectorAll('.page-card').forEach((c) => {
      c.onclick = () => openLightbox(c.dataset.lbSrc, c.dataset.lbCap);
    });

    applyFsZoom();
    $('fsQPages').scrollTop = 0;
    $('fsSPages').scrollTop = 0;
  }

  function toggleFullSheetSol() {
    if (!activeFullSubj) return;
    fullSolOpen = !fullSolOpen;
    $('fsPaneS').classList.toggle('hidden', !fullSolOpen);
    $('fullSheetWrap').classList.toggle('split', fullSolOpen);
    $('btnFsToggleSol').textContent = fullSolOpen ? 'Hide Sol (S)' : 'Solutions (S)';
    if (fullSolOpen) {
      state.paperDone[activeFullSubj.id] = true;
      saveState();
    }
  }

  // =========================================================
  // EVENT WIRING
  // =========================================================
  function bindEvents() {
    // Brand & Nav
    $('btnAdvHome').onclick = () => switchView('dash');
    $('btnBackDash').onclick = () => switchView('dash');
    $('mainNav').onclick = (e) => {
      const b = e.target.closest('.nav-tab');
      if (b) switchView(b.dataset.view);
    };

    // Cross-app KC_SKIP support
    document.querySelectorAll('[data-kc]').forEach((a) => {
      a.addEventListener('click', (e) => {
        if (typeof window.KC_SKIP === 'function') {
          e.preventDefault();
          window.KC_SKIP(a.dataset.kc);
        }
      });
    });

    // Global controls
    $('btnCardTone').onclick = () => {
      state.prefs.invert = !state.prefs.invert;
      saveState();
      applyCardTone();
    };
    $('btnMuteToggle').onclick = () => {
      state.prefs.mute = !state.prefs.mute;
      saveState();
      applyMuteUI();
      if (!state.prefs.mute) sfx.key();
    };
    $('btnAttemptMode').onclick = () => {
      state.prefs.strictMode = !state.prefs.strictMode;
      saveState();
      applyAttemptModeUI();
      if (session && currentQ()) renderAnswerConsole(currentQ());
      toast(state.prefs.strictMode ? 'Strict Adv Mode ON' : 'Practice 2-Try Mode ON');
    };
    $('btnAnAttemptMode').onclick = () => $('btnAttemptMode').click();

    $('btnShortcuts').onclick = () => {
      $('shortcutsModal').classList.remove('hidden');
      document.body.classList.add('modal-open');
    };
    $('btnScModalClose').onclick = closeTopModal;

    // Dashboard Drills
    $('btnBannerFull').onclick = () => switchView('full');
    $('btnOpenFullPapers').onclick = () => switchView('full');
    $('btnDrillDoable').onclick = () => {
      if (!HAS_SLICES) { switchView('full'); return; }
      const ids = shuffle(QUESTIONS.filter((q) => getDiff(q) === 'doable').map((q) => q.id));
      startSession('Doable Gauntlet', ids);
    };
    $('btnDrillSingle').onclick = () => {
      if (!HAS_SLICES) { switchView('full'); return; }
      const ids = shuffle(QUESTIONS.filter((q) => effectiveMode(q) === 'single').map((q) => q.id));
      startSession('Single-Correct Sprint', ids);
    };
    $('btnDrillMistakes').onclick = () => {
      const m = getMistakeIds();
      if (m.length) startSession('Mistakes Vault', shuffle(m));
      else switchView('vault');
    };
    $('btnDrillSaved').onclick = () => {
      const saved = Object.keys(state.bookmarks).filter((id) => state.bookmarks[id] && qById.has(id));
      if (saved.length) startSession('Saved Drill', shuffle(saved));
      else switchView('saved');
    };

    $('dashSubjFilters').onclick = (e) => {
      const b = e.target.closest('.f-chip');
      if (!b) return;
      dashSubj = b.dataset.subj;
      renderDash();
    };
    $('dashDiffFilters').onclick = (e) => {
      const b = e.target.closest('.f-chip');
      if (!b) return;
      dashDiff = b.dataset.diff;
      renderDash();
    };

    // Arena top HUD & palette
    $('btnTimerToggle').onclick = () => {
      qTimerRunning = !qTimerRunning;
      $('btnTimerToggle').textContent = qTimerRunning ? 'Pause' : 'Resume';
    };
    $('btnTogglePalette').onclick = openPaletteMobile;
    $('btnClosePalette').onclick = closePaletteMobile;
    $('palBackdrop').onclick = closePaletteMobile;
    $('palFilters').onclick = (e) => {
      const b = e.target.closest('.pf-chip');
      if (!b || !session) return;
      session.palFilter = b.dataset.pf;
      renderPalette();
    };
    $('btnFinishSession').onclick = openSummaryModal;

    // Arena tools
    $('btnCycleDoab').onclick = () => {
      const q = currentQ();
      if (!q) return;
      const next = cycleDiff(q);
      const db = $('btnCycleDoab');
      db.textContent = diffLabel[next];
      db.className = `doab-btn ${next}`;
      renderPalette();
      toast(`Tagged as ${diffLabel[next]}`);
    };
    $('btnZoomIn').onclick = () => { state.prefs.zoom += 15; saveState(); applyZoom(); };
    $('btnZoomOut').onclick = () => { state.prefs.zoom -= 15; saveState(); applyZoom(); };
    $('btnScratchToggle').onclick = toggleScratchpad;
    $('btnFullPeek').onclick = () => openFullPeek('q');
    $('btnSolToggle').onclick = () => {
      toggleSolDrawer();
      const q = currentQ();
      if (q && effectiveMode(q) === 'matrix') renderAnswerConsole(q);
    };
    $('btnCloseSol').onclick = () => { if (session && session.solOpen) toggleSolDrawer(); };
    $('btnSolFullPage').onclick = () => openFullPeek('s');

    $('btnBookmark').onclick = () => {
      const q = currentQ();
      if (!q) return;
      if (state.bookmarks[q.id]) delete state.bookmarks[q.id];
      else state.bookmarks[q.id] = true;
      saveState();
      $('btnBookmark').textContent = state.bookmarks[q.id] ? '★' : '☆';
      $('btnBookmark').classList.toggle('active', !!state.bookmarks[q.id]);
      updateNavBadges();
      toast(state.bookmarks[q.id] ? 'Bookmarked' : 'Bookmark removed');
    };
    $('btnRevisit').onclick = () => {
      const q = currentQ();
      if (!q) return;
      if (state.revisit[q.id]) delete state.revisit[q.id];
      else state.revisit[q.id] = true;
      saveState();
      $('btnRevisit').classList.toggle('active', !!state.revisit[q.id]);
      renderPalette();
      updateNavBadges();
      toast(state.revisit[q.id] ? 'Flagged for revisit' : 'Revisit cleared');
    };

    // Confidence row
    $('confRow').onclick = (e) => {
      const b = e.target.closest('.conf-chip');
      const q = currentQ();
      if (!b || !q) return;
      sfx.key();
      const draft = getDraft(q);
      draft.conf = draft.conf === b.dataset.conf ? '' : b.dataset.conf;
      if (state.attempts[q.id]) {
        state.attempts[q.id].confidence = draft.conf;
        saveState();
      }
      document.querySelectorAll('#confRow .conf-chip').forEach((x) => {
        x.classList.toggle('active', x.dataset.conf === draft.conf);
      });
    };

    // Self grade buttons (console + solution drawer)
    $('btnSelfGot').onclick = () => applySelfGrade(true);
    $('btnSelfMiss').onclick = () => applySelfGrade(false);
    $('btnSolGot').onclick = () => applySelfGrade(true);
    $('btnSolMiss').onclick = () => applySelfGrade(false);

    // Note auto-save
    let noteTimer = null;
    $('qNoteInput').addEventListener('input', (e) => {
      const q = currentQ();
      if (!q) return;
      clearTimeout(noteTimer);
      const val = e.target.value;
      noteTimer = setTimeout(() => {
        if (val.trim()) state.notes[q.id] = val.trim();
        else delete state.notes[q.id];
        saveState();
      }, 280);
    });

    // Prev / Skip / Next
    $('btnPrevQ').onclick = () => { if (session) goToIdx(session.idx - 1); };
    $('btnNextQ').onclick = () => { if (session) goToIdx(session.idx + 1); };
    $('btnSkipQ').onclick = skipCurrentQ;

    // Vault filters
    ['vaultSearch', 'vaultSubj', 'vaultDiff', 'vaultChapter', 'vaultDate'].forEach((id) => {
      const el = $(id);
      el.addEventListener(id === 'vaultSearch' ? 'input' : 'change', renderVault);
    });

    // Saved filters
    $('savedTabs').onclick = (e) => {
      const b = e.target.closest('.f-chip');
      if (!b) return;
      savedTab = b.dataset.stab;
      renderSaved();
    };
    ['savedSearch', 'savedSubj', 'savedDiff', 'savedChapter'].forEach((id) => {
      const el = $(id);
      el.addEventListener(id === 'savedSearch' ? 'input' : 'change', renderSaved);
    });

    // Analytics sort & backup
    $('chSortRow').onclick = (e) => {
      const b = e.target.closest('.pf-chip');
      if (!b) return;
      chSort = b.dataset.sort;
      renderChapterRoiTable();
    };
    $('btnExportJson').onclick = exportBackup;
    $('inputImportJson').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) importBackup(f);
      e.target.value = '';
    };
    $('btnResetOpen').onclick = () => {
      $('resetModal').classList.remove('hidden');
      document.body.classList.add('modal-open');
    };
    $('btnResetClose').onclick = closeTopModal;
    $('btnResetCancel').onclick = closeTopModal;
    $('btnResetConfirm').onclick = () => {
      localStorage.removeItem(STORE_KEY);
      state = defaultState();
      closeTopModal();
      applyCardTone();
      applyMuteUI();
      applyAttemptModeUI();
      updateNavBadges();
      renderAnalytics();
      toast('All progress reset', 'warn');
    };

    // Full papers archive
    $('fullSubjFilters').onclick = (e) => {
      const b = e.target.closest('.f-chip');
      if (!b) return;
      fullSubjFilter = b.dataset.fsubj;
      renderFullPapers();
    };
    $('btnFsBack').onclick = renderFullPapers;
    $('btnFsZoomIn').onclick = () => { fullZoom = Math.min(180, fullZoom + 15); applyFsZoom(); };
    $('btnFsZoomOut').onclick = () => { fullZoom = Math.max(60, fullZoom - 15); applyFsZoom(); };
    $('btnFsToggleSol').onclick = toggleFullSheetSol;
    $('btnFsHideSol').onclick = () => { if (fullSolOpen) toggleFullSheetSol(); };

    // Lightbox & modals
    $('btnLbClose').onclick = closeLightbox;
    $('lightboxModal').addEventListener('click', (e) => {
      if (e.target === $('lightboxModal') || e.target === $('lbBody')) closeLightbox();
    });
    $('btnLbZoom').onclick = () => {
      lbZoomed = !lbZoomed;
      $('lbImg').classList.toggle('zoomed', lbZoomed);
      $('btnLbZoom').textContent = lbZoomed ? 'Fit' : '1.5×';
    };
    $('btnFpQ').onclick = () => renderFullPeekTab('q');
    $('btnFpS').onclick = () => renderFullPeekTab('s');
    $('btnFpClose').onclick = closeFullPeek;
    $('btnSumClose').onclick = closeSummaryModal;
    $('btnSumContinue').onclick = closeSummaryModal;
    $('btnSumDash').onclick = () => { closeSummaryModal(); switchView('dash'); };

    // Close modals clicking backdrop
    ['fullPeekModal', 'summaryModal', 'shortcutsModal', 'resetModal'].forEach((id) => {
      $(id).addEventListener('click', (e) => {
        if (e.target === $(id)) closeTopModal();
      });
    });

    // Scratchpad
    initScratchEvents();

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        if (closeTopModal()) return;
        if (currentView === 'arena') {
          if (session && session.scratchOpen) { closeScratchpad(); return; }
          if (session && session.solOpen) { toggleSolDrawer(); return; }
          closePaletteMobile();
        } else if (currentView === 'full' && fullSolOpen) {
          toggleFullSheetSol();
        }
        return;
      }

      if (e.key === '?' && !typing) {
        e.preventDefault();
        $('shortcutsModal').classList.toggle('hidden');
        document.body.classList.toggle('modal-open', anyModalOpen());
        return;
      }

      if (e.key.toLowerCase() === 'f' && !typing && !$('fullPeekModal').classList.contains('hidden')) {
        e.preventDefault();
        closeFullPeek();
        return;
      }

      if (currentView === 'full' && activeFullSubj && !typing && e.key.toLowerCase() === 's') {
        toggleFullSheetSol();
        return;
      }

      if (currentView !== 'arena' || !session || anyModalOpen()) return;
      if (typing) return;

      const k = e.key.toLowerCase();
      if (k === 's') {
        e.preventDefault();
        toggleSolDrawer();
        const q = currentQ();
        if (q && effectiveMode(q) === 'matrix') renderAnswerConsole(q);
        return;
      }
      if (k === 'p') { e.preventDefault(); toggleScratchpad(); return; }
      if (k === 'r') { e.preventDefault(); $('btnRevisit').click(); return; }
      if (k === 'f') { e.preventDefault(); openFullPeek('q'); return; }
      if (e.key === 'ArrowLeft' || k === 'j') { e.preventDefault(); goToIdx(session.idx - 1); return; }
      if (e.key === 'ArrowRight' || k === 'k') { e.preventDefault(); goToIdx(session.idx + 1); return; }
      if (e.key === 'Enter') {
        e.preventDefault();
        const q = currentQ();
        const a = q && state.attempts[q.id];
        if (a && (a.status === 'solved' || a.status === 'partial' || a.status === 'wrong')) {
          if (session.idx < session.queue.length - 1) goToIdx(session.idx + 1);
        } else {
          submitCurrentAnswer();
        }
        return;
      }

      if (k === 'b' && e.shiftKey) {
        e.preventDefault();
        $('btnBookmark').click();
        return;
      }

      if (['a', 'b', 'c', 'd'].includes(k) || ['1', '2', '3', '4'].includes(e.key)) {
        const q = currentQ();
        if (!q) return;
        const a = state.attempts[q.id];
        const finalized = a && (a.status === 'solved' || a.status === 'partial' || a.status === 'wrong');
        const mode = effectiveMode(q);
        // On non-MCQ or already-graded questions, plain B toggles bookmark
        if (k === 'b' && (finalized || mode === 'num' || mode === 'self')) {
          e.preventDefault();
          $('btnBookmark').click();
          return;
        }
        if (finalized || mode === 'num' || mode === 'self') return;
        const opt = ['1', '2', '3', '4'].includes(e.key)
          ? ['A', 'B', 'C', 'D'][Number(e.key) - 1]
          : k.toUpperCase();
        if (mode === 'single') pickSingle(q, opt);
        else if (mode === 'multi') toggleMultiOpt(q, opt);
      }
    });
  }

  // =========================================================
  // INIT
  // =========================================================
  applyCardTone();
  applyMuteUI();
  applyAttemptModeUI();
  applyZoom();
  bindEvents();
  updateNavBadges();
  renderDash();
})();
