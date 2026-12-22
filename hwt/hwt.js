/* =========================================================
   EKLAVYA HWT STUDIO — LOGIC (100% Isolated from Neha PYQ)
   Storage keys: vedantu_hwt_v1_*
   ========================================================= */
(() => {
  'use strict';

  const DATA = window.HWT_STUDIO_DATA;
  if (!DATA || !Array.isArray(DATA.tests)) {
    document.body.innerHTML = '<div style="padding:40px;font-family:monospace"><h1>Missing hwt_data.js</h1><p>Run extract_hwt.mjs first.</p></div>';
    return;
  }

  const STORAGE_KEY = 'vedantu_hwt_v1_state';
  const SESSION_KEY = 'vedantu_hwt_v1_session';
  const SWITCH_FLAG = 'pyq_hwt_transition';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Flat lookup map for all 500 questions
  const Q_BY_ID = {};
  const TEST_BY_NUM = {};
  for (const t of DATA.tests) {
    TEST_BY_NUM[t.num] = t;
    for (const q of t.questions) Q_BY_ID[q.id] = q;
  }

  // ---------- STATE ----------
  const defaultState = () => ({
    theme: 'paper',        // paper | chalk | mint
    cardMode: 'paper',     // paper | dark | sepia
    zoom: 100,
    examDate: '2027-01-01',
    attempts: {},          // id -> { status:'correct'|'wrong', answer, ts, count }
    bookmarks: {},         // id -> true
    notes: {},             // id -> string
    history: []            // [{ ts, label, mode, total, attempted, correct, wrong, score, maxScore, secs }]
  });

  let state = loadState();
  let session = loadSession();
  let activeView = 'dashboard';
  let unitFilter = 'All';
  let searchQuery = '';
  let vaultFilter = 'wrong';
  let sheetState = { testNum: 1, kind: 'q', pageIdx: 0 };
  let timerHandle = null;
  let toastTimer = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed || {});
    } catch { return defaultState(); }
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  }
  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }
  function saveSession() {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch {}
  }

  // ---------- TOAST ----------
  function toast(msg, ms = 2100) {
    const el = $('toastNb');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
  }

  // ---------- THEME ----------
  const THEMES = ['paper', 'chalk', 'mint'];
  const THEME_LABELS = { paper: 'Paper', chalk: 'Chalkboard', mint: 'Lab Mint' };
  const CARD_MODES = ['paper', 'dark', 'sepia'];
  const CARD_LABELS = { paper: 'Paper', dark: 'Dark', sepia: 'Sepia' };

  function applyTheme() {
    const th = THEMES.includes(state.theme) ? state.theme : 'paper';
    document.documentElement.setAttribute('data-hwt-theme', th);
    $('btnThemeCycle').textContent = 'Theme: ' + THEME_LABELS[th];
  }
  function applyCardMode() {
    const cm = CARD_MODES.includes(state.cardMode) ? state.cardMode : 'paper';
    $('qCard').className = 'q-card card-' + cm;
    $('solImgWrap').className = 'sol-img-wrap card-' + cm;
    $('btnCardMode').textContent = 'Card: ' + CARD_LABELS[cm];
  }

  // ---------- TRANSITION SHUTTER (ENTRANCE & EXIT TO NEHA) ----------
  function playEntranceShutterIfNeeded() {
    try {
      const flag = sessionStorage.getItem(SWITCH_FLAG);
      if (flag === 'to-hwt') {
        sessionStorage.removeItem(SWITCH_FLAG);
        const ov = $('shutterOverlay');
        ov.classList.remove('to-neha', 'closing');
        $('shutterStamp').textContent = 'HWT × 500 · EKLAVYA';
        ov.classList.add('active', 'opening');
        setTimeout(() => { ov.classList.remove('active', 'opening'); }, 540);
      }
    } catch {}
  }

  function switchBackToNeha() {
    try { sessionStorage.setItem(SWITCH_FLAG, 'to-neha'); } catch {}
    const ov = $('shutterOverlay');
    $('shutterStamp').textContent = 'Σ NEHA PYQ · 643 Qs';
    ov.classList.remove('opening');
    ov.classList.add('to-neha', 'active', 'closing');
    setTimeout(() => { window.location.href = '../index.html'; }, 380);
  }

  // ---------- SOUND FX (SUBTLE WEB AUDIO) ----------
  let audioCtx = null;
  function beep(freq, dur = 0.08, type = 'triangle', gainVal = 0.05) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur);
    } catch {}
  }

  // ---------- VIEW ROUTING ----------
  function setView(v) {
    activeView = v;
    document.querySelectorAll('#hwtNav .nav-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === v);
    });
    ['dashboard', 'arena', 'sheets', 'vault', 'analytics'].forEach((name) => {
      const el = $('view' + name[0].toUpperCase() + name.slice(1));
      if (el) el.classList.toggle('hidden', name !== v);
    });
    if (v === 'dashboard') renderDashboard();
    if (v === 'arena') renderArena();
    if (v === 'sheets') renderSheets();
    if (v === 'vault') renderVault();
    if (v === 'analytics') renderAnalytics();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // ---------- GRADING ----------
  function normalizeNum(str) {
    const s = String(str ?? '').trim().replace(/,/g, '');
    if (s === '') return NaN;
    return Number(s);
  }
  function isCorrectAnswer(q, userVal) {
    const rawUser = String(userVal ?? '').trim();
    if (!rawUser) return false;
    if (q.type === 'MCQ') return rawUser.toUpperCase() === q.answer.toUpperCase();
    const u = normalizeNum(rawUser);
    const k = normalizeNum(q.answer);
    if (!Number.isFinite(u) || !Number.isFinite(k)) return rawUser.toLowerCase() === q.answer.toLowerCase();
    // Generous smart tolerance for rounded decimal keys like 0.33 vs 0.333, 10.66 vs 10.67, 0.577 vs 0.58
    const tol = Math.max(0.02, Math.abs(k) * 0.008);
    return Math.abs(u - k) <= tol;
  }

  // ---------- COUNTDOWN ----------
  function updateCountdown() {
    const dStr = state.examDate || '2027-01-01';
    $('cdDateLbl').textContent = dStr;
    $('inpHwtExamDate').value = dStr;
    const target = new Date(dStr + 'T00:00:00');
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.ceil((target - today) / 86400000);
    $('cdDays').textContent = diff > 0 ? `${diff}d` : (diff === 0 ? 'TODAY' : `${Math.abs(diff)}d+`);
  }

  // ---------- DASHBOARD ----------
  function updateTopBadges() {
    $('arenaLiveDot').classList.toggle('hidden', !session);
    $('btnQuickResume').classList.toggle('hidden', !session);
    const wrongCount = Object.values(state.attempts).filter((a) => a.status === 'wrong').length;
    const vb = $('vaultCountBadge');
    vb.textContent = wrongCount;
    vb.classList.toggle('hidden', wrongCount === 0);
  }

  function renderDashboard() {
    updateCountdown();
    updateTopBadges();

    let attempted = 0, correct = 0, wrong = 0, picksTotal = 0, picksDone = 0;
    for (const t of DATA.tests) {
      for (const q of t.questions) {
        if (q.pick) picksTotal++;
        const att = state.attempts[q.id];
        if (att) {
          attempted++;
          if (att.status === 'correct') correct++; else wrong++;
          if (q.pick) picksDone++;
        }
      }
    }
    const bm = Object.keys(state.bookmarks).filter((k) => state.bookmarks[k]).length;
    const nt = Object.keys(state.notes).filter((k) => (state.notes[k] || '').trim()).length;

    $('statAttempted').innerHTML = `${attempted}<small>/500</small>`;
    $('statCovBar').style.width = `${Math.round((attempted / 500) * 100)}%`;
    $('statAccuracy').textContent = attempted ? `${Math.round((correct / attempted) * 100)}%` : '—';
    $('statAccSub').textContent = `${correct} ✓ · ${wrong} ✕`;
    $('statPicks').textContent = picksDone;
    $('statPicksSub').textContent = `of ${picksTotal} curated`;
    $('statSaved').textContent = bm + nt;
    $('statSavedSub').textContent = `${bm} ★ · ${nt} notes`;

    // Filter tests
    const qStr = searchQuery.trim().toLowerCase();
    const list = DATA.tests.filter((t) => {
      if (unitFilter !== 'All' && t.unit !== unitFilter) return false;
      if (qStr && !(t.title.toLowerCase().includes(qStr) || String(t.num) === qStr || (`test ${t.num}`).includes(qStr) || t.unit.toLowerCase().includes(qStr))) return false;
      return true;
    });

    const grid = $('testsGrid');
    if (!list.length) {
      grid.innerHTML = `<div class="empty-card" style="grid-column:1/-1"><h3>No matching tests</h3><p>Try another unit pill or clear the search.</p></div>`;
      return;
    }

    grid.innerHTML = list.map((t, idx) => {
      let tAtt = 0, tOk = 0;
      for (const q of t.questions) {
        const a = state.attempts[q.id];
        if (a) { tAtt++; if (a.status === 'correct') tOk++; }
      }
      const pct = Math.round((tAtt / 25) * 100);
      const acc = tAtt ? `${Math.round((tOk / tAtt) * 100)}% acc` : 'Untouched';
      const tierCls = /Tier 2/i.test(t.tier) ? 'sticker-blue' : 'sticker-red';
      const tierTxt = /Tier 2/i.test(t.tier) ? 'T2' : 'T1';
      return `
        <article class="test-card" style="animation-delay:${Math.min(idx * 22, 260)}ms">
          <div class="tc-top">
            <span class="tc-num">T${String(t.num).padStart(2, '0')}</span>
            <div class="tc-badges">
              <span class="sticker ${tierCls}">${tierTxt}</span>
              <span class="sticker sticker-ink">${esc(t.unit)}</span>
            </div>
          </div>
          <div class="tc-title">${esc(t.title)}</div>
          <div class="tc-meta">
            <span>${tAtt}/25 DONE · ${acc}</span>
            <span>★ ${t.picks.length} PICKS</span>
          </div>
          <div class="tc-bar"><div class="tc-bar-fill" style="width:${pct}%"></div></div>
          ${t.keyNote ? `<div class="tc-warn">⚠ PDF KEY NOTE: heavy (A) run — check solutions</div>` : ''}
          <div class="tc-actions">
            <button type="button" class="nb-btn nb-sm nb-primary" data-act="practice" data-t="${t.num}">Practice 25</button>
            <button type="button" class="nb-btn nb-sm nb-yellow" data-act="picks" data-t="${t.num}">★ Picks (${t.picks.length})</button>
            <button type="button" class="nb-btn nb-sm" data-act="cbt" data-t="${t.num}">CBT 60m</button>
            <button type="button" class="nb-btn nb-sm" data-act="sheets" data-t="${t.num}">Full Sheets</button>
          </div>
        </article>`;
    }).join('');
  }

  // ---------- SESSION LAUNCHER ----------
  function startSession({ label, mode, ids, durationSec = 0, testNum = null }) {
    if (!ids.length) { toast('No questions in this set yet!'); return; }
    session = {
      id: Date.now(),
      label,
      mode,         // practice | picks | cbt | drill
      testNum,
      ids,
      idx: 0,
      responses: {},  // id -> user answer string
      checked: {},    // id -> { status, answer, key }
      flagged: {},    // id -> true
      solOpen: {},    // id -> true
      elapsedSec: 0,
      durationSec,    // >0 for CBT countdown
      paused: false
    };
    saveSession();
    startTimer();
    updateTopBadges();
    setView('arena');
    toast(`Loaded: ${label} (${ids.length} Qs)`);
  }

  function startTestMode(testNum, mode) {
    const t = TEST_BY_NUM[testNum];
    if (!t) return;
    if (mode === 'picks') {
      const ids = t.questions.filter((q) => q.pick).map((q) => q.id);
      startSession({ label: `T${String(t.num).padStart(2, '0')} Picks · ${t.title}`, mode: 'picks', ids, testNum });
    } else if (mode === 'cbt') {
      startSession({ label: `T${String(t.num).padStart(2, '0')} CBT · ${t.title}`, mode: 'cbt', ids: t.questions.map((q) => q.id), durationSec: 3600, testNum });
    } else {
      startSession({ label: `T${String(t.num).padStart(2, '0')} · ${t.title}`, mode: 'practice', ids: t.questions.map((q) => q.id), testNum });
    }
  }

  // ---------- TIMER ----------
  function fmtSec(s) {
    const v = Math.max(0, Math.floor(s));
    const m = Math.floor(v / 60), r = v % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }
  function updateTimerUI() {
    if (!session) return;
    const isCd = session.durationSec > 0;
    $('timerModeLbl').textContent = session.paused ? 'PAUSED' : (isCd ? 'LEFT' : 'TIME');
    $('timerDisplay').textContent = fmtSec(isCd ? (session.durationSec - session.elapsedSec) : session.elapsedSec);
    $('btnTimerToggle').classList.toggle('paused', !!session.paused);
  }
  function startTimer() {
    stopTimer();
    if (!session) return;
    timerHandle = setInterval(() => {
      if (!session || session.paused || activeView !== 'arena') return;
      session.elapsedSec++;
      updateTimerUI();
      if (session.elapsedSec % 5 === 0) saveSession();
      if (session.durationSec > 0 && session.elapsedSec >= session.durationSec) {
        stopTimer();
        toast('Time up! Submitting CBT...');
        submitSession();
      }
    }, 1000);
  }
  function stopTimer() {
    if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
  }

  // ---------- ARENA RENDER ----------
  function currentQ() {
    if (!session) return null;
    return Q_BY_ID[session.ids[session.idx]] || null;
  }

  function renderArena() {
    updateTopBadges();
    if (!session || !session.ids.length) {
      $('arenaEmpty').classList.remove('hidden');
      $('arenaActive').classList.add('hidden');
      return;
    }
    $('arenaEmpty').classList.add('hidden');
    $('arenaActive').classList.remove('hidden');

    const q = currentQ();
    if (!q) return;
    const t = TEST_BY_NUM[q.testNum];

    $('arenaModeBadge').textContent = session.mode.toUpperCase();
    $('arenaTitle').textContent = session.label;
    updateTimerUI();
    applyCardMode();
    $('zoomLabel').textContent = `${state.zoom}%`;

    // Animate slide refresh
    const card = $('qCard');
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';

    $('qNumStamp').textContent = `Q${String(session.idx + 1).padStart(2, '0')} / ${session.ids.length}`;
    $('qOriginTag').textContent = `T${String(q.testNum).padStart(2, '0')} · Q${q.qNum}`;
    $('qTypeTag').textContent = q.type === 'MCQ' ? 'MCQ · +4 / −1' : 'NUMERICAL · +4 / 0';
    $('qPickTag').classList.toggle('hidden', !q.pick);
    $('qMarkTag').classList.toggle('hidden', !session.flagged[q.id]);

    const kw = $('qKeyWarning');
    if (t.keyNote) {
      kw.textContent = `⚠ ${t.keyNote}`;
      kw.classList.remove('hidden');
    } else kw.classList.add('hidden');

    // Status badge
    const chk = session.checked[q.id];
    const sb = $('qStatusBadge');
    sb.className = 'q-status-badge';
    if (chk) {
      sb.textContent = chk.status === 'correct' ? 'CORRECT +4' : (q.type === 'MCQ' ? 'WRONG −1' : 'WRONG 0');
      sb.classList.add(chk.status === 'correct' ? 'ok' : 'bad');
    } else if (session.responses[q.id]) {
      sb.textContent = 'SAVED';
    } else sb.textContent = 'READY';

    // Bookmark button
    const isBm = !!state.bookmarks[q.id];
    $('btnBookmarkQ').textContent = isBm ? '★ Saved' : '☆ Save';
    $('btnBookmarkQ').classList.toggle('nb-yellow', isBm);

    // Question images
    const imgWidth = state.zoom === 100 ? 'auto' : `${state.zoom}%`;
    $('qImgWrap').innerHTML = q.qImgs.map((src) => `<img src="${src}" alt="HWT T${q.testNum} Q${q.qNum}" style="width:${imgWidth};max-width:${state.zoom > 100 ? 'none' : '100%'}" loading="eager" />`).join('');

    // Answer panel: MCQ vs Numerical
    const resp = session.responses[q.id] || '';
    if (q.type === 'MCQ') {
      $('mcqOptions').classList.remove('hidden');
      $('numInputWrap').classList.add('hidden');
      document.querySelectorAll('#mcqOptions .opt-card').forEach((btn) => {
        const opt = btn.dataset.opt;
        btn.classList.remove('selected', 'correct', 'wrong');
        if (chk) {
          if (opt === q.answer.toUpperCase()) btn.classList.add('correct');
          else if (opt === resp.toUpperCase() && chk.status === 'wrong') btn.classList.add('wrong');
        } else if (opt === resp.toUpperCase()) {
          btn.classList.add('selected');
        }
      });
    } else {
      $('mcqOptions').classList.add('hidden');
      $('numInputWrap').classList.remove('hidden');
      $('numAnswerInput').value = resp;
    }

    // Feedback bar
    const fb = $('feedbackBar');
    if (chk) {
      fb.classList.remove('hidden', 'ok', 'bad');
      fb.classList.add(chk.status === 'correct' ? 'ok' : 'bad');
      fb.textContent = chk.status === 'correct'
        ? `✓ EXACT MATCH! (+4 marks) — PDF Answer Key: ${q.answer}`
        : `✕ Incorrect (You entered: ${chk.answer || '—'} · PDF Answer Key: ${q.answer}). Hit S to reveal the step-by-step written solution!`;
    } else fb.classList.add('hidden');

    // Solution drawer
    const solIsOpen = !!session.solOpen[q.id];
    const solDrawer = $('solDrawer');
    solDrawer.classList.toggle('hidden', !solIsOpen);
    if (solIsOpen) {
      $('solAnsPill').textContent = `KEY: ${q.answer}`;
      $('solPageLbl').textContent = `PDF p.${q.solPage}`;
      $('solImgWrap').innerHTML = q.sImgs.map((src) => `<img src="${src}" alt="Solution T${q.testNum} Q${q.qNum}" style="width:${imgWidth};max-width:${state.zoom > 100 ? 'none' : '100%'}" />`).join('');
      $('qNoteInput').value = state.notes[q.id] || '';
    }
    $('btnToggleSolution').textContent = solIsOpen ? 'Hide Solution (S)' : '★ Solution (S)';

    // Nav buttons
    $('btnPrevQ').disabled = session.idx === 0;
    $('btnNextQ').disabled = session.idx >= session.ids.length - 1;
    $('btnMarkReview').textContent = session.flagged[q.id] ? '⚑ Unflag' : '⚑ Flag';
    $('btnMarkReview').classList.toggle('nb-yellow', !!session.flagged[q.id]);

    renderPalette();
  }

  function renderPalette() {
    if (!session) return;
    let ok = 0, bad = 0, score = 0, fl = 0;
    const html = session.ids.map((id, i) => {
      const q = Q_BY_ID[id];
      const chk = session.checked[id];
      const cls = ['pal-btn'];
      if (i === session.idx) cls.push('current');
      if (q.pick) cls.push('pick');
      if (chk) {
        if (chk.status === 'correct') { cls.push('ok'); ok++; score += 4; }
        else { cls.push('bad'); bad++; if (q.type === 'MCQ') score -= 1; }
      } else if (session.flagged[id]) { cls.push('flag'); fl++; }
      else if (session.responses[id]) cls.push('ans');
      if (session.flagged[id] && chk) fl++;
      const label = session.mode === 'drill' || session.mode === 'picks' ? `Q${q.qNum}` : String(i + 1);
      return `<button type="button" class="${cls.join(' ')}" data-idx="${i}" title="T${q.testNum} Q${q.qNum}">${label}</button>`;
    }).join('');
    $('palGrid').innerHTML = html;
    const done = ok + bad;
    $('palProgress').textContent = `${done}/${session.ids.length}`;
    $('palScore').textContent = score;
    $('palAcc').textContent = done ? `${Math.round((ok / done) * 100)}%` : '—';
    $('palFlagged').textContent = fl;
  }

  function checkCurrentAnswer() {
    const q = currentQ();
    if (!q || !session) return;
    let val = session.responses[q.id] || '';
    if (q.type === 'NUMERICAL') {
      val = $('numAnswerInput').value.trim();
      session.responses[q.id] = val;
    }
    if (!val) { toast('Select an option or enter a number first!'); return; }

    const ok = isCorrectAnswer(q, val);
    session.checked[q.id] = { status: ok ? 'correct' : 'wrong', answer: val, key: q.answer };
    const prev = state.attempts[q.id];
    state.attempts[q.id] = { status: ok ? 'correct' : 'wrong', answer: val, ts: Date.now(), count: (prev?.count || 0) + 1 };
    saveState();
    saveSession();

    if (ok) {
      beep(660, 0.09, 'triangle', 0.06);
      setTimeout(() => beep(880, 0.11, 'triangle', 0.05), 60);
    } else {
      beep(210, 0.16, 'sawtooth', 0.04);
      const card = $('qCard');
      card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
    }
    renderArena();
  }

  function submitSession() {
    if (!session) return;
    stopTimer();
    let attempted = 0, correct = 0, wrong = 0, score = 0;
    const rows = [];
    for (const id of session.ids) {
      const q = Q_BY_ID[id];
      const resp = session.responses[id] || '';
      let chk = session.checked[id];
      if (!chk && resp) {
        const ok = isCorrectAnswer(q, resp);
        chk = { status: ok ? 'correct' : 'wrong', answer: resp, key: q.answer };
        session.checked[id] = chk;
        const prev = state.attempts[id];
        state.attempts[id] = { status: chk.status, answer: resp, ts: Date.now(), count: (prev?.count || 0) + 1 };
      }
      if (chk) {
        attempted++;
        if (chk.status === 'correct') { correct++; score += 4; }
        else { wrong++; if (q.type === 'MCQ') score -= 1; }
      }
      rows.push({ q, resp, chk });
    }
    const maxScore = session.ids.length * 4;
    state.history.unshift({
      ts: Date.now(),
      label: session.label,
      mode: session.mode,
      total: session.ids.length,
      attempted,
      correct,
      wrong,
      score,
      maxScore,
      secs: session.elapsedSec
    });
    if (state.history.length > 60) state.history.length = 60;
    saveState();

    // Populate Result Modal
    $('resTitle').textContent = `${session.label} — Complete`;
    $('resKpis').innerHTML = `
      <div class="res-kpi"><div class="hud-k">SCORE</div><div class="hud-v">${score}<small>/${maxScore}</small></div></div>
      <div class="res-kpi"><div class="hud-k">CORRECT</div><div class="hud-v" style="color:var(--green)">${correct}</div></div>
      <div class="res-kpi"><div class="hud-k">WRONG</div><div class="hud-v" style="color:var(--danger)">${wrong}</div></div>
      <div class="res-kpi"><div class="hud-k">TIME</div><div class="hud-v">${fmtSec(session.elapsedSec)}</div></div>`;
    $('resTableWrap').innerHTML = `
      <table class="nb-table">
        <thead><tr><th>Q</th><th>Type</th><th>Yours</th><th>Key</th><th>Result</th><th>Action</th></tr></thead>
        <tbody>
          ${rows.map((r, i) => `
            <tr>
              <td>T${r.q.testNum}·Q${r.q.qNum}</td>
              <td>${r.q.type === 'MCQ' ? 'MCQ' : 'NUM'}</td>
              <td>${esc(r.resp || '—')}</td>
              <td><strong>${esc(r.q.answer)}</strong></td>
              <td>${r.chk ? (r.chk.status === 'correct' ? '✓ +4' : (r.q.type === 'MCQ' ? '✕ −1' : '✕ 0')) : 'Skipped'}</td>
              <td><button type="button" class="nb-btn nb-xs" data-jump-idx="${i}">View Sol</button></td>
            </tr>`).join('')}
        </tbody>
      </table>`;

    $('resTableWrap').querySelectorAll('[data-jump-idx]').forEach((b) => {
      b.onclick = () => {
        const i = parseInt(b.dataset.jumpIdx, 10);
        session.idx = i;
        session.solOpen[session.ids[i]] = true;
        saveSession();
        $('modalResult').classList.add('hidden');
        renderArena();
      };
    });

    $('btnResReviewWrong').onclick = () => {
      const wrongIds = rows.filter((r) => r.chk && r.chk.status === 'wrong').map((r) => r.q.id);
      $('modalResult').classList.add('hidden');
      if (!wrongIds.length) { toast('Zero wrong answers — beast mode!'); return; }
      startSession({ label: `Review Wrong · ${session.label}`, mode: 'drill', ids: wrongIds });
    };

    $('modalResult').classList.remove('hidden');
    updateTopBadges();
  }

  // ---------- FULL SHEETS VIEWER ----------
  function populateTestSelects() {
    const opts = DATA.tests.map((t) => `<option value="${t.num}">T${String(t.num).padStart(2, '0')} · ${esc(t.title)}</option>`).join('');
    $('sheetTestSelect').innerHTML = opts;
    $('formulaTestSelect').innerHTML = opts;
  }

  function renderSheets() {
    const t = TEST_BY_NUM[sheetState.testNum] || DATA.tests[0];
    $('sheetTestSelect').value = String(t.num);
    document.querySelectorAll('#sheetTabs .unit-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.kind === sheetState.kind);
    });
    const arr = sheetState.kind === 'q' ? t.qPages : (sheetState.kind === 'ak' ? [t.akPage] : t.solPages);
    const numArr = sheetState.kind === 'q' ? t.qPageNums : (sheetState.kind === 'ak' ? [t.akPageNum] : t.solPageNums);
    sheetState.pageIdx = Math.max(0, Math.min(sheetState.pageIdx, arr.length - 1));
    $('sheetImage').src = arr[sheetState.pageIdx];
    $('sheetPageInd').textContent = `${sheetState.pageIdx + 1}/${arr.length} (p.${numArr[sheetState.pageIdx]})`;
    $('btnSheetPrev').disabled = sheetState.pageIdx === 0;
    $('btnSheetNext').disabled = sheetState.pageIdx >= arr.length - 1;
  }

  // ---------- VAULT ----------
  function getVaultIds() {
    const out = [];
    for (const t of DATA.tests) {
      for (const q of t.questions) {
        const a = state.attempts[q.id];
        if (vaultFilter === 'wrong' && a?.status === 'wrong') out.push(q.id);
        else if (vaultFilter === 'bookmarked' && state.bookmarks[q.id]) out.push(q.id);
        else if (vaultFilter === 'noted' && (state.notes[q.id] || '').trim()) out.push(q.id);
        else if (vaultFilter === 'all' && a) out.push(q.id);
      }
    }
    return out;
  }

  function renderVault() {
    document.querySelectorAll('#vaultFilterPills .unit-pill').forEach((b) => {
      b.classList.toggle('active', b.dataset.vf === vaultFilter);
    });
    const ids = getVaultIds();
    const wrap = $('vaultList');
    if (!ids.length) {
      wrap.innerHTML = `<div class="empty-card" style="grid-column:1/-1"><h3>Nothing here yet</h3><p>Solve questions, flag tough ones, or jot a 1-line takeaway to build your revision vault.</p></div>`;
      return;
    }
    wrap.innerHTML = ids.slice(0, 120).map((id) => {
      const q = Q_BY_ID[id];
      const t = TEST_BY_NUM[q.testNum];
      const a = state.attempts[id];
      const note = state.notes[id] || '';
      return `
        <article class="vault-item">
          <div class="vi-top">
            <span class="tc-num">T${String(q.testNum).padStart(2, '0')}·Q${q.qNum}</span>
            <span class="sticker ${a?.status === 'correct' ? 'sticker-green' : (a?.status === 'wrong' ? 'sticker-red' : 'sticker-yellow')}">${a ? a.status.toUpperCase() : 'SAVED'}</span>
          </div>
          <div style="font-weight:900;font-size:14px">${esc(t.title)}</div>
          <div class="tc-meta"><span>${q.type} · KEY: ${esc(q.answer)}</span>${q.pick ? '<span>★ PICK</span>' : ''}</div>
          ${note ? `<div class="vi-note">📝 ${esc(note)}</div>` : ''}
          <button type="button" class="nb-btn nb-sm nb-primary" data-open-id="${id}">Open Question + Solution →</button>
        </article>`;
    }).join('');
    wrap.querySelectorAll('[data-open-id]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.openId;
        const idx = ids.indexOf(id);
        startSession({ label: `Vault · ${vaultFilter.toUpperCase()}`, mode: 'drill', ids });
        session.idx = Math.max(0, idx);
        session.solOpen[id] = true;
        saveSession();
        renderArena();
      };
    });
  }

  // ---------- ANALYTICS ----------
  function renderAnalytics() {
    const unitStats = {};
    const testRows = [];
    for (const t of DATA.tests) {
      if (!unitStats[t.unit]) unitStats[t.unit] = { att: 0, ok: 0, total: 0 };
      let att = 0, ok = 0;
      for (const q of t.questions) {
        unitStats[t.unit].total++;
        const a = state.attempts[q.id];
        if (a) {
          att++; unitStats[t.unit].att++;
          if (a.status === 'correct') { ok++; unitStats[t.unit].ok++; }
        }
      }
      testRows.push({ t, att, ok, pct: att ? Math.round((ok / att) * 100) : 0 });
    }
    $('unitBars').innerHTML = Object.entries(unitStats).map(([u, s]) => {
      const pct = s.att ? Math.round((s.ok / s.att) * 100) : 0;
      return `
        <div class="bar-row">
          <span>${esc(u)}</span>
          <div class="bar-track"><div class="bar-fill ${pct >= 70 ? 'good' : ''}" style="width:${pct}%"></div></div>
          <span class="bar-val">${s.att ? pct + '%' : '—'} (${s.att}/${s.total})</span>
        </div>`;
    }).join('');

    $('testBars').innerHTML = testRows.map(({ t, att, pct }) => `
      <div class="bar-row">
        <span>T${String(t.num).padStart(2, '0')} ${esc(t.title.split('—')[0].trim().slice(0, 14))}</span>
        <div class="bar-track"><div class="bar-fill ${pct >= 70 ? 'good' : ''}" style="width:${pct}%"></div></div>
        <span class="bar-val">${att ? pct + '%' : '—'} (${att}/25)</span>
      </div>`).join('');

    if (!state.history.length) {
      $('historyTableWrap').innerHTML = '<p class="sec-sub">No submitted sessions yet — submit a test or drill to log it here.</p>';
    } else {
      $('historyTableWrap').innerHTML = `
        <table class="nb-table">
          <thead><tr><th>Date</th><th>Session</th><th>Mode</th><th>Score</th><th>✓ / ✕</th><th>Time</th></tr></thead>
          <tbody>
            ${state.history.map((h) => `
              <tr>
                <td>${new Date(h.ts).toLocaleDateString()}</td>
                <td>${esc(h.label)}</td>
                <td>${esc(h.mode.toUpperCase())}</td>
                <td><strong>${h.score}/${h.maxScore}</strong></td>
                <td>${h.correct} / ${h.wrong}</td>
                <td>${fmtSec(h.secs)}</td>
              </tr>`).join('')}
          </tbody>
        </table>`;
    }
  }

  // ---------- FORMULAS MODAL ----------
  function openFormulas(testNum) {
    const tn = testNum || currentQ()?.testNum || sheetState.testNum || 1;
    $('formulaTestSelect').value = String(tn);
    renderFormulaContent(tn);
    $('modalFormulas').classList.remove('hidden');
  }
  function renderFormulaContent(tn) {
    const t = TEST_BY_NUM[tn] || DATA.tests[0];
    const formulas = t.formulas || [];
    let html = formulas.length
      ? formulas.map((f) => `<div class="f-card">${esc(f)}</div>`).join('')
      : '<div class="f-card">No summary formulas recorded yet.</div>';
    if (t.omittedNote) html += `<div class="f-note">📌 Scope Note: ${esc(t.omittedNote)}</div>`;
    if (t.keyNote) html += `<div class="f-note">⚠ ${esc(t.keyNote)}</div>`;
    $('formulaContent').innerHTML = html;
  }

  // ---------- SCRATCHPAD ----------
  function initPad() {
    const cv = $('padCanvas');
    const ctx = cv.getContext('2d');
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    let drawing = false, color = '#111318', erasing = false;

    const getPt = (e) => {
      const r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (cv.width / r.width), y: (e.clientY - r.top) * (cv.height / r.height) };
    };
    cv.addEventListener('pointerdown', (e) => {
      drawing = true;
      const p = getPt(e);
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      ctx.strokeStyle = erasing ? '#fffdf8' : color;
      ctx.lineWidth = erasing ? 18 : 2.6;
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = getPt(e);
      ctx.lineTo(p.x, p.y); ctx.stroke();
    });
    cv.addEventListener('pointerup', () => { drawing = false; });

    document.querySelectorAll('.pad-dot').forEach((d) => {
      d.onclick = () => {
        erasing = false;
        color = d.dataset.color;
        document.querySelectorAll('.pad-dot').forEach((x) => x.classList.remove('active'));
        d.classList.add('active');
        $('btnPadErase').classList.remove('nb-yellow');
      };
    });
    $('btnPadErase').onclick = () => {
      erasing = !erasing;
      $('btnPadErase').classList.toggle('nb-yellow', erasing);
    };
    $('btnPadClear').onclick = () => { ctx.clearRect(0, 0, cv.width, cv.height); };
    $('btnPadClose').onclick = () => $('padDrawer').classList.add('hidden');
  }

  // ---------- EVENTS ----------
  function bindEvents() {
    $('btnSwitchToNeha').onclick = switchBackToNeha;
    $('hwtBrandHome').onclick = () => setView('dashboard');

    document.querySelectorAll('#hwtNav .nav-pill').forEach((b) => {
      b.onclick = () => setView(b.dataset.view);
    });

    $('btnThemeCycle').onclick = () => {
      const i = (THEMES.indexOf(state.theme) + 1) % THEMES.length;
      state.theme = THEMES[i];
      saveState(); applyTheme();
      toast(`Artstyle: ${THEME_LABELS[state.theme]}`);
    };

    $('btnOpenFormulas').onclick = () => openFormulas();
    $('btnArenaFormulas').onclick = () => openFormulas();
    $('formulaTestSelect').onchange = (e) => renderFormulaContent(parseInt(e.target.value, 10));
    $('btnOpenBackup').onclick = () => { $('inpHwtExamDate').value = state.examDate; $('modalBackup').classList.remove('hidden'); };
    $('btnOpenHelp').onclick = () => $('modalHelp').classList.remove('hidden');
    $('cdBox').onclick = () => $('modalBackup').classList.remove('hidden');

    document.querySelectorAll('.modal-close').forEach((b) => {
      b.onclick = () => $(b.dataset.close).classList.add('hidden');
    });
    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => { if (e.target === bd) bd.classList.add('hidden'); });
    });

    // Dashboard filters & quick launch
    document.querySelectorAll('#unitPills .unit-pill').forEach((b) => {
      b.onclick = () => {
        unitFilter = b.dataset.unit;
        document.querySelectorAll('#unitPills .unit-pill').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        renderDashboard();
      };
    });
    $('testSearch').oninput = (e) => { searchQuery = e.target.value; renderDashboard(); };

    $('testsGrid').onclick = (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const tn = parseInt(btn.dataset.t, 10);
      const act = btn.dataset.act;
      if (act === 'sheets') { sheetState = { testNum: tn, kind: 'q', pageIdx: 0 }; setView('sheets'); }
      else startTestMode(tn, act);
    };

    $('btnQuickPicks').onclick = () => {
      const unattempted = [];
      for (const t of DATA.tests) for (const q of t.questions) if (q.pick && !state.attempts[q.id]) unattempted.push(q.id);
      const pool = unattempted.length ? unattempted.slice(0, 20) : DATA.tests.flatMap((t) => t.questions.filter((q) => q.pick).map((q) => q.id)).slice(0, 20);
      startSession({ label: 'Must-Do Picks Sprint', mode: 'picks', ids: pool });
    };
    $('btnQuickMistakes').onclick = () => {
      const ids = Object.keys(state.attempts).filter((id) => state.attempts[id].status === 'wrong' && Q_BY_ID[id]);
      if (!ids.length) { toast('Zero mistakes logged yet — awesome!'); return; }
      startSession({ label: 'Mistakes Revision', mode: 'drill', ids });
    };
    $('btnQuickNext').onclick = () => {
      const next = DATA.tests.find((t) => t.questions.some((q) => !state.attempts[q.id])) || DATA.tests[0];
      startTestMode(next.num, 'practice');
    };
    $('btnQuickResume').onclick = () => { startTimer(); setView('arena'); };
    $('btnEmptyGoDash').onclick = () => setView('dashboard');

    // Arena controls
    $('btnTimerToggle').onclick = () => { if (!session) return; session.paused = !session.paused; updateTimerUI(); saveSession(); };
    $('btnZoomOut').onclick = () => { state.zoom = Math.max(70, state.zoom - 15); saveState(); renderArena(); };
    $('btnZoomIn').onclick = () => { state.zoom = Math.min(190, state.zoom + 15); saveState(); renderArena(); };
    $('btnCardMode').onclick = () => {
      state.cardMode = CARD_MODES[(CARD_MODES.indexOf(state.cardMode) + 1) % CARD_MODES.length];
      saveState(); applyCardMode();
    };
    $('btnBookmarkQ').onclick = () => {
      const q = currentQ(); if (!q) return;
      if (state.bookmarks[q.id]) delete state.bookmarks[q.id]; else state.bookmarks[q.id] = true;
      saveState(); renderArena(); toast(state.bookmarks[q.id] ? 'Bookmarked!' : 'Removed bookmark');
    };
    $('btnTogglePad').onclick = () => $('padDrawer').classList.toggle('hidden');
    $('btnViewFullSheet').onclick = () => {
      const q = currentQ(); if (!q) return;
      sheetState = { testNum: q.testNum, kind: 'q', pageIdx: 0 };
      setView('sheets');
    };
    $('btnSolOpenSheet').onclick = () => {
      const q = currentQ(); if (!q) return;
      const t = TEST_BY_NUM[q.testNum];
      const pi = Math.max(0, t.solPageNums.indexOf(q.solPage));
      sheetState = { testNum: q.testNum, kind: 'sol', pageIdx: pi };
      setView('sheets');
    };
    $('btnSubmitSession').onclick = submitSession;

    // MCQ
    document.querySelectorAll('#mcqOptions .opt-card').forEach((btn) => {
      btn.onclick = () => {
        const q = currentQ(); if (!q || !session || q.type !== 'MCQ') return;
        session.responses[q.id] = btn.dataset.opt;
        delete session.checked[q.id];
        saveSession();
        renderArena();
      };
    });

    // Numerical keypad
    $('numAnswerInput').addEventListener('input', () => {
      const q = currentQ(); if (!q || !session) return;
      session.responses[q.id] = $('numAnswerInput').value;
      saveSession();
    });
    $('btnNumClear').onclick = () => {
      const q = currentQ(); if (!q || !session) return;
      $('numAnswerInput').value = '';
      delete session.responses[q.id];
      delete session.checked[q.id];
      saveSession(); renderArena();
    };
    $('numKeypad').onclick = (e) => {
      const b = e.target.closest('button[data-k]'); if (!b) return;
      const k = b.dataset.k;
      const inp = $('numAnswerInput');
      if (k === 'BK') inp.value = inp.value.slice(0, -1);
      else if (k === 'CLR') inp.value = '';
      else if (k === '-' && inp.value.startsWith('-')) inp.value = inp.value.slice(1);
      else if (k === '-') inp.value = '-' + inp.value;
      else if (k === '.' && inp.value.includes('.')) return;
      else inp.value += k;
      inp.dispatchEvent(new Event('input'));
    };

    $('btnPrevQ').onclick = () => { if (session && session.idx > 0) { session.idx--; saveSession(); renderArena(); } };
    $('btnNextQ').onclick = () => { if (session && session.idx < session.ids.length - 1) { session.idx++; saveSession(); renderArena(); } };
    $('btnMarkReview').onclick = () => {
      const q = currentQ(); if (!q || !session) return;
      if (session.flagged[q.id]) delete session.flagged[q.id]; else session.flagged[q.id] = true;
      saveSession(); renderArena();
    };
    $('btnClearResp').onclick = () => {
      const q = currentQ(); if (!q || !session) return;
      delete session.responses[q.id]; delete session.checked[q.id];
      saveSession(); renderArena();
    };
    $('btnCheckAnswer').onclick = checkCurrentAnswer;
    $('btnToggleSolution').onclick = () => {
      const q = currentQ(); if (!q || !session) return;
      if (session.solOpen[q.id]) delete session.solOpen[q.id]; else session.solOpen[q.id] = true;
      saveSession(); renderArena();
    };
    $('btnSolClose').onclick = () => {
      const q = currentQ(); if (!q || !session) return;
      delete session.solOpen[q.id]; saveSession(); renderArena();
    };
    $('btnSaveNote').onclick = () => {
      const q = currentQ(); if (!q) return;
      const txt = $('qNoteInput').value.trim();
      if (txt) state.notes[q.id] = txt; else delete state.notes[q.id];
      saveState(); toast('Note saved!');
    };
    $('palGrid').onclick = (e) => {
      const b = e.target.closest('button[data-idx]'); if (!b || !session) return;
      session.idx = parseInt(b.dataset.idx, 10);
      saveSession(); renderArena();
    };

    // Sheets
    $('sheetTestSelect').onchange = (e) => { sheetState.testNum = parseInt(e.target.value, 10); sheetState.pageIdx = 0; renderSheets(); };
    document.querySelectorAll('#sheetTabs .unit-pill').forEach((b) => {
      b.onclick = () => { sheetState.kind = b.dataset.kind; sheetState.pageIdx = 0; renderSheets(); };
    });
    $('btnSheetPrev').onclick = () => { if (sheetState.pageIdx > 0) { sheetState.pageIdx--; renderSheets(); } };
    $('btnSheetNext').onclick = () => { sheetState.pageIdx++; renderSheets(); };
    $('btnSheetLaunch').onclick = () => startTestMode(sheetState.testNum, 'practice');

    // Vault
    document.querySelectorAll('#vaultFilterPills .unit-pill').forEach((b) => {
      b.onclick = () => { vaultFilter = b.dataset.vf; renderVault(); };
    });
    $('btnDrillVault').onclick = () => {
      const ids = getVaultIds();
      startSession({ label: `Vault · ${vaultFilter.toUpperCase()}`, mode: 'drill', ids });
    };

    // Result modal
    $('btnResDashboard').onclick = () => { $('modalResult').classList.add('hidden'); setView('dashboard'); };

    // Backup & Settings
    $('inpHwtExamDate').onchange = (e) => {
      if (e.target.value) { state.examDate = e.target.value; saveState(); updateCountdown(); toast('Target date updated!'); }
    };
    $('btnExportJSON').onclick = () => {
      const blob = new Blob([JSON.stringify({ app: 'eklavya-hwt-studio', version: 1, state }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `hwt-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      toast('Exported HWT backup JSON');
    };
    $('inpImportJSON').onchange = (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(String(r.result));
          if (parsed.state) {
            state = Object.assign(defaultState(), parsed.state);
            saveState(); applyTheme(); renderDashboard();
            toast('Backup restored!');
          } else toast('Invalid backup format');
        } catch { toast('Failed to parse JSON'); }
      };
      r.readAsText(f);
    };
    $('btnResetHWT').onclick = () => {
      if (!confirm('Reset ALL Eklavya HWT Studio progress? (Neha Mam PYQ Studio will NOT be touched.)')) return;
      state = defaultState(); session = null;
      saveState(); saveSession();
      $('modalBackup').classList.add('hidden');
      setView('dashboard');
      toast('HWT progress reset');
    };
    $('btnExportCSV').onclick = () => {
      const rows = [['Date', 'Label', 'Mode', 'Score', 'MaxScore', 'Correct', 'Wrong', 'Seconds']];
      for (const h of state.history) rows.push([new Date(h.ts).toISOString(), `"${h.label}"`, h.mode, h.score, h.maxScore, h.correct, h.wrong, h.secs]);
      const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `hwt-history-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
    };

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      const inInput = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
        $('padDrawer').classList.add('hidden');
        return;
      }
      if (inInput) {
        if (e.key === 'Enter' && e.target.id === 'numAnswerInput') checkCurrentAnswer();
        if (e.key === 'Enter' && e.target.id === 'qNoteInput') $('btnSaveNote').click();
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'g') { e.preventDefault(); openFormulas(); return; }
      if (k === '?') { $('modalHelp').classList.remove('hidden'); return; }
      if (activeView === 'sheets') {
        if (e.key === 'ArrowLeft') $('btnSheetPrev').click();
        if (e.key === 'ArrowRight') $('btnSheetNext').click();
        return;
      }
      if (activeView !== 'arena' || !session) return;
      const q = currentQ(); if (!q) return;
      if (e.key === 'ArrowLeft' || k === 'j') $('btnPrevQ').click();
      else if (e.key === 'ArrowRight' || k === 'k') $('btnNextQ').click();
      else if (e.key === 'Enter') checkCurrentAnswer();
      else if (k === 's') $('btnToggleSolution').click();
      else if (k === 'f') $('btnMarkReview').click();
      else if (k === 'b') $('btnBookmarkQ').click();
      else if (k === 'p') $('btnTogglePad').click();
      else if (q.type === 'MCQ' && ['a', 'b', 'c', 'd', '1', '2', '3', '4'].includes(k)) {
        const map = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', a: 'A', b: 'B', c: 'C', d: 'D' };
        session.responses[q.id] = map[k];
        delete session.checked[q.id];
        saveSession(); renderArena();
      }
    });
  }

  // ---------- INIT ----------
  populateTestSelects();
  applyTheme();
  initPad();
  bindEvents();
  if (session) startTimer();
  renderDashboard();
  playEntranceShutterIfNeeded();
})();
