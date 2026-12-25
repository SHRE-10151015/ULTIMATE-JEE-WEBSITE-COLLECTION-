(() => {
  'use strict';

  /* ============================================================
     DATA LOADING (Seamless dual support: QRP_QUESTIONS + QRP_DATA)
     ============================================================ */
  const RAW_DATA = window.QRP_DATA && Array.isArray(window.QRP_DATA.sets) ? window.QRP_DATA : { sets: [] };
  const RAW_QS = window.QRP_QUESTIONS && Array.isArray(window.QRP_QUESTIONS.questions) ? window.QRP_QUESTIONS : null;
  const HAS_INTERACTIVE = !!(RAW_QS && RAW_QS.questions.length > 0);

  const STORE_KEY = 'qrp_studio_v2';
  const SUBJECTS = ['Physics', 'Chemistry', 'Maths'];
  const SUBJ_COLORS = { Physics: '#38bdf8', Chemistry: '#10b981', Maths: '#f43f5e' };
  const RANKS = [
    { minLv: 1, name: 'CALIBRANT' },
    { minLv: 3, name: 'CONTENDER' },
    { minLv: 6, name: 'TACTICIAN' },
    { minLv: 10, name: 'RANKER' },
    { minLv: 15, name: 'TOP 500' },
    { minLv: 22, name: 'TOP 100' },
    { minLv: 30, name: 'AIR 1' }
  ];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const todayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const yesterdayIso = () => {
    const d = new Date(Date.now() - 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const daysAgoIso = (n) => {
    const d = new Date(Date.now() - n * 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const fmtTime = (sec) => {
    const s = Math.max(0, Math.round(sec || 0));
    const m = Math.floor(s / 60);
    return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  /* Build unified indexes */
  const dataSetMap = new Map(RAW_DATA.sets.map((s) => [s.id, s]));
  const qSets = (HAS_INTERACTIVE && Array.isArray(RAW_QS.sets) && RAW_QS.sets.length ? RAW_QS.sets : RAW_DATA.sets).map((s) => {
    const fb = dataSetMap.get(s.id) || {};
    const topics = Array.isArray(s.topics) && s.topics.length
      ? s.topics
      : String(s.title || '').split(',').map((t) => t.trim()).filter(Boolean);
    const keyPages = Array.isArray(s.keyPages) && s.keyPages.length
      ? s.keyPages
      : (Array.isArray(fb.aPages) ? fb.aPages : []);
    return {
      id: s.id,
      subject: s.subject,
      code: s.code,
      num: s.num,
      title: s.title || fb.title || s.code,
      topics,
      qCount: Number.isFinite(s.qCount) ? s.qCount : 0,
      keyCount: Number.isFinite(s.keyCount) ? s.keyCount : 0,
      keyPages,
      qPages: Array.isArray(fb.qPages) ? fb.qPages : []
    };
  });
  const setMap = new Map(qSets.map((s) => [s.id, s]));

  const QUESTIONS = HAS_INTERACTIVE
    ? RAW_QS.questions.map((q) => {
        const set = setMap.get(q.setId);
        return {
          id: q.id,
          setId: q.setId,
          subject: q.subject || (set ? set.subject : 'Physics'),
          code: q.code || (set ? set.code : ''),
          qNum: q.qNum || 1,
          chapter: q.chapter || (set && set.topics[0]) || 'Mixed',
          type: (q.type === 'multi' || q.type === 'num') ? q.type : 'mcq',
          ans: String(q.ans ?? '').trim(),
          hasKey: q.hasKey !== false && String(q.ans ?? '').trim().length > 0,
          difficulty: String(q.difficulty || 'hard').toLowerCase(),
          qImgs: Array.isArray(q.qImgs) && q.qImgs.length ? q.qImgs : (q.fullQPage ? [q.fullQPage] : []),
          fullQPage: q.fullQPage || '',
          keyPage: q.keyPage || (set && set.keyPages[0]) || '',
          preview: String(q.preview || '').trim()
        };
      })
    : [];
  const qMap = new Map(QUESTIONS.map((q) => [q.id, q]));
  const qsBySet = new Map();
  for (const s of qSets) qsBySet.set(s.id, []);
  for (const q of QUESTIONS) {
    if (!qsBySet.has(q.setId)) qsBySet.set(q.setId, []);
    qsBySet.get(q.setId).push(q);
  }
  for (const [sid, list] of qsBySet.entries()) {
    list.sort((a, b) => a.qNum - b.qNum);
    const s = setMap.get(sid);
    if (s && !s.qCount) s.qCount = list.length;
    if (s && !s.keyCount) s.keyCount = list.filter((x) => x.hasKey).length;
  }

  /* ============================================================
     PERSISTENT STATE (localStorage: qrp_studio_v2)
     ============================================================ */
  const defaultState = () => ({
    version: 2,
    invert: false,
    muted: false,
    xp: 0,
    streak: 0,
    bestStreak: 0,
    attempts: {},     // qId -> { status: 'try1'|'correct'|'wrong', tries: 0..2, picked: '', crossed: [], correct: bool, timeSec: n, date: 'YYYY-MM-DD', firstTry: bool, lastWrong: '' }
    mistakes: {},     // qId -> { date: 'YYYY-MM-DD', wrongAns: '', cleared: false }
    saved: {},        // qId -> true
    revisit: {},      // qId -> true
    notes: {},        // qId -> string
    setsDone: {}      // setId -> true (manual done for Full Sheet mode)
  });

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      const base = defaultState();
      return Object.assign(base, raw, {
        attempts: raw.attempts && typeof raw.attempts === 'object' ? raw.attempts : {},
        mistakes: raw.mistakes && typeof raw.mistakes === 'object' ? raw.mistakes : {},
        saved: raw.saved && typeof raw.saved === 'object' ? raw.saved : {},
        revisit: raw.revisit && typeof raw.revisit === 'object' ? raw.revisit : {},
        notes: raw.notes && typeof raw.notes === 'object' ? raw.notes : {},
        setsDone: raw.setsDone && typeof raw.setsDone === 'object' ? raw.setsDone : {}
      });
    } catch {
      return defaultState();
    }
  }
  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {}
  }

  let state = loadState();

  /* Level & Rank math */
  function xpForLevel(lv) { return 100 + (lv - 1) * 45; }
  function computeLevel(xp) {
    let lv = 1;
    let rem = Math.max(0, Math.floor(xp || 0));
    while (rem >= xpForLevel(lv)) {
      rem -= xpForLevel(lv);
      lv++;
    }
    const need = xpForLevel(lv);
    let rank = RANKS[0].name;
    for (const r of RANKS) if (lv >= r.minLv) rank = r.name;
    return { lv, rem, need, pct: Math.min(100, Math.round((rem / need) * 100)), rank };
  }

  /* ============================================================
     RUNTIME UI STATE
     ============================================================ */
  let currentView = 'dashboard'; // 'dashboard' | 'arena' | 'deck' | 'vault' | 'analytics'
  let subjFilter = 'All';
  let searchQ = '';
  let vaultTab = 'mistakes';     // 'mistakes' | 'saved' | 'revisit' | 'notes'
  let vaultSubj = 'All';
  let vaultDate = 'all';         // 'all' | 'today' | 'yesterday' | '7d' | 'YYYY-MM-DD'
  let vaultSearch = '';
  let vaultShowAns = false;
  let chapSort = 'weakest';

  let queue = [];                // array of question IDs
  let queueLabel = 'Practice';
  let qIdx = 0;
  let activeSetId = null;        // current set ID (for Full Sheet + Key Drawer)
  let sheetMode = false;         // true when viewing full PDF pages
  let fullPagePeek = false;      // F toggle inside Arena/Deck
  let palOpen = window.innerWidth > 900;
  let palFilter = 'all';
  let keyOpen = false;
  let zoomPct = 100;
  let lbZoomPct = 100;
  let pendingSelection = new Set(); // for multi or pre-checked picks in Arena
  let deckDir = 1;               // 1 down/next, -1 up/prev

  // Live timer
  let qTimerSec = 0;
  let timerRunning = false;
  let timerInterval = null;

  // Session metrics
  let sessionStats = { label: '', seen: new Set(), right: 0, wrong: 0, misses: [], xp: 0, peakStreak: 0 };

  // Scratchpad state
  let padOpen = false;
  let padColor = '#22d3ee';
  let padSize = 2.5;
  let padEraser = false;
  let padGrid = false;
  let padHistory = [];
  let padDrawing = false;
  let padLast = null;

  /* ============================================================
     WEB AUDIO SFX ENGINE (Zero-dependency)
     ============================================================ */
  let audioCtx = null;
  function getAC() {
    if (state.muted) return null;
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch { return null; }
  }
  function tone(freq, dur, type = 'sine', gainVal = 0.08, delay = 0, freqEnd = null) {
    const ac = getAC();
    if (!ac) return;
    try {
      const t = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gainVal, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {}
  }
  function sfxTick() { tone(760, 0.045, 'triangle', 0.03, 0, 520); }
  function sfxCorrect(streak, try2) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const base = scale[Math.min(Math.max(0, streak - 1), scale.length - 1)];
    if (try2) {
      tone(base * 0.85, 0.16, 'triangle', 0.075, 0);
      tone(base, 0.22, 'sine', 0.065, 0.07);
    } else {
      tone(base, 0.18, 'triangle', 0.09, 0);
      tone(base * 1.25, 0.24, 'sine', 0.07, 0.065);
    }
  }
  function sfxTry1() { tone(240, 0.14, 'sawtooth', 0.05, 0, 150); }
  function sfxMiss() {
    tone(190, 0.18, 'sawtooth', 0.06, 0, 115);
    tone(135, 0.24, 'triangle', 0.06, 0.08, 78);
  }
  function sfxLevelUp() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(f, 0.34, 'triangle', 0.08, i * 0.075);
    });
  }

  /* ============================================================
     TOASTS & SPARK BURST
     ============================================================ */
  function toast(msg, kind = 'cyan', ms = 2400) {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.textContent = msg;
    $('toastStack').appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.18s ease';
      setTimeout(() => el.remove(), 200);
    }, ms);
  }

  function spawnSparks(container) {
    if (!container) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const colors = ['#22d3ee', '#818cf8', '#10b981', '#f8fafc'];
    const cx = container.clientWidth / 2;
    const cy = container.clientHeight * 0.45;
    for (let i = 0; i < 16; i++) {
      const dot = document.createElement('span');
      dot.className = 'spark-dot';
      const angle = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.25;
      const dist = 55 + Math.random() * 85;
      dot.style.left = `${cx}px`;
      dot.style.top = `${cy}px`;
      dot.style.background = colors[i % colors.length];
      dot.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      dot.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
      container.appendChild(dot);
      setTimeout(() => dot.remove(), 600);
    }
  }

  function triggerRecoil(el) {
    if (!el) return;
    el.classList.remove('recoil');
    void el.offsetWidth;
    el.classList.add('recoil');
  }

  /* ============================================================
     ANSWER PARSING & GRADING ENGINE
     ============================================================ */
  function normalizeLetterSet(str) {
    const clean = String(str || '').toUpperCase().replace(/[^A-D]/g, '');
    return Array.from(new Set(clean.split(''))).sort().join('');
  }

  function parseNumericValue(str) {
    const s = String(str ?? '').trim().replace(/−/g, '-').replace(/,/g, '');
    if (!s) return NaN;
    if (/^-?\d+(\.\d+)?\s*\/\s*-?\d+(\.\d+)?$/.test(s)) {
      const [n, d] = s.split('/').map(Number);
      return d !== 0 ? n / d : NaN;
    }
    const v = Number(s);
    return Number.isFinite(v) ? v : NaN;
  }

  function checkAnswer(q, userRaw) {
    if (!q.hasKey) return { valid: false, correct: false };
    if (q.type === 'mcq') {
      const u = normalizeLetterSet(userRaw).slice(0, 1);
      const k = normalizeLetterSet(q.ans).slice(0, 1);
      return { valid: !!u, correct: u && k && u === k, normalized: u };
    }
    if (q.type === 'multi') {
      const u = normalizeLetterSet(userRaw);
      const k = normalizeLetterSet(q.ans);
      return { valid: !!u, correct: u && k && u === k, normalized: u };
    }
    // numerical
    const uVal = parseNumericValue(userRaw);
    if (!Number.isFinite(uVal)) return { valid: false, correct: false };
    const keyStr = String(q.ans || '').trim().replace(/−/g, '-');
    // Support "A or B" or "2.1 to 2.3" or "2.1-2.3"
    const rangeMatch = keyStr.match(/^(-?\d+(?:\.\d+)?)\s*(?:to|–|-)\s*(-?\d+(?:\.\d+)?)$/i);
    if (rangeMatch) {
      const lo = Math.min(Number(rangeMatch[1]), Number(rangeMatch[2]));
      const hi = Math.max(Number(rangeMatch[1]), Number(rangeMatch[2]));
      return { valid: true, correct: uVal >= lo - 0.01 && uVal <= hi + 0.01, normalized: String(uVal) };
    }
    const alts = keyStr.split(/\s*(?:or|\/|,|;)\s*/i).map(parseNumericValue).filter(Number.isFinite);
    const targets = alts.length ? alts : [parseNumericValue(keyStr)].filter(Number.isFinite);
    const ok = targets.some((kVal) => {
      const isInt = Math.abs(kVal - Math.round(kVal)) < 1e-9;
      const tol = isInt ? 0.01 : Math.max(0.02, Math.abs(kVal) * 0.008);
      return Math.abs(uVal - kVal) <= tol;
    });
    return { valid: true, correct: ok, normalized: String(uVal) };
  }

  /* ============================================================
     COMPUTED STATS HELPERS
     ============================================================ */
  function getSetStats(setId) {
    const list = qsBySet.get(setId) || [];
    const total = list.length;
    let attempted = 0, correct = 0, wrong = 0, timeSum = 0, timeCnt = 0;
    for (const q of list) {
      const a = state.attempts[q.id];
      if (!a) continue;
      if (a.status === 'correct') { attempted++; correct++; }
      else if (a.status === 'wrong') { attempted++; wrong++; }
      if (a.timeSec > 0) { timeSum += a.timeSec; timeCnt++; }
    }
    const pct = total ? Math.round((attempted / total) * 100) : (state.setsDone[setId] ? 100 : 0);
    const acc = attempted ? Math.round((correct / attempted) * 100) : null;
    const avgTime = timeCnt ? Math.round(timeSum / timeCnt) : 0;
    const crowned = total > 0 && pct >= 80 && acc !== null && acc >= 70;
    return { total, attempted, correct, wrong, pct, acc, avgTime, crowned };
  }

  function getGlobalStats() {
    let attempted = 0, correct = 0, wrong = 0, timeSum = 0, timeCnt = 0;
    for (const [qid, a] of Object.entries(state.attempts)) {
      if (HAS_INTERACTIVE && !qMap.has(qid)) continue;
      if (a.status === 'correct') { attempted++; correct++; }
      else if (a.status === 'wrong') { attempted++; wrong++; }
      if (a.timeSec > 0) { timeSum += a.timeSec; timeCnt++; }
    }
    const total = HAS_INTERACTIVE ? QUESTIONS.length : RAW_DATA.sets.reduce((s, x) => s + x.qPages.length, 0);
    const acc = attempted ? Math.round((correct / attempted) * 100) : null;
    const avgTime = timeCnt ? Math.round(timeSum / timeCnt) : 0;
    const crownedSets = qSets.filter((s) => getSetStats(s.id).crowned).length;
    const activeMistakes = Object.entries(state.mistakes).filter(([qid, m]) => m && !m.cleared && (!HAS_INTERACTIVE || qMap.has(qid))).length;
    const savedCount = Object.keys(state.saved).filter((qid) => state.saved[qid] && (!HAS_INTERACTIVE || qMap.has(qid))).length;
    const revisitCount = Object.keys(state.revisit).filter((qid) => state.revisit[qid] && (!HAS_INTERACTIVE || qMap.has(qid))).length;
    const notesCount = Object.entries(state.notes).filter(([qid, n]) => n && n.trim() && (!HAS_INTERACTIVE || qMap.has(qid))).length;
    return { total, attempted, correct, wrong, acc, avgTime, crownedSets, activeMistakes, savedCount, revisitCount, notesCount };
  }

  function getChapterStats() {
    const map = new Map();
    for (const q of QUESTIONS) {
      const key = `${q.subject}||${q.chapter}`;
      if (!map.has(key)) map.set(key, { subject: q.subject, chapter: q.chapter, qIds: [], total: 0, attempted: 0, correct: 0, timeSum: 0, timeCnt: 0 });
      const row = map.get(key);
      row.qIds.push(q.id);
      row.total++;
      const a = state.attempts[q.id];
      if (!a) continue;
      if (a.status === 'correct') { row.attempted++; row.correct++; }
      else if (a.status === 'wrong') { row.attempted++; }
      if (a.timeSec > 0) { row.timeSum += a.timeSec; row.timeCnt++; }
    }
    return Array.from(map.values()).map((r) => ({
      ...r,
      acc: r.attempted ? Math.round((r.correct / r.attempted) * 100) : null,
      avgTime: r.timeCnt ? Math.round(r.timeSum / r.timeCnt) : 0
    }));
  }

  /* ============================================================
     HEADER / HUD / THEME
     ============================================================ */
  function syncHud() {
    const lv = computeLevel(state.xp);
    const gs = getGlobalStats();
    $('topStreak').textContent = `${state.streak}🔥`;
    $('topLevel').textContent = `LV ${lv.lv}`;
    const mc = $('navMistakeCount');
    mc.textContent = String(gs.activeMistakes);
    mc.classList.toggle('hidden', gs.activeMistakes === 0);

    document.querySelectorAll('#mainNav .nav-tab').forEach((b) => {
      const v = b.dataset.view;
      b.classList.toggle('active', v === currentView || (currentView === 'arena' && v === 'dashboard'));
    });

    $('extractionBanner').classList.toggle('hidden', HAS_INTERACTIVE);
    $('brandSub').textContent = HAS_INTERACTIVE
      ? `TACTICAL TELEMETRY · ${qSets.length} SETS · ${QUESTIONS.length} QS`
      : `FULL SHEET MODE · ${qSets.length} SETS`;
  }

  function applyInvert() {
    document.body.classList.toggle('invert-pages', !!state.invert);
    $('btnCardTone').textContent = state.invert ? 'Soft Dark' : 'Paper';
    $('btnCardTone').classList.toggle('active', !!state.invert);
  }
  function applySfxIcons() {
    $('icoSfxOn').classList.toggle('hidden', !!state.muted);
    $('icoSfxOff').classList.toggle('hidden', !state.muted);
  }
  function applyZoom() {
    document.documentElement.style.setProperty('--zoom', String(zoomPct));
    $('zoomLbl').textContent = `${zoomPct}%`;
  }

  /* ============================================================
     VIEW SWITCHER
     ============================================================ */
  function setView(v) {
    currentView = v;
    if (v !== 'arena' && v !== 'deck') stopTimer();
    if (keyOpen && v !== 'arena') {
      closeKeyDrawer();
    }

    $('viewDash').classList.toggle('hidden', v !== 'dashboard');
    $('viewArena').classList.toggle('hidden', v !== 'arena');
    $('viewDeck').classList.toggle('hidden', v !== 'deck');
    $('viewVault').classList.toggle('hidden', v !== 'vault');
    $('viewAnalytics').classList.toggle('hidden', v !== 'analytics');

    syncHud();
    if (v === 'dashboard') renderDashboard();
    if (v === 'vault') renderVault();
    if (v === 'analytics') renderAnalytics();
  }

  /* ============================================================
     VIEW 1: 36-SET COMMAND DASHBOARD
     ============================================================ */
  function getMatchingQuestions(term) {
    const q = term.trim().toLowerCase();
    if (!q || !HAS_INTERACTIVE) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return QUESTIONS.filter((item) => {
      if (subjFilter !== 'All' && item.subject !== subjFilter) return false;
      const set = setMap.get(item.setId);
      const hay = `${item.code} ${item.subject} ${item.chapter} ${item.preview} ${set ? set.title : ''}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
  }

  function renderDashboard() {
    const gs = getGlobalStats();
    const lv = computeLevel(state.xp);

    $('rankTitle').textContent = lv.rank;
    $('rankLvl').textContent = `LV ${lv.lv}`;
    $('rankXpFill').style.width = `${lv.pct}%`;
    $('rankXpText').textContent = `${lv.rem} / ${lv.need} XP`;
    $('rankStreakMeta').textContent = `Best: ${state.bestStreak}`;

    $('kpiTotalQs').textContent = gs.total.toLocaleString();
    if (HAS_INTERACTIVE) {
      const meta = RAW_QS.meta || {};
      const mcq = meta.mcqCount ?? QUESTIONS.filter((x) => x.type === 'mcq').length;
      const num = meta.numCount ?? QUESTIONS.filter((x) => x.type === 'num').length;
      const keyed = meta.totalWithKey ?? QUESTIONS.filter((x) => x.hasKey).length;
      $('kpiTotalSub').textContent = `${mcq} MCQ · ${num} NUM · ${keyed} keyed`;
    } else {
      $('kpiTotalSub').textContent = `${qSets.length} sets · Full sheets`;
    }

    $('kpiAttempted').textContent = gs.attempted.toLocaleString();
    const cov = gs.total ? Math.round((gs.attempted / gs.total) * 100) : 0;
    $('kpiAttemptedSub').textContent = `${cov}% coverage`;
    $('kpiAccuracy').textContent = gs.acc !== null ? `${gs.acc}%` : '—';
    $('kpiAccSub').textContent = `${gs.correct} ✓ · ${gs.wrong} ✗`;
    $('kpiStreakXp').textContent = `${state.streak} / ${state.xp}`;
    $('kpiAvgTime').textContent = gs.avgTime ? `Avg: ${fmtTime(gs.avgTime)} / Q` : 'Avg: — / Q';
    $('kpiMastered').textContent = `${gs.crownedSets} / ${qSets.length}`;

    $('drillMistakeSub').textContent = `${gs.activeMistakes} logged miss${gs.activeMistakes === 1 ? '' : 'es'}`;
    $('drillSavedSub').textContent = `${gs.savedCount} bookmarked`;

    // Subject counts
    $('cntAll').textContent = String(qSets.length);
    $('cntPhy').textContent = String(qSets.filter((s) => s.subject === 'Physics').length);
    $('cntChem').textContent = String(qSets.filter((s) => s.subject === 'Chemistry').length);
    $('cntMath').textContent = String(qSets.filter((s) => s.subject === 'Maths').length);

    document.querySelectorAll('#subjFilters .f-chip').forEach((b) => {
      b.classList.toggle('active', b.dataset.subj === subjFilter);
    });

    const term = searchQ.trim().toLowerCase();
    $('btnSearchClear').classList.toggle('hidden', !term);

    const matchedQs = term ? getMatchingQuestions(term) : [];
    const matchBySet = new Map();
    for (const mq of matchedQs) matchBySet.set(mq.setId, (matchBySet.get(mq.setId) || 0) + 1);

    const matchBar = $('searchMatchBar');
    if (term && HAS_INTERACTIVE && matchedQs.length) {
      matchBar.classList.remove('hidden');
      $('searchMatchText').textContent = `${matchedQs.length} matching question${matchedQs.length === 1 ? '' : 's'} across ${matchBySet.size} set${matchBySet.size === 1 ? '' : 's'}`;
    } else {
      matchBar.classList.add('hidden');
    }

    const filteredSets = qSets.filter((s) => {
      if (subjFilter !== 'All' && s.subject !== subjFilter) return false;
      if (!term) return true;
      const inSet = `${s.code} ${s.subject} ${s.title} ${s.topics.join(' ')}`.toLowerCase().includes(term);
      return inSet || (matchBySet.get(s.id) || 0) > 0;
    });

    const COVERS = Array.isArray(window.QRP_COVERS) ? window.QRP_COVERS : [];
    const PIN_HEIGHTS = ['pin-tall', 'pin-med', 'pin-sq', 'pin-wide', 'pin-med', 'pin-tall', 'pin-sq'];

    $('setsGrid').innerHTML = filteredSets.map((s, idx) => {
      const st = getSetStats(s.id);
      const qCount = s.qCount || s.qPages.length;
      const keyBadge = HAS_INTERACTIVE && s.qCount
        ? `<span class="sc-badge key-ok">${s.keyCount}/${s.qCount}</span>`
        : `<span class="sc-badge">${s.keyPages.length ? `${s.keyPages.length}p` : '—'}</span>`;
      const crownBadge = st.crowned
        ? `<span class="sc-badge crowned">★</span>`
        : (state.setsDone[s.id] && !HAS_INTERACTIVE ? `<span class="sc-badge crowned">✓</span>` : '');
      const mCnt = matchBySet.get(s.id) || 0;
      const matchBadge = mCnt ? `<span class="sc-badge match">${mCnt}</span>` : '';
      const accStr = st.acc !== null ? `${st.acc}%` : `${qCount} Q`;
      const topicsHtml = s.topics.slice(0, 2).map((t) => `<span class="topic-tag">${esc(t)}</span>`).join('');
      const coverSrc = COVERS.length ? COVERS[((s.num - 1) + (s.subject === 'Chemistry' ? 12 : (s.subject === 'Maths' ? 24 : 0))) % COVERS.length] : '';
      const hCls = PIN_HEIGHTS[(idx + s.num) % PIN_HEIGHTS.length];

      return `
        <article class="set-card pin-card ${st.crowned ? 'is-crowned' : ''}" data-set-card="${esc(s.id)}">
          <div class="pin-media ${hCls}" data-open-set="${esc(s.id)}">
            ${coverSrc ? `<img class="pin-img" src="${esc(coverSrc)}" alt="${esc(s.code)}" loading="lazy" />` : ''}
            <div class="pin-scrim">
              <div class="pin-top-row">
                <span class="pin-code-pill">${esc(s.code)} · ${esc(s.subject)}</span>
                <button type="button" class="pin-save-btn" data-open-set="${esc(s.id)}">Open</button>
              </div>
              <div class="pin-hover-actions">
                ${HAS_INTERACTIVE ? `<button type="button" class="pin-mini-btn" data-deck-set="${esc(s.id)}">▶ Deck</button>` : ''}
                <button type="button" class="pin-mini-btn" data-sheet-set="${esc(s.id)}">Pages</button>
              </div>
            </div>
            <div class="pin-prog-line"><i style="width:${st.pct}%"></i></div>
          </div>
          <div class="pin-body">
            <button type="button" class="sc-title-btn" data-open-set="${esc(s.id)}">${esc(s.title)}</button>
            <div class="pin-meta-row">
              <span class="pin-sub-dot ${esc(s.subject)}"></span>
              <span class="pin-meta-txt">${accStr} · ${st.pct}%</span>
              <div class="sc-badges">${matchBadge}${keyBadge}${crownBadge}</div>
            </div>
            <div class="sc-topics">${topicsHtml}</div>
          </div>
        </article>`;
    }).join('') || `<div class="empty-state">No QRP pins match "${esc(searchQ)}". Try another topic or clear the search.</div>`;

    $('setsGrid').querySelectorAll('[data-open-set]').forEach((b) => {
      b.onclick = () => {
        if (HAS_INTERACTIVE) launchSetArena(b.dataset.openSet);
        else launchFullSheet(b.dataset.openSet);
      };
    });
    $('setsGrid').querySelectorAll('[data-deck-set]').forEach((b) => {
      b.onclick = () => launchSetDeck(b.dataset.deckSet);
    });
    $('setsGrid').querySelectorAll('[data-sheet-set]').forEach((b) => {
      b.onclick = () => launchFullSheet(b.dataset.sheetSet);
    });
  }

  /* ============================================================
     QUEUE / SESSION LAUNCHERS
     ============================================================ */
  function startSession(ids, label, mode = 'arena', fallbackSetId = null) {
    if (!ids.length) {
      if (fallbackSetId) return launchFullSheet(fallbackSetId);
      toast('No questions available for this drill yet.', 'rose');
      return;
    }
    queue = ids.slice();
    queueLabel = label;
    qIdx = 0;
    sheetMode = false;
    fullPagePeek = false;
    pendingSelection.clear();
    sessionStats = { label, seen: new Set(), right: 0, wrong: 0, misses: [], xp: 0, peakStreak: state.streak };

    const firstQ = qMap.get(queue[0]);
    activeSetId = fallbackSetId || (firstQ ? firstQ.setId : null);

    if (mode === 'deck') {
      setView('deck');
      renderDeckCard(0);
    } else {
      setView('arena');
      $('cbtScroll').classList.remove('hidden');
      $('sheetScroll').classList.add('hidden');
      $('arenaFooter').classList.remove('hidden');
      $('btnFullPageToggle').classList.remove('hidden');
      if (window.innerWidth <= 900) palOpen = false;
      $('viewArena').classList.toggle('no-palette', !palOpen);
      renderPalette();
      renderArenaQuestion();
    }
  }

  function launchSetArena(setId) {
    const list = (qsBySet.get(setId) || []).map((q) => q.id);
    const set = setMap.get(setId);
    if (!list.length) return launchFullSheet(setId);
    // Start at first unseen question if partially done
    startSession(list, set ? `${set.code} · ${set.subject}` : 'QRP Set', 'arena', setId);
    const firstUnseen = list.findIndex((id) => !state.attempts[id] || state.attempts[id].status === 'try1');
    if (firstUnseen > 0) {
      qIdx = firstUnseen;
      renderPalette();
      renderArenaQuestion();
    }
  }

  function launchSetDeck(setId) {
    const list = (qsBySet.get(setId) || []).map((q) => q.id);
    const set = setMap.get(setId);
    if (!list.length) return launchFullSheet(setId);
    startSession(list, set ? `${set.code} · Deck` : 'Set Deck', 'deck', setId);
  }

  function launchFullSheet(setId) {
    const set = setMap.get(setId);
    if (!set) return;
    activeSetId = setId;
    sheetMode = true;
    queue = [];
    setView('arena');
    stopTimer();
    qTimerSec = 0;
    $('qrpTimer').textContent = '00:00';
    startTimer();

    $('cbtScroll').classList.add('hidden');
    $('sheetScroll').classList.remove('hidden');
    $('arenaFooter').classList.add('hidden');
    $('btnFullPageToggle').classList.add('hidden');
    $('viewArena').classList.add('no-palette');
    $('arenaTitle').textContent = `${set.code} · ${set.subject}`;
    $('arenaSub').textContent = `${set.qPages.length} pages`;
    $('sheetLbl').textContent = `${set.title} · Full Original Sheets`;
    $('btnSheetToArena').classList.toggle('hidden', !HAS_INTERACTIVE || !(qsBySet.get(setId) || []).length);
    updateSheetDoneBtn();

    $('qPagesWrap').innerHTML = set.qPages.length
      ? set.qPages.map((src, i) => `
          <div class="page-card" data-lb-src="${esc(src)}" data-lb-cap="${esc(set.code)} · Page ${i + 1}">
            <img src="${esc(src)}" alt="Q Page ${i + 1}" loading="${i < 2 ? 'eager' : 'lazy'}" />
            <div class="page-tag">${esc(set.code)} ${esc(set.subject)} · Page ${i + 1} / ${set.qPages.length}</div>
          </div>`).join('')
      : `<div class="empty-state">No full question sheets indexed for this set.</div>`;

    wireLightboxClicks($('qPagesWrap'));
    populateKeyDrawer(set, null);
    applyZoom();
    $('sheetScroll').scrollTop = 0;
  }

  function updateSheetDoneBtn() {
    if (!activeSetId) return;
    const on = !!state.setsDone[activeSetId];
    $('btnSheetMarkDone').textContent = on ? '✓ Marked Done' : 'Mark Done';
    $('btnSheetMarkDone').classList.toggle('done-on', on);
  }

  function buildRandomDrill(count = 15, onlyUnseen = false) {
    if (!HAS_INTERACTIVE) {
      toast('Interactive question slices not ready yet — opening a set sheet.', 'indigo');
      return;
    }
    const pool = QUESTIONS.filter((q) => {
      if (subjFilter !== 'All' && q.subject !== subjFilter) return false;
      if (onlyUnseen && state.attempts[q.id] && state.attempts[q.id].status !== 'try1') return false;
      return q.hasKey;
    });
    const source = pool.length >= Math.min(5, count) ? pool : QUESTIONS.filter((q) => q.hasKey || true);
    return shuffle(source).slice(0, count).map((q) => q.id);
  }

  function buildWeakestDrill(count = 15) {
    if (!HAS_INTERACTIVE) return [];
    const chaps = getChapterStats().filter((c) => c.attempted >= 1 && c.acc !== null).sort((a, b) => a.acc - b.acc);
    const chosen = [];
    for (const c of chaps) {
      const unseen = shuffle(c.qIds.filter((id) => !state.attempts[id] || state.attempts[id].status === 'try1'));
      chosen.push(...unseen);
      if (chosen.length >= count) break;
    }
    if (chosen.length < count) {
      const extra = shuffle(QUESTIONS.filter((q) => !chosen.includes(q.id) && (!state.attempts[q.id] || state.attempts[q.id].status !== 'correct')).map((q) => q.id));
      chosen.push(...extra.slice(0, count - chosen.length));
    }
    return chosen.slice(0, count);
  }

  /* ============================================================
     TIMER
     ============================================================ */
  function startTimer() {
    stopTimer();
    timerRunning = true;
    $('btnTimerToggle').textContent = 'Pause';
    timerInterval = setInterval(() => {
      if (!timerRunning) return;
      qTimerSec++;
      updateTimerDisplay();
    }, 1000);
  }
  function stopTimer() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    timerRunning = false;
  }
  function updateTimerDisplay() {
    const str = fmtTime(qTimerSec);
    const cls = qTimerSec >= 240 ? 'hot' : (qTimerSec >= 120 ? 'warn' : '');
    for (const id of ['qrpTimer', 'deckTimer']) {
      const el = $(id);
      if (!el) continue;
      el.textContent = str;
      el.classList.remove('warn', 'hot');
      if (cls) el.classList.add(cls);
    }
  }

  /* ============================================================
     QUESTION IMAGE RENDERING + LIGHTBOX
     ============================================================ */
  function renderSliceStage(container, q, useFull) {
    const imgs = useFull && q.fullQPage ? [q.fullQPage] : (q.qImgs.length ? q.qImgs : (q.fullQPage ? [q.fullQPage] : []));
    if (!imgs.length) {
      container.innerHTML = `
        <div class="img-fallback-box">
          <strong>No cropped image available</strong>
          <p class="fb-preview">${esc(q.preview || 'Open the Full Page or Official Answer Key sheet to view this question.')}</p>
        </div>`;
      return;
    }
    container.innerHTML = imgs.map((src, i) => `
      <div class="slice-card" data-lb-src="${esc(src)}" data-lb-cap="${esc(q.code)} · Q${String(q.qNum).padStart(2, '0')} ${useFull ? '(Full Page)' : (imgs.length > 1 ? `Part ${i + 1}/${imgs.length}` : '')}">
        <img src="${esc(src)}" alt="${esc(q.code)} Q${q.qNum}" loading="eager" data-slice-err />
        ${imgs.length > 1 || useFull ? `<div class="slice-part-tag"><span>${useFull ? 'FULL ORIGINAL PAGE' : `PART ${i + 1} OF ${imgs.length}`}</span><span>Click to enlarge</span></div>` : ''}
      </div>`).join('');

    container.querySelectorAll('[data-slice-err]').forEach((img) => {
      img.onerror = () => {
        const card = img.closest('.slice-card');
        if (!card) return;
        card.outerHTML = `
          <div class="img-fallback-box">
            <strong>Image slice failed to load</strong>
            <p class="fb-preview">${esc(q.preview || 'Try toggling Full Page (F).')}</p>
            <button type="button" class="mini-btn cyan" data-fallback-full>Try Full Page (F)</button>
          </div>`;
        const btn = container.querySelector('[data-fallback-full]');
        if (btn) btn.onclick = () => toggleFullPage();
      };
    });
    wireLightboxClicks(container);
  }

  function wireLightboxClicks(root) {
    root.querySelectorAll('[data-lb-src]').forEach((el) => {
      el.onclick = () => openLightbox(el.dataset.lbSrc, el.dataset.lbCap || 'Preview');
    });
  }

  function openLightbox(src, caption) {
    $('lbImg').src = src;
    $('lbCaption').textContent = caption;
    lbZoomPct = 100;
    applyLbZoom();
    $('lightboxModal').classList.remove('hidden');
  }
  function closeLightbox() { $('lightboxModal').classList.add('hidden'); }
  function applyLbZoom() {
    $('lbZoomLbl').textContent = `${lbZoomPct}%`;
    $('lbImg').style.width = `${Math.round(920 * (lbZoomPct / 100))}px`;
  }

  /* ============================================================
     GRADING ACTION (Shared by CBT Arena & Rapid Deck)
     ============================================================ */
  function currentQ() { return queue.length ? qMap.get(queue[qIdx]) : null; }

  function recordAttempt(q, rawAnswer, mode = 'arena') {
    if (!q) return;
    const prev = state.attempts[q.id] || { status: 'unseen', tries: 0, picked: '', crossed: [], correct: false, timeSec: 0, date: todayIso(), firstTry: false, lastWrong: '' };
    if (prev.status === 'correct' || prev.status === 'wrong') return; // already finalized

    const res = checkAnswer(q, rawAnswer);
    if (!res.valid) {
      toast(q.type === 'num' ? 'Enter a valid number first.' : 'Pick an option first.', 'amber', 1600);
      return;
    }

    const tries = (prev.tries || 0) + 1;
    const elapsed = Math.max(prev.timeSec || 0, qTimerSec);
    const oldLv = computeLevel(state.xp).lv;

    if (res.correct) {
      const gained = tries === 1 ? (25 + Math.min(20, state.streak * 3)) : 12;
      state.xp += gained;
      state.streak += 1;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      if (state.streak > sessionStats.peakStreak) sessionStats.peakStreak = state.streak;
      sessionStats.right += 1;
      sessionStats.xp += gained;
      sessionStats.seen.add(q.id);

      state.attempts[q.id] = {
        status: 'correct', tries, picked: res.normalized, crossed: prev.crossed || [],
        correct: true, timeSec: elapsed, date: todayIso(), firstTry: tries === 1, lastWrong: prev.lastWrong || ''
      };
      // Clear from active mistakes if solved
      if (state.mistakes[q.id]) state.mistakes[q.id].cleared = true;

      saveState();
      sfxCorrect(state.streak, tries === 2);
      if (mode === 'deck') spawnSparks($('sparkLayer'));

      const newLv = computeLevel(state.xp).lv;
      if (newLv > oldLv) {
        sfxLevelUp();
        toast(`LEVEL UP → LV ${newLv} · ${computeLevel(state.xp).rank}!`, 'indigo', 3400);
      } else {
        toast(`+${gained} XP · ${tries === 1 ? 'First Try!' : 'Recovered!'}`, 'emerald', 1500);
      }

      // Check if set was just crowned
      const st = getSetStats(q.setId);
      if (st.crowned && st.attempted === Math.ceil(st.total * 0.8)) {
        sfxLevelUp();
        toast(`SET CROWNED: ${q.code} (${st.acc}% acc)!`, 'cyan', 3600);
      }
    } else {
      const crossed = Array.isArray(prev.crossed) ? prev.crossed.slice() : [];
      if (q.type === 'mcq' && res.normalized && !crossed.includes(res.normalized)) crossed.push(res.normalized);

      if (tries === 1) {
        // MARKS-app 2-Attempt Rule: 1st try wrong -> recoil & retry!
        state.attempts[q.id] = {
          status: 'try1', tries: 1, picked: '', crossed,
          correct: false, timeSec: elapsed, date: todayIso(), firstTry: false, lastWrong: res.normalized
        };
        pendingSelection.clear();
        saveState();
        sfxTry1();
        triggerRecoil(mode === 'deck' ? $('deckCard') : $('cbtCard'));
        toast('1/2 Wrong — option eliminated. Retry!', 'amber', 1900);
      } else {
        // 2nd try wrong -> reveal official answer & log into Mistakes Vault!
        state.streak = 0;
        sessionStats.wrong += 1;
        sessionStats.seen.add(q.id);
        if (!sessionStats.misses.includes(q.id)) sessionStats.misses.push(q.id);

        state.attempts[q.id] = {
          status: 'wrong', tries: 2, picked: res.normalized, crossed,
          correct: false, timeSec: elapsed, date: todayIso(), firstTry: false, lastWrong: res.normalized
        };
        state.mistakes[q.id] = { date: todayIso(), wrongAns: res.normalized, cleared: false };
        pendingSelection.clear();
        saveState();
        sfxMiss();
        triggerRecoil(mode === 'deck' ? $('deckCard') : $('cbtCard'));
        toast(`Logged to Mistakes · Key: ${q.ans}`, 'rose', 2600);
      }
    }

    syncHud();
    if (mode === 'deck') renderDeckCard(0, false);
    else { renderPalette(); renderArenaQuestion(false); }
  }

  function recordSelfGrade(q, gotIt, mode = 'arena') {
    if (!q) return;
    const elapsed = Math.max((state.attempts[q.id]?.timeSec) || 0, qTimerSec);
    if (gotIt) {
      state.xp += 15;
      state.streak += 1;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      sessionStats.right += 1;
      sessionStats.xp += 15;
      state.attempts[q.id] = { status: 'correct', tries: 1, picked: 'SELF', crossed: [], correct: true, timeSec: elapsed, date: todayIso(), firstTry: true, lastWrong: '' };
      if (state.mistakes[q.id]) state.mistakes[q.id].cleared = true;
      sfxCorrect(state.streak, false);
      if (mode === 'deck') spawnSparks($('sparkLayer'));
    } else {
      state.streak = 0;
      sessionStats.wrong += 1;
      if (!sessionStats.misses.includes(q.id)) sessionStats.misses.push(q.id);
      state.attempts[q.id] = { status: 'wrong', tries: 1, picked: 'SELF_MISS', crossed: [], correct: false, timeSec: elapsed, date: todayIso(), firstTry: false, lastWrong: 'Self-Missed' };
      state.mistakes[q.id] = { date: todayIso(), wrongAns: 'Self-Missed', cleared: false };
      sfxMiss();
    }
    sessionStats.seen.add(q.id);
    saveState();
    syncHud();
    if (mode === 'deck') renderDeckCard(0, false);
    else { renderPalette(); renderArenaQuestion(false); }
  }

  function revealAnswer(q, mode = 'arena') {
    if (!q) return;
    const prev = state.attempts[q.id];
    if (prev && (prev.status === 'correct' || prev.status === 'wrong')) return;
    if (!q.hasKey) {
      openKeyDrawer(q);
      return;
    }
    state.streak = 0;
    const elapsed = Math.max((prev?.timeSec) || 0, qTimerSec);
    state.attempts[q.id] = { status: 'wrong', tries: 2, picked: 'REVEALED', crossed: prev?.crossed || [], correct: false, timeSec: elapsed, date: todayIso(), firstTry: false, lastWrong: 'Revealed' };
    state.mistakes[q.id] = { date: todayIso(), wrongAns: 'Revealed', cleared: false };
    sessionStats.wrong += 1;
    sessionStats.seen.add(q.id);
    if (!sessionStats.misses.includes(q.id)) sessionStats.misses.push(q.id);
    pendingSelection.clear();
    saveState();
    syncHud();
    toast(`Key revealed: ${q.ans} (logged to Mistakes)`, 'indigo', 2400);
    if (mode === 'deck') renderDeckCard(0, false);
    else { renderPalette(); renderArenaQuestion(false); }
  }

  function resetQuestion(q, mode = 'arena') {
    if (!q) return;
    delete state.attempts[q.id];
    pendingSelection.clear();
    qTimerSec = 0;
    updateTimerDisplay();
    saveState();
    syncHud();
    if (mode === 'deck') renderDeckCard(0, false);
    else { renderPalette(); renderArenaQuestion(false); }
  }

  function buildFeedbackHtml(q, att) {
    if (!att || att.status === 'unseen') return { show: false, cls: '', html: '' };
    if (att.status === 'try1') {
      const hint = q.type === 'mcq'
        ? `Option eliminated (${esc(att.crossed.join(', '))}). Re-check and try again.`
        : `Not quite (tried: ${esc(att.lastWrong || '—')}). Re-calculate and submit attempt 2/2.`;
      return { show: true, cls: 'try1', html: `<span>TRY 1 OF 2 · ${hint}</span><span>1 attempt left</span>` };
    }
    if (att.status === 'correct') {
      return { show: true, cls: 'correct', html: `<span>✓ SOLVED${att.firstTry ? ' · FIRST TRY' : ' · TRY 2'}${q.ans ? ` · KEY: ${esc(q.ans)}` : ''}</span><span>${fmtTime(att.timeSec)}</span>` };
    }
    return { show: true, cls: 'wrong', html: `<span>✗ LOGGED TO MISTAKES${q.ans ? ` · OFFICIAL KEY: ${esc(q.ans)}` : ''}</span><span>${fmtTime(att.timeSec)}</span>` };
  }

  /* ============================================================
     VIEW 2: CBT ARENA RENDER
     ============================================================ */
  function renderPalette() {
    let solved = 0, wrong = 0;
    $('paletteTitle').textContent = queueLabel.slice(0, 16).toUpperCase();
    $('paletteGrid').innerHTML = queue.map((id, i) => {
      const q = qMap.get(id);
      const a = state.attempts[id];
      const st = a ? a.status : 'unseen';
      if (st === 'correct') solved++;
      if (st === 'wrong') wrong++;
      const rev = !!state.revisit[id];
      const sav = !!state.saved[id];
      const hide = (palFilter === 'unseen' && st !== 'unseen')
        || (palFilter === 'wrong' && st !== 'wrong' && st !== 'try1')
        || (palFilter === 'revisit' && !rev);
      return `<button type="button" class="pal-pill ${st} ${rev ? 'revisit' : ''} ${sav ? 'is-saved' : ''} ${i === qIdx ? 'active' : ''} ${hide ? 'hidden-filter' : ''}" data-pal-idx="${i}" title="${esc(q ? `${q.code} Q${q.qNum} · ${q.chapter}` : id)}">${q ? q.qNum : i + 1}</button>`;
    }).join('');

    $('paletteProgress').textContent = `${solved + wrong}/${queue.length}`;
    $('palProgFill').style.width = queue.length ? `${Math.round(((solved + wrong) / queue.length) * 100)}%` : '0%';
    $('afStatus').textContent = `${solved} solved · ${wrong} wrong`;

    document.querySelectorAll('#palFilters .pf-chip').forEach((b) => b.classList.toggle('active', b.dataset.pf === palFilter));
    $('paletteGrid').querySelectorAll('[data-pal-idx]').forEach((b) => {
      b.onclick = () => {
        qIdx = Number(b.dataset.palIdx);
        pendingSelection.clear();
        if (window.innerWidth <= 900) {
          palOpen = false;
          $('viewArena').classList.add('no-palette');
        }
        sfxTick();
        renderPalette();
        renderArenaQuestion(true);
      };
    });
  }

  function renderArenaQuestion(resetTimer = true) {
    const q = currentQ();
    if (!q) return;
    activeSetId = q.setId;
    const att = state.attempts[q.id];
    const finalized = !!(att && (att.status === 'correct' || att.status === 'wrong'));

    if (resetTimer) {
      qTimerSec = finalized ? (att.timeSec || 0) : 0;
      updateTimerDisplay();
      if (finalized) stopTimer();
      else startTimer();
    }

    $('arenaTitle').textContent = queueLabel;
    $('arenaSub').textContent = `Q ${qIdx + 1} / ${queue.length}`;
    $('qCodeBadge').textContent = `${q.code} · Q${String(q.qNum).padStart(2, '0')}`;
    $('qSubjBadge').textContent = q.subject;
    $('qSubjBadge').className = `qm-subj ${q.subject}`;
    $('qChapBadge').textContent = q.chapter;
    $('qTypeBadge').textContent = q.type === 'multi' ? 'MULTI' : (q.type === 'num' ? 'NUMERICAL' : 'MCQ');
    $('qDiffBadge').textContent = q.difficulty.toUpperCase();
    $('qDiffBadge').className = `qm-diff ${q.difficulty}`;
    $('qTryBadge').classList.toggle('hidden', !att || att.status !== 'try1');

    $('btnFullPageToggle').classList.toggle('active', fullPagePeek);
    $('btnFullPageToggle').textContent = fullPagePeek ? 'Crop View (F)' : 'Full Page (F)';

    renderSliceStage($('qImgStage'), q, fullPagePeek);

    // Options / Num / Self-grade visibility
    const optGrid = $('optGrid');
    const numPanel = $('numPanel');
    const multiRow = $('multiSubmitRow');
    const sgRow = $('selfGradeRow');

    if (!q.hasKey) {
      optGrid.classList.add('hidden');
      numPanel.classList.add('hidden');
      multiRow.classList.add('hidden');
      sgRow.classList.toggle('hidden', finalized);
      $('btnCheckAnswer').classList.add('hidden');
    } else if (q.type === 'num') {
      optGrid.classList.add('hidden');
      multiRow.classList.add('hidden');
      sgRow.classList.add('hidden');
      numPanel.classList.remove('hidden');
      $('btnCheckAnswer').classList.add('hidden');
      const ni = $('numInput');
      ni.value = finalized ? (att.picked !== 'REVEALED' ? att.picked : '') : '';
      ni.disabled = finalized;
      $('btnNumSubmit').disabled = finalized;
    } else {
      numPanel.classList.add('hidden');
      sgRow.classList.add('hidden');
      optGrid.classList.remove('hidden');
      multiRow.classList.toggle('hidden', q.type !== 'multi' || finalized);
      $('btnCheckAnswer').classList.toggle('hidden', q.type !== 'mcq' || finalized);

      const ansSet = new Set(normalizeLetterSet(q.ans).split(''));
      const crossed = new Set(att?.crossed || []);
      const pickedSet = new Set(finalized ? normalizeLetterSet(att.picked).split('') : Array.from(pendingSelection));

      optGrid.innerHTML = ['A', 'B', 'C', 'D'].map((letter) => {
        const cls = ['opt-btn'];
        if (finalized) {
          if (ansSet.has(letter)) cls.push('correct');
          else if (pickedSet.has(letter)) cls.push('wrong-final');
          else if (crossed.has(letter)) cls.push('wrong-crossed');
        } else {
          if (crossed.has(letter)) cls.push('wrong-crossed');
          if (pickedSet.has(letter)) cls.push('selected');
        }
        const dis = finalized || (q.type === 'mcq' && crossed.has(letter));
        return `<button type="button" class="${cls.join(' ')}" data-opt="${letter}" ${dis ? 'disabled' : ''}>
          <span class="opt-left"><span>${letter}</span></span>
          <span class="opt-badge">${q.type === 'multi' ? (pickedSet.has(letter) ? '✓' : '□') : letter}</span>
        </button>`;
      }).join('');

      optGrid.querySelectorAll('[data-opt]').forEach((b) => {
        b.onclick = () => pickOption(b.dataset.opt, 'arena');
      });
    }

    const fb = buildFeedbackHtml(q, att);
    $('feedbackBar').className = `feedback-bar ${fb.cls} ${fb.show ? '' : 'hidden'}`;
    $('feedbackBar').innerHTML = fb.html;

    $('btnRevealAns').classList.toggle('hidden', finalized || !q.hasKey);
    $('btnResetQ').classList.toggle('hidden', !att);

    // Hint for A / Shift+A on Key Sheet button
    const aIsOpt = q.hasKey && (q.type === 'mcq' || q.type === 'multi') && !finalized;
    $('btnToggleKey').textContent = keyOpen ? 'Hide Key' : (aIsOpt ? 'Key Sheet (⇧A)' : 'Key Sheet (A)');

    // Bookmark, Revisit, Note
    const saved = !!state.saved[q.id];
    const rev = !!state.revisit[q.id];
    $('btnBookmark').textContent = `${saved ? '★ Saved' : '☆ Save'}`;
    $('btnBookmark').insertAdjacentHTML('beforeend', ' <kbd>B</kbd>');
    $('btnBookmark').classList.toggle('saved-on', saved);
    $('btnRevisit').textContent = `${rev ? '⚑ Flagged' : '⚑ Revisit'}`;
    $('btnRevisit').insertAdjacentHTML('beforeend', ' <kbd>R</kbd>');
    $('btnRevisit').classList.toggle('rev-on', rev);
    $('qNoteInput').value = state.notes[q.id] || '';
    $('noteSavedTag').classList.add('hidden');

    // Nav buttons
    $('btnPrevQ').disabled = qIdx === 0;
    $('btnNextQ').textContent = qIdx === queue.length - 1 ? 'Finish →' : 'Next →';
    $('btnNextQ').insertAdjacentHTML('beforeend', ' <kbd>K</kbd>');

    if (keyOpen) populateKeyDrawer(setMap.get(q.setId), q);
    applyZoom();
    $('cbtScroll').scrollTop = 0;
  }

  function pickOption(letter, mode = 'arena') {
    const q = currentQ();
    if (!q || !q.hasKey) return;
    const att = state.attempts[q.id];
    if (att && (att.status === 'correct' || att.status === 'wrong')) return;
    if (q.type === 'mcq' && att && Array.isArray(att.crossed) && att.crossed.includes(letter)) return;

    sfxTick();
    if (q.type === 'multi') {
      if (pendingSelection.has(letter)) pendingSelection.delete(letter);
      else pendingSelection.add(letter);
      if (mode === 'deck') renderDeckCard(0, false);
      else renderArenaQuestion(false);
    } else if (mode === 'deck') {
      // Rapid Deck: 1-key instant grade!
      recordAttempt(q, letter, 'deck');
    } else {
      pendingSelection = new Set([letter]);
      renderArenaQuestion(false);
    }
  }

  function navQueue(delta, mode = 'arena') {
    if (!queue.length) return;
    const next = qIdx + delta;
    if (next < 0) return;
    if (next >= queue.length) {
      openSessionSummary();
      return;
    }
    deckDir = delta >= 0 ? 1 : -1;
    qIdx = next;
    pendingSelection.clear();
    sfxTick();
    if (mode === 'deck') renderDeckCard(deckDir, true);
    else { renderPalette(); renderArenaQuestion(true); }
  }

  /* ============================================================
     VIEW 3: RAPID RANKER DECK (Vertical Focus Snap Mode)
     ============================================================ */
  function renderDeckCard(dir = 1, resetTimer = true) {
    const q = currentQ();
    if (!q) return;
    activeSetId = q.setId;
    const att = state.attempts[q.id];
    const finalized = !!(att && (att.status === 'correct' || att.status === 'wrong'));

    if (resetTimer) {
      qTimerSec = finalized ? (att.timeSec || 0) : 0;
      updateTimerDisplay();
      if (finalized) stopTimer();
      else startTimer();
    }

    // Segmented progress bar
    $('deckSegBar').innerHTML = queue.map((id, i) => {
      const a = state.attempts[id];
      const cls = ['deck-seg'];
      if (i === qIdx) cls.push('current');
      else if (a && a.status === 'correct') cls.push('correct');
      else if (a && a.status === 'wrong') cls.push('wrong');
      else if (a && a.status === 'try1') cls.push('try1');
      return `<span class="${cls.join(' ')}" data-seg-idx="${i}" title="Card ${i + 1}"></span>`;
    }).join('');
    $('deckSegBar').querySelectorAll('[data-seg-idx]').forEach((el) => {
      el.onclick = () => {
        const target = Number(el.dataset.segIdx);
        deckDir = target >= qIdx ? 1 : -1;
        qIdx = target;
        pendingSelection.clear();
        renderDeckCard(deckDir, true);
      };
    });

    $('deckCount').textContent = `${qIdx + 1} / ${queue.length}`;
    $('deckCodeBadge').textContent = `${q.code} · Q${String(q.qNum).padStart(2, '0')}`;
    $('deckChapBadge').textContent = q.chapter;
    $('deckStreak').textContent = `${state.streak}🔥`;
    $('deckXp').textContent = `+${sessionStats.xp} XP`;

    $('deckSubjBadge').textContent = q.subject;
    $('deckSubjBadge').className = `qm-subj ${q.subject}`;
    $('deckTypeBadge').textContent = q.type === 'multi' ? 'MULTI' : (q.type === 'num' ? 'NUM' : 'MCQ');
    $('deckDiffBadge').textContent = q.difficulty.toUpperCase();
    $('deckDiffBadge').className = `qm-diff ${q.difficulty}`;
    $('deckTryBadge').classList.toggle('hidden', !att || att.status !== 'try1');

    $('btnDeckBookmark').textContent = state.saved[q.id] ? '★' : '☆';
    $('btnDeckBookmark').classList.toggle('saved-on', !!state.saved[q.id]);
    $('btnDeckRevisit').classList.toggle('rev-on', !!state.revisit[q.id]);
    $('btnDeckFullPage').classList.toggle('active', fullPagePeek);

    // Animate directional spring slide
    if (resetTimer) {
      const card = $('deckCard');
      card.classList.remove('slide-down-in', 'slide-up-in');
      void card.offsetWidth;
      card.classList.add(dir >= 0 ? 'slide-down-in' : 'slide-up-in');
    }

    renderSliceStage($('deckImgWrap'), q, fullPagePeek);

    const optGrid = $('deckOptGrid');
    const numPanel = $('deckNumPanel');
    const multiRow = $('deckMultiRow');
    const sgRow = $('deckSelfGradeRow');

    if (!q.hasKey) {
      optGrid.classList.add('hidden');
      numPanel.classList.add('hidden');
      multiRow.classList.add('hidden');
      sgRow.classList.toggle('hidden', finalized);
    } else if (q.type === 'num') {
      optGrid.classList.add('hidden');
      multiRow.classList.add('hidden');
      sgRow.classList.add('hidden');
      numPanel.classList.remove('hidden');
      const ni = $('deckNumInput');
      ni.value = finalized && att.picked !== 'REVEALED' ? att.picked : '';
      ni.disabled = finalized;
      $('btnDeckNumSubmit').disabled = finalized;
    } else {
      numPanel.classList.add('hidden');
      sgRow.classList.add('hidden');
      optGrid.classList.remove('hidden');
      multiRow.classList.toggle('hidden', q.type !== 'multi' || finalized);

      const ansSet = new Set(normalizeLetterSet(q.ans).split(''));
      const crossed = new Set(att?.crossed || []);
      const pickedSet = new Set(finalized ? normalizeLetterSet(att.picked).split('') : Array.from(pendingSelection));

      optGrid.innerHTML = ['A', 'B', 'C', 'D'].map((letter) => {
        const cls = ['opt-btn'];
        if (finalized) {
          if (ansSet.has(letter)) cls.push('correct');
          else if (pickedSet.has(letter)) cls.push('wrong-final');
          else if (crossed.has(letter)) cls.push('wrong-crossed');
        } else {
          if (crossed.has(letter)) cls.push('wrong-crossed');
          if (pickedSet.has(letter)) cls.push('selected');
        }
        const dis = finalized || (q.type === 'mcq' && crossed.has(letter));
        return `<button type="button" class="${cls.join(' ')}" data-dopt="${letter}" ${dis ? 'disabled' : ''}>
          <span>${letter}</span>
          <span class="opt-badge">${q.type === 'multi' ? (pickedSet.has(letter) ? '✓' : '□') : letter}</span>
        </button>`;
      }).join('');
      optGrid.querySelectorAll('[data-dopt]').forEach((b) => {
        b.onclick = () => pickOption(b.dataset.dopt, 'deck');
      });
    }

    const fb = buildFeedbackHtml(q, att);
    $('deckFeedbackBar').className = `feedback-bar ${fb.cls} ${fb.show ? '' : 'hidden'}`;
    $('deckFeedbackBar').innerHTML = fb.html;

    $('btnDeckReveal').classList.toggle('hidden', finalized || !q.hasKey);
    $('btnDeckPrev').disabled = qIdx === 0;
    $('btnDeckNext').disabled = false;
    $('btnDeckPrevMob').disabled = qIdx === 0;

    if (keyOpen) populateKeyDrawer(setMap.get(q.setId), q);
  }

  /* ============================================================
     OFFICIAL ANSWER KEY SHEET DRAWER
     ============================================================ */
  function populateKeyDrawer(set, q) {
    const pages = [];
    if (q && q.keyPage) pages.push(q.keyPage);
    if (set && Array.isArray(set.keyPages)) {
      for (const p of set.keyPages) if (!pages.includes(p)) pages.push(p);
    }

    const chip = $('keyAnsChip');
    if (q && q.hasKey) {
      chip.textContent = `ANS: ${q.ans}`;
      chip.classList.remove('hidden');
    } else {
      chip.classList.add('hidden');
    }

    $('aPagesWrap').innerHTML = pages.length
      ? pages.map((src, i) => `
          <div class="page-card" data-lb-src="${esc(src)}" data-lb-cap="${esc(set ? set.code : 'QRP')} · Official Answer Key ${i + 1}">
            <img src="${esc(src)}" alt="Answer Key ${i + 1}" loading="eager" />
            <div class="page-tag">${esc(set ? set.code : 'QRP')} · Official Answer Key ${i + 1} / ${pages.length}</div>
          </div>`).join('')
      : `<div class="empty-state">No official Answer Key sheet attached to this set.</div>`;

    wireLightboxClicks($('aPagesWrap'));
  }

  function openKeyDrawer(q = null) {
    const pane = $('paneA');
    const targetQ = q || currentQ();
    const set = setMap.get(targetQ ? targetQ.setId : activeSetId);
    populateKeyDrawer(set, targetQ);

    keyOpen = true;
    pane.classList.remove('hidden');
    if (currentView === 'arena') {
      if (pane.parentElement !== $('viewArena')) $('viewArena').appendChild(pane);
      document.body.classList.remove('key-floating');
      $('viewArena').classList.add('with-key');
    } else {
      if (pane.parentElement !== document.body) document.body.appendChild(pane);
      document.body.classList.add('key-floating');
    }
    if (currentView === 'arena' && !sheetMode && targetQ) renderArenaQuestion(false);
  }
  function closeKeyDrawer() {
    keyOpen = false;
    $('paneA').classList.add('hidden');
    $('viewArena').classList.remove('with-key');
    document.body.classList.remove('key-floating');
    if ($('paneA').parentElement !== $('viewArena')) $('viewArena').appendChild($('paneA'));
    if (currentView === 'arena' && !sheetMode && currentQ()) renderArenaQuestion(false);
  }
  function toggleKeyDrawer() {
    if (keyOpen) closeKeyDrawer();
    else openKeyDrawer(currentQ());
  }
  function toggleFullPage() {
    const q = currentQ();
    if (!q || !q.fullQPage) {
      toast('Full original page not available for this question.', 'amber', 1700);
      return;
    }
    fullPagePeek = !fullPagePeek;
    if (currentView === 'deck') renderDeckCard(0, false);
    else if (currentView === 'arena' && !sheetMode) renderArenaQuestion(false);
  }

  /* ============================================================
     VIEW 4: MISTAKES VAULT / SAVED / REVISIT / NOTES
     ============================================================ */
  function getVaultIds() {
    let ids = [];
    if (vaultTab === 'mistakes') {
      ids = Object.entries(state.mistakes).filter(([, m]) => m && !m.cleared).map(([id]) => id);
    } else if (vaultTab === 'saved') {
      ids = Object.keys(state.saved).filter((id) => state.saved[id]);
    } else if (vaultTab === 'revisit') {
      ids = Object.keys(state.revisit).filter((id) => state.revisit[id]);
    } else if (vaultTab === 'notes') {
      ids = Object.entries(state.notes).filter(([, n]) => n && n.trim()).map(([id]) => id);
    }
    ids = ids.filter((id) => qMap.has(id));
    if (vaultSubj !== 'All') ids = ids.filter((id) => qMap.get(id).subject === vaultSubj);
    if (vaultTab === 'mistakes' && vaultDate !== 'all') {
      const t = todayIso();
      const y = yesterdayIso();
      const week = daysAgoIso(7);
      ids = ids.filter((id) => {
        const d = (state.mistakes[id]?.date) || '';
        if (vaultDate === 'today') return d === t;
        if (vaultDate === 'yesterday') return d === y;
        if (vaultDate === '7d') return d >= week;
        return d === vaultDate;
      });
    }
    const term = vaultSearch.trim().toLowerCase();
    if (term) {
      ids = ids.filter((id) => {
        const q = qMap.get(id);
        const hay = `${q.code} ${q.subject} ${q.chapter} ${q.preview} ${state.notes[id] || ''}`.toLowerCase();
        return hay.includes(term);
      });
    }
    // Sort newest mistakes first
    if (vaultTab === 'mistakes') {
      ids.sort((a, b) => ((state.mistakes[b]?.date || '').localeCompare(state.mistakes[a]?.date || '')));
    }
    return ids;
  }

  function renderVault() {
    const gs = getGlobalStats();
    const titles = { mistakes: 'Mistakes Vault', saved: 'Saved Questions', revisit: 'Revisit Queue', notes: 'Takeaway Notes' };
    $('vaultHeading').textContent = titles[vaultTab] || 'Vault';
    $('vcMistakes').textContent = String(gs.activeMistakes);
    $('vcSaved').textContent = String(gs.savedCount);
    $('vcRevisit').textContent = String(gs.revisitCount);
    $('vcNotes').textContent = String(gs.notesCount);

    document.querySelectorAll('#vaultTabs .v-tab').forEach((b) => b.classList.toggle('active', b.dataset.vt === vaultTab));
    document.querySelectorAll('#vaultSubjFilters .f-chip').forEach((b) => b.classList.toggle('active', b.dataset.vsubj === vaultSubj));
    $('btnVaultToggleAns').textContent = vaultShowAns ? 'Hide Answers' : 'Show Answers';

    // Date filter chips for Mistakes
    const dateRow = $('vaultDateChips');
    if (vaultTab === 'mistakes') {
      const dates = Array.from(new Set(
        Object.entries(state.mistakes)
          .filter(([id, m]) => m && !m.cleared && m.date && qMap.has(id))
          .map(([, m]) => m.date)
      )).sort().reverse();
      const chips = [
        { k: 'all', lbl: 'All Dates' },
        { k: 'today', lbl: 'Today' },
        { k: 'yesterday', lbl: 'Yesterday' },
        { k: '7d', lbl: 'Last 7d' },
        ...dates.slice(0, 6).map((d) => ({ k: d, lbl: d }))
      ];
      dateRow.classList.remove('hidden');
      dateRow.innerHTML = chips.map((c) => `<button type="button" class="date-chip ${vaultDate === c.k ? 'active' : ''}" data-vdate="${esc(c.k)}">${esc(c.lbl)}</button>`).join('');
      dateRow.querySelectorAll('[data-vdate]').forEach((b) => {
        b.onclick = () => { vaultDate = b.dataset.vdate; renderVault(); };
      });
    } else {
      dateRow.classList.add('hidden');
    }

    const ids = getVaultIds();
    $('btnVaultDrill').disabled = ids.length === 0;
    $('btnVaultDeck').disabled = ids.length === 0;

    $('vaultGrid').innerHTML = ids.map((id) => {
      const q = qMap.get(id);
      const m = state.mistakes[id];
      const note = state.notes[id] || '';
      const thumb = q.qImgs[0] || q.fullQPage || '';
      return `
        <article class="vault-card">
          <div class="vc-top">
            <span class="vc-code">${esc(q.code)} · Q${String(q.qNum).padStart(2, '0')} · ${esc(q.subject)}</span>
            <span class="vc-date">${m && vaultTab === 'mistakes' ? esc(m.date) : esc(q.chapter)}</span>
          </div>
          ${thumb ? `<div class="vc-thumb" data-lb-src="${esc(thumb)}" data-lb-cap="${esc(q.code)} · Q${q.qNum}"><img src="${esc(thumb)}" alt="${esc(q.code)} Q${q.qNum}" loading="lazy" /></div>` : ''}
          <div class="vc-preview">${esc(q.chapter)}${q.preview ? ` — ${esc(q.preview)}` : ''}</div>
          ${note ? `<div class="vc-note">${esc(note)}</div>` : ''}
          <div class="vc-ans-row">
            <span>${m && m.wrongAns && vaultTab === 'mistakes' ? `Missed: <strong style="color:#fda4af">${esc(m.wrongAns)}</strong>` : q.type.toUpperCase()}</span>
            ${q.hasKey ? `<span class="ans-blur ${vaultShowAns ? 'revealed' : ''}" data-rev-blur>Key: ${esc(q.ans)}</span>` : `<span>No auto-key</span>`}
          </div>
          <div class="vc-actions">
            <button type="button" class="mini-btn cyan" data-v-solve="${esc(id)}">Solve</button>
            <button type="button" class="mini-btn" data-v-remove="${esc(id)}">${vaultTab === 'mistakes' ? 'Clear Miss' : (vaultTab === 'saved' ? 'Unsave' : (vaultTab === 'revisit' ? 'Unflag' : 'Clear Note'))}</button>
          </div>
        </article>`;
    }).join('') || `<div class="empty-state">${HAS_INTERACTIVE ? `Nothing in ${esc(titles[vaultTab])} for these filters.` : 'Vault activates once qrp_questions.js is loaded.'}</div>`;

    wireLightboxClicks($('vaultGrid'));
    $('vaultGrid').querySelectorAll('[data-rev-blur]').forEach((el) => {
      el.onclick = () => el.classList.toggle('revealed');
    });
    $('vaultGrid').querySelectorAll('[data-v-solve]').forEach((b) => {
      b.onclick = () => {
        const startId = b.dataset.vSolve;
        const idx = ids.indexOf(startId);
        startSession(ids, titles[vaultTab], 'arena');
        if (idx > 0) { qIdx = idx; renderPalette(); renderArenaQuestion(true); }
      };
    });
    $('vaultGrid').querySelectorAll('[data-v-remove]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.vRemove;
        if (vaultTab === 'mistakes' && state.mistakes[id]) state.mistakes[id].cleared = true;
        else if (vaultTab === 'saved') delete state.saved[id];
        else if (vaultTab === 'revisit') delete state.revisit[id];
        else if (vaultTab === 'notes') delete state.notes[id];
        saveState();
        syncHud();
        renderVault();
      };
    });
  }

  /* ============================================================
     VIEW 5: ANALYTICS, SVG QUADRANT & SHAREABLE CANVAS CARD
     ============================================================ */
  function renderAnalytics() {
    // 1. Subject Mastery Cards
    $('subjRadarGrid').innerHTML = SUBJECTS.map((subj) => {
      const sets = qSets.filter((s) => s.subject === subj);
      let total = 0, attempted = 0, correct = 0, timeSum = 0, timeCnt = 0, crowned = 0;
      for (const s of sets) {
        const st = getSetStats(s.id);
        total += st.total;
        attempted += st.attempted;
        correct += st.correct;
        if (st.crowned) crowned++;
      }
      for (const q of QUESTIONS) {
        if (q.subject !== subj) continue;
        const a = state.attempts[q.id];
        if (a && a.timeSec > 0) { timeSum += a.timeSec; timeCnt++; }
      }
      const acc = attempted ? Math.round((correct / attempted) * 100) : null;
      const avgT = timeCnt ? Math.round(timeSum / timeCnt) : 0;
      const col = SUBJ_COLORS[subj];
      return `
        <div class="radar-card">
          <div class="rc-head">
            <span class="rc-name"><span class="sc-dot ${subj}"></span>${subj}</span>
            <span class="rc-acc" style="color:${col}">${acc !== null ? `${acc}%` : '—'}</span>
          </div>
          <div class="rc-bar"><div class="rc-bar-fill" style="width:${acc || 0}%;background:${col}"></div></div>
          <div class="rc-stats">
            <span>${attempted} / ${total} Qs</span>
            <span>Avg: ${avgT ? fmtTime(avgT) : '—'}</span>
            <span>${crowned}/${sets.length} crowned</span>
          </div>
        </div>`;
    }).join('');

    // 2. Speed vs Accuracy Quadrant (Pure SVG)
    renderQuadrant();

    // 3. Chapter Bars
    renderChapterBars();

    // 4. Shareable Ranker Card Canvas
    drawRankerCard();
  }

  function renderQuadrant() {
    const W = 640, H = 400, PL = 54, PR = 24, PT = 28, PB = 42;
    const iw = W - PL - PR, ih = H - PT - PB;
    const maxSec = 240; // 4:00 ceiling on X-axis
    const midX = PL + iw * 0.5; // 120s
    const midY = PT + ih * 0.3; // 70% accuracy line

    const pts = qSets.map((s) => ({ s, st: getSetStats(s.id) })).filter(({ st }) => st.attempted > 0 && st.acc !== null);

    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Speed vs Accuracy Quadrant">`;
    // Quadrant fills
    svg += `<rect x="${PL}" y="${PT}" width="${iw * 0.5}" height="${ih * 0.3}" fill="rgba(16,185,129,0.08)"/>`;
    svg += `<rect x="${midX}" y="${PT}" width="${iw * 0.5}" height="${ih * 0.3}" fill="rgba(6,182,212,0.06)"/>`;
    svg += `<rect x="${PL}" y="${midY}" width="${iw * 0.5}" height="${ih * 0.7}" fill="rgba(245,158,11,0.07)"/>`;
    svg += `<rect x="${midX}" y="${midY}" width="${iw * 0.5}" height="${ih * 0.7}" fill="rgba(244,63,94,0.07)"/>`;
    // Outer frame & crosshairs
    svg += `<rect x="${PL}" y="${PT}" width="${iw}" height="${ih}" fill="none" stroke="#24364f" stroke-width="1"/>`;
    svg += `<line x1="${midX}" y1="${PT}" x2="${midX}" y2="${PT + ih}" stroke="#344c6e" stroke-dasharray="4 4"/>`;
    svg += `<line x1="${PL}" y1="${midY}" x2="${PL + iw}" y2="${midY}" stroke="#344c6e" stroke-dasharray="4 4"/>`;
    // Quadrant Labels
    svg += `<text x="${PL + 10}" y="${PT + 18}" fill="#34d399" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700">FAST &amp; SHARP</text>`;
    svg += `<text x="${PL + iw - 10}" y="${PT + 18}" text-anchor="end" fill="#22d3ee" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700">SLOW GRIND</text>`;
    svg += `<text x="${PL + 10}" y="${PT + ih - 10}" fill="#fcd34d" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700">CARELESS</text>`;
    svg += `<text x="${PL + iw - 10}" y="${PT + ih - 10}" text-anchor="end" fill="#fda4af" font-family="JetBrains Mono,monospace" font-size="10" font-weight="700">TRAP ZONE</text>`;
    // Axis labels
    svg += `<text x="${PL + iw / 2}" y="${H - 12}" text-anchor="middle" fill="#647b96" font-family="JetBrains Mono,monospace" font-size="10">Avg Time / Question (0s → 240s)</text>`;
    svg += `<text x="${PL - 10}" y="${PT + 4}" text-anchor="end" fill="#647b96" font-family="JetBrains Mono,monospace" font-size="10">100%</text>`;
    svg += `<text x="${PL - 10}" y="${midY + 3}" text-anchor="end" fill="#9db0c7" font-family="JetBrains Mono,monospace" font-size="10">70%</text>`;
    svg += `<text x="${PL - 10}" y="${PT + ih + 3}" text-anchor="end" fill="#647b96" font-family="JetBrains Mono,monospace" font-size="10">0%</text>`;
    svg += `<text x="${PL}" y="${PT + ih + 16}" fill="#647b96" font-family="JetBrains Mono,monospace" font-size="9">0:00</text>`;
    svg += `<text x="${midX}" y="${PT + ih + 16}" text-anchor="middle" fill="#9db0c7" font-family="JetBrains Mono,monospace" font-size="9">2:00</text>`;
    svg += `<text x="${PL + iw}" y="${PT + ih + 16}" text-anchor="end" fill="#647b96" font-family="JetBrains Mono,monospace" font-size="9">4:00+</text>`;

    if (!pts.length) {
      svg += `<text x="${PL + iw / 2}" y="${PT + ih / 2}" text-anchor="middle" fill="#647b96" font-family="JetBrains Mono,monospace" font-size="12">Attempt any QRP set to plot speed vs accuracy</text>`;
    } else {
      for (const { s, st } of pts) {
        const cx = PL + Math.min(1, Math.max(0.03, (st.avgTime || 30) / maxSec)) * iw;
        const cy = PT + (1 - Math.min(1, Math.max(0, st.acc / 100))) * ih;
        const r = Math.min(13, 6 + Math.sqrt(st.attempted) * 1.1);
        const col = SUBJ_COLORS[s.subject] || '#06b6d4';
        svg += `<circle class="quad-dot" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${col}" fill-opacity="0.82" stroke="#050911" stroke-width="1.5" data-qset="${esc(s.id)}" data-qlabel="${esc(s.code)} ${esc(s.subject)} · ${st.acc}% acc · ${fmtTime(st.avgTime)}/Q (${st.attempted} solved)"/>`;
      }
    }
    svg += `</svg>`;
    $('quadrantWrap').innerHTML = svg;

    const tip = $('quadTooltip');
    $('quadrantWrap').querySelectorAll('[data-qset]').forEach((dot) => {
      dot.onmouseenter = (e) => {
        tip.textContent = dot.dataset.qlabel;
        tip.classList.remove('hidden');
        const rect = dot.closest('.panel-card').getBoundingClientRect();
        tip.style.left = `${Math.min(rect.width - 240, Math.max(10, e.clientX - rect.left + 12))}px`;
        tip.style.top = `${Math.max(10, e.clientY - rect.top - 34)}px`;
      };
      dot.onmousemove = dot.onmouseenter;
      dot.onmouseleave = () => tip.classList.add('hidden');
      dot.onclick = () => launchSetArena(dot.dataset.qset);
    });
  }

  function renderChapterBars() {
    document.querySelectorAll('#chapSortBar .f-chip').forEach((b) => b.classList.toggle('active', b.dataset.csort === chapSort));
    let rows = getChapterStats().filter((r) => r.attempted > 0);
    if (!rows.length) {
      $('chapBarsWrap').innerHTML = `<div class="empty-state">No chapter telemetry yet — solve a few questions in Arena or Rapid Deck to unlock diagnostics.</div>`;
      return;
    }
    if (chapSort === 'weakest') rows.sort((a, b) => (a.acc - b.acc) || (b.attempted - a.attempted));
    else if (chapSort === 'slowest') rows.sort((a, b) => b.avgTime - a.avgTime);
    else if (chapSort === 'volume') rows.sort((a, b) => b.attempted - a.attempted);
    else if (chapSort === 'best') rows.sort((a, b) => (b.acc - a.acc) || (a.avgTime - b.avgTime));

    $('chapBarsWrap').innerHTML = rows.slice(0, 28).map((r) => {
      const col = r.acc >= 75 ? '#10b981' : (r.acc >= 50 ? '#f59e0b' : '#f43f5e');
      return `
        <div class="chap-row">
          <div class="cr-name" title="${esc(r.chapter)}">${esc(r.chapter)}</div>
          <div class="cr-subj"><span class="sc-dot ${esc(r.subject)}"></span>${esc(r.subject)} · ${r.attempted}/${r.total}</div>
          <div class="cr-bar"><div class="cr-bar-fill" style="width:${r.acc}%;background:${col}"></div></div>
          <div class="cr-num" style="color:${col}">${r.acc}%</div>
          <div class="cr-num" style="color:var(--text-2)">${r.avgTime ? fmtTime(r.avgTime) : '—'}</div>
          <button type="button" class="cr-drill" data-chap-drill="${esc(r.subject)}||${esc(r.chapter)}">Drill</button>
        </div>`;
    }).join('');

    $('chapBarsWrap').querySelectorAll('[data-chap-drill]').forEach((b) => {
      b.onclick = () => {
        const [subj, chap] = b.dataset.chapDrill.split('||');
        const ids = QUESTIONS.filter((q) => q.subject === subj && q.chapter === chap).map((q) => q.id);
        startSession(ids, chap, 'arena');
      };
    });
  }

  function drawRankerCard() {
    const cv = $('rankerCardCanvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const gs = getGlobalStats();
    const lv = computeLevel(state.xp);

    // Background Void Slate
    ctx.fillStyle = '#050911';
    ctx.fillRect(0, 0, W, H);

    // Subtle telemetry grid
    ctx.strokeStyle = 'rgba(27,42,64,0.45)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Gradient edge frame
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#06b6d4');
    grad.addColorStop(1, '#818cf8');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, W - 48, H - 48);

    // Soft top glow accent
    const rg = ctx.createRadialGradient(220, 120, 10, 220, 120, 420);
    rg.addColorStop(0, 'rgba(6,182,212,0.16)');
    rg.addColorStop(1, 'rgba(5,9,17,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(24, 24, W - 48, H - 48);

    // Header
    ctx.fillStyle = '#06b6d4';
    ctx.font = '700 18px "JetBrains Mono", Consolas, monospace';
    ctx.fillText('QRP STUDIO · QUIZRR RANKER PACKAGE TELEMETRY', 66, 88);

    ctx.fillStyle = '#eef3f9';
    ctx.font = '700 58px "Space Grotesk", "Inter", sans-serif';
    ctx.fillText(lv.rank, 66, 158);

    // Level pill
    ctx.fillStyle = 'rgba(129,140,248,0.2)';
    ctx.fillRect(W - 250, 66, 184, 52);
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(W - 250, 66, 184, 52);
    ctx.fillStyle = '#c7d2fe';
    ctx.font = '700 24px "JetBrains Mono", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`LEVEL ${lv.lv}`, W - 158, 100);
    ctx.textAlign = 'left';

    // XP Bar
    ctx.fillStyle = '#111c2f';
    ctx.fillRect(66, 190, W - 132, 12);
    const barGrad = ctx.createLinearGradient(66, 0, W - 66, 0);
    barGrad.addColorStop(0, '#06b6d4');
    barGrad.addColorStop(1, '#818cf8');
    ctx.fillStyle = barGrad;
    ctx.fillRect(66, 190, (W - 132) * (lv.pct / 100), 12);

    ctx.fillStyle = '#647b96';
    ctx.font = '600 16px "JetBrains Mono", Consolas, monospace';
    ctx.fillText(`${state.xp} TOTAL XP · ${lv.rem}/${lv.need} TO LV ${lv.lv + 1}`, 66, 226);

    // 4 Stat Boxes
    const boxes = [
      { lbl: 'ACCURACY', val: gs.acc !== null ? `${gs.acc}%` : '—', col: '#10b981' },
      { lbl: 'ATTEMPTED', val: `${gs.attempted}`, col: '#22d3ee' },
      { lbl: 'BEST STREAK', val: `${state.bestStreak}`, col: '#f59e0b' },
      { lbl: 'SETS CROWNED', val: `${gs.crownedSets} / ${qSets.length}`, col: '#818cf8' }
    ];
    const bw = (W - 132 - 48) / 4;
    boxes.forEach((b, i) => {
      const bx = 66 + i * (bw + 16);
      ctx.fillStyle = '#0c1422';
      ctx.fillRect(bx, 260, bw, 134);
      ctx.strokeStyle = '#1b2a40';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, 260, bw, 134);
      ctx.fillStyle = '#647b96';
      ctx.font = '700 14px "JetBrains Mono", Consolas, monospace';
      ctx.fillText(b.lbl, bx + 20, 298);
      ctx.fillStyle = b.col;
      ctx.font = '700 44px "Space Grotesk", "Inter", sans-serif';
      ctx.fillText(b.val, bx + 20, 360);
    });

    // Subject Bars
    SUBJECTS.forEach((subj, i) => {
      const y = 434 + i * 44;
      const sets = qSets.filter((s) => s.subject === subj);
      let att = 0, cor = 0;
      for (const s of sets) { const st = getSetStats(s.id); att += st.attempted; cor += st.correct; }
      const acc = att ? Math.round((cor / att) * 100) : 0;
      ctx.fillStyle = '#9db0c7';
      ctx.font = '700 16px "JetBrains Mono", Consolas, monospace';
      ctx.fillText(subj.toUpperCase(), 66, y + 14);
      ctx.fillStyle = '#111c2f';
      ctx.fillRect(210, y, W - 380, 18);
      ctx.fillStyle = SUBJ_COLORS[subj];
      ctx.fillRect(210, y, (W - 380) * (acc / 100), 18);
      ctx.fillStyle = '#eef3f9';
      ctx.textAlign = 'right';
      ctx.fillText(att ? `${acc}% (${att}Q)` : '—', W - 66, y + 15);
      ctx.textAlign = 'left';
    });

    // Footer stamp
    ctx.fillStyle = '#647b96';
    ctx.font = '500 14px "JetBrains Mono", Consolas, monospace';
    ctx.fillText(`SNAPSHOT · ${todayIso()}`, 66, H - 46);
    ctx.textAlign = 'right';
    ctx.fillText('MIDNIGHT CYAN × ELECTRIC INDIGO TELEMETRY', W - 66, H - 46);
    ctx.textAlign = 'left';
  }

  function downloadRankerPng() {
    drawRankerCard();
    const cv = $('rankerCardCanvas');
    const a = document.createElement('a');
    a.download = `qrp_ranker_card_${todayIso()}.png`;
    a.href = cv.toDataURL('image/png');
    a.click();
    toast('Ranker Progress Card PNG exported!', 'cyan');
  }

  /* ============================================================
     BACKUP EXPORT / IMPORT / RESET
     ============================================================ */
  function exportJson() {
    const payload = { app: 'QRP_STUDIO_V2', exportedAt: new Date().toISOString(), state };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `qrp_studio_v2_backup_${todayIso()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    $('backupStatus').textContent = `Exported ${todayIso()}`;
    toast('JSON backup downloaded.', 'emerald');
  }

  function importJsonFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const incoming = parsed.state && typeof parsed.state === 'object' ? parsed.state : parsed;
        if (!incoming || typeof incoming !== 'object') throw new Error('Invalid JSON');
        state = Object.assign(defaultState(), incoming, {
          attempts: incoming.attempts || {},
          mistakes: incoming.mistakes || {},
          saved: incoming.saved || {},
          revisit: incoming.revisit || {},
          notes: incoming.notes || {},
          setsDone: incoming.setsDone || {}
        });
        saveState();
        applyInvert();
        applySfxIcons();
        syncHud();
        renderAnalytics();
        $('backupStatus').textContent = `Imported ${file.name}`;
        toast('Backup restored successfully!', 'emerald');
      } catch {
        toast('Invalid backup JSON file.', 'rose');
      }
    };
    reader.readAsText(file);
  }

  /* ============================================================
     SESSION SUMMARY MODAL
     ============================================================ */
  function openSessionSummary() {
    stopTimer();
    const total = sessionStats.right + sessionStats.wrong;
    const acc = total ? Math.round((sessionStats.right / total) * 100) : 0;
    $('sumTitle').textContent = `${sessionStats.label || 'Drill'} Complete`;
    $('sumKpis').innerHTML = `
      <div class="sum-box"><span>ACCURACY</span><strong style="color:${acc >= 70 ? '#34d399' : '#fcd34d'}">${acc}%</strong></div>
      <div class="sum-box"><span>SOLVED / WRONG</span><strong>${sessionStats.right} / ${sessionStats.wrong}</strong></div>
      <div class="sum-box"><span>XP EARNED</span><strong style="color:var(--cyan-bright)">+${sessionStats.xp}</strong></div>
      <div class="sum-box"><span>SESSION MISSES</span><strong style="color:#fda4af">${sessionStats.misses.length}</strong></div>`;
    $('btnSumDrillMiss').classList.toggle('hidden', sessionStats.misses.length === 0);
    $('summaryModal').classList.remove('hidden');
  }

  /* ============================================================
     SCRATCHPAD CANVAS (P)
     ============================================================ */
  function resizePadCanvas(preserve = true) {
    const cv = $('scratchCanvas');
    const prev = preserve && cv.width > 0 ? cv.toDataURL() : null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = cv.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    cv.width = Math.round(rect.width * dpr);
    cv.height = Math.round(rect.height * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (prev) {
      const im = new Image();
      im.onload = () => ctx.drawImage(im, 0, 0, rect.width, rect.height);
      im.src = prev;
    }
  }
  function toggleScratchpad(force) {
    padOpen = typeof force === 'boolean' ? force : !padOpen;
    $('scratchOverlay').classList.toggle('hidden', !padOpen);
    if (padOpen) requestAnimationFrame(() => resizePadCanvas(true));
  }
  function initScratchpad() {
    const cv = $('scratchCanvas');
    const getPos = (e) => {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    cv.addEventListener('pointerdown', (e) => {
      padDrawing = true;
      cv.setPointerCapture(e.pointerId);
      padHistory.push(cv.toDataURL());
      if (padHistory.length > 20) padHistory.shift();
      padLast = getPos(e);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!padDrawing || !padLast) return;
      const p = getPos(e);
      const ctx = cv.getContext('2d');
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = padEraser ? 'destination-out' : 'source-over';
      ctx.strokeStyle = padColor;
      ctx.lineWidth = padEraser ? padSize * 4.5 : padSize;
      ctx.beginPath();
      ctx.moveTo(padLast.x, padLast.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.restore();
      padLast = p;
    });
    const endDraw = () => { padDrawing = false; padLast = null; };
    cv.addEventListener('pointerup', endDraw);
    cv.addEventListener('pointercancel', endDraw);

    $('scratchBar').querySelectorAll('[data-color]').forEach((b) => {
      b.onclick = () => {
        padColor = b.dataset.color;
        padEraser = false;
        $('btnPadEraser').classList.remove('active');
        $('scratchBar').querySelectorAll('[data-color]').forEach((x) => x.classList.toggle('active', x === b));
      };
    });
    $('scratchBar').querySelectorAll('[data-size]').forEach((b) => {
      b.onclick = () => {
        padSize = Number(b.dataset.size);
        $('scratchBar').querySelectorAll('[data-size]').forEach((x) => x.classList.toggle('active', x === b));
      };
    });
    $('btnPadEraser').onclick = () => { padEraser = !padEraser; $('btnPadEraser').classList.toggle('active', padEraser); };
    $('btnPadGrid').onclick = () => {
      padGrid = !padGrid;
      $('btnPadGrid').classList.toggle('active', padGrid);
      $('scratchOverlay').classList.toggle('dotted', padGrid);
    };
    $('btnPadUndo').onclick = () => {
      const last = padHistory.pop();
      const ctx = cv.getContext('2d');
      const r = cv.getBoundingClientRect();
      ctx.clearRect(0, 0, r.width, r.height);
      if (last) {
        const im = new Image();
        im.onload = () => ctx.drawImage(im, 0, 0, r.width, r.height);
        im.src = last;
      }
    };
    $('btnPadClear').onclick = () => {
      padHistory.push(cv.toDataURL());
      const r = cv.getBoundingClientRect();
      cv.getContext('2d').clearRect(0, 0, r.width, r.height);
    };
    $('btnPadClose').onclick = () => toggleScratchpad(false);
    window.addEventListener('resize', () => { if (padOpen) resizePadCanvas(true); });
  }

  /* ============================================================
     EVENT WIRING
     ============================================================ */
  function toggleBookmarkCurrent() {
    const q = currentQ();
    if (!q) return;
    if (state.saved[q.id]) delete state.saved[q.id];
    else state.saved[q.id] = true;
    saveState();
    toast(state.saved[q.id] ? 'Bookmarked question.' : 'Bookmark removed.', 'cyan', 1200);
    if (currentView === 'deck') renderDeckCard(0, false);
    else if (currentView === 'arena') { renderPalette(); renderArenaQuestion(false); }
  }
  function toggleRevisitCurrent() {
    const q = currentQ();
    if (!q) return;
    if (state.revisit[q.id]) delete state.revisit[q.id];
    else state.revisit[q.id] = true;
    saveState();
    toast(state.revisit[q.id] ? 'Flagged for revisit.' : 'Revisit flag cleared.', 'indigo', 1200);
    if (currentView === 'deck') renderDeckCard(0, false);
    else if (currentView === 'arena') { renderPalette(); renderArenaQuestion(false); }
  }
  function submitCurrent(mode = 'arena') {
    const q = currentQ();
    if (!q || !q.hasKey) return;
    const att = state.attempts[q.id];
    if (att && (att.status === 'correct' || att.status === 'wrong')) {
      navQueue(1, mode);
      return;
    }
    if (q.type === 'num') {
      const val = $(mode === 'deck' ? 'deckNumInput' : 'numInput').value;
      recordAttempt(q, val, mode);
    } else if (q.type === 'multi') {
      recordAttempt(q, Array.from(pendingSelection).join(','), mode);
    } else {
      const pick = Array.from(pendingSelection)[0] || '';
      recordAttempt(q, pick, mode);
    }
  }

  function wireEvents() {
    // Topbar brand & suite links with KC_SKIP
    $('btnQrpHome').onclick = () => setView('dashboard');
    document.querySelectorAll('[data-kc-url]').forEach((a) => {
      a.addEventListener('click', (e) => {
        if (typeof window.KC_SKIP === 'function') {
          e.preventDefault();
          window.KC_SKIP(a.dataset.kcUrl);
        }
      });
    });

    // Main nav tabs
    $('mainNav').onclick = (e) => {
      const b = e.target.closest('[data-view]');
      if (!b) return;
      const v = b.dataset.view;
      if (v === 'deck') {
        if (!HAS_INTERACTIVE) { toast('Deck activates once qrp_questions.js is loaded.', 'indigo'); return; }
        if (!queue.length) startSession(buildRandomDrill(15, true), 'Rapid Ranker 15', 'deck');
        else { setView('deck'); renderDeckCard(0, true); }
      } else {
        setView(v);
      }
    };

    $('btnCardTone').onclick = () => { state.invert = !state.invert; saveState(); applyInvert(); };
    $('btnSfxToggle').onclick = () => { state.muted = !state.muted; saveState(); applySfxIcons(); };
    $('btnShortcuts').onclick = () => $('shortcutsModal').classList.toggle('hidden');
    $('btnCloseShortcuts').onclick = () => $('shortcutsModal').classList.add('hidden');
    $('shortcutsModal').onclick = (e) => { if (e.target === $('shortcutsModal')) $('shortcutsModal').classList.add('hidden'); };

    // Dashboard Drills
    $('btnDrillRandom15').onclick = () => {
      if (!HAS_INTERACTIVE) return launchFullSheet(qSets[0]?.id);
      startSession(buildRandomDrill(15, true), 'Random Ranker 15', 'arena');
    };
    $('btnDrillDeck').onclick = () => {
      if (!HAS_INTERACTIVE) { toast('Rapid Deck needs qrp_questions.js.', 'indigo'); return; }
      startSession(buildRandomDrill(15, true), 'Rapid Deck 15', 'deck');
    };
    $('btnDrillMistakes').onclick = () => { vaultTab = 'mistakes'; vaultDate = 'all'; setView('vault'); };
    $('btnDrillSaved').onclick = () => { vaultTab = 'saved'; setView('vault'); };
    $('btnDrillWeakest').onclick = () => {
      if (!HAS_INTERACTIVE) { toast('Weakest drill needs qrp_questions.js.', 'indigo'); return; }
      startSession(buildWeakestDrill(15), 'Weakest Target 15', 'arena');
    };

    // Dashboard Filters & Search
    $('subjFilters').onclick = (e) => {
      const b = e.target.closest('.f-chip');
      if (!b) return;
      subjFilter = b.dataset.subj;
      renderDashboard();
    };
    $('qrpSearch').oninput = (e) => { searchQ = e.target.value; renderDashboard(); };
    $('btnSearchClear').onclick = () => { searchQ = ''; $('qrpSearch').value = ''; renderDashboard(); };
    $('btnDrillSearch').onclick = () => {
      const ids = getMatchingQuestions(searchQ).map((q) => q.id);
      startSession(ids.slice(0, 40), `Search: ${searchQ.trim().slice(0, 18)}`, 'arena');
    };
    $('btnDeckSearch').onclick = () => {
      const ids = getMatchingQuestions(searchQ).map((q) => q.id);
      startSession(ids.slice(0, 25), `Deck: ${searchQ.trim().slice(0, 18)}`, 'deck');
    };

    // Arena controls
    $('btnBackDash').onclick = () => setView('dashboard');
    $('btnTogglePalette').onclick = () => { palOpen = !palOpen; $('viewArena').classList.toggle('no-palette', !palOpen); };
    $('btnClosePalette').onclick = () => { palOpen = false; $('viewArena').classList.add('no-palette'); };
    $('palFilters').onclick = (e) => {
      const b = e.target.closest('.pf-chip');
      if (!b) return;
      palFilter = b.dataset.pf;
      renderPalette();
    };
    $('btnArenaToDeck').onclick = () => {
      if (!queue.length) return;
      setView('deck');
      renderDeckCard(0, false);
    };
    $('btnFinishSession').onclick = openSessionSummary;
    $('btnTimerToggle').onclick = () => {
      timerRunning = !timerRunning;
      $('btnTimerToggle').textContent = timerRunning ? 'Pause' : 'Resume';
    };
    $('btnFullPageToggle').onclick = toggleFullPage;
    $('btnScratchToggle').onclick = () => toggleScratchpad();
    $('btnToggleKey').onclick = toggleKeyDrawer;
    $('btnHideKey').onclick = closeKeyDrawer;
    $('btnZoomIn').onclick = () => { zoomPct = Math.min(180, zoomPct + 15); applyZoom(); };
    $('btnZoomOut').onclick = () => { zoomPct = Math.max(60, zoomPct - 15); applyZoom(); };
    $('btnSheetMarkDone').onclick = () => {
      if (!activeSetId) return;
      state.setsDone[activeSetId] = !state.setsDone[activeSetId];
      saveState();
      updateSheetDoneBtn();
    };
    $('btnSheetToArena').onclick = () => { if (activeSetId) launchSetArena(activeSetId); };

    // Grading buttons (Arena)
    $('btnCheckAnswer').onclick = () => submitCurrent('arena');
    $('btnMultiSubmit').onclick = () => submitCurrent('arena');
    $('btnNumSubmit').onclick = () => submitCurrent('arena');
    $('btnKeypadToggle').onclick = () => $('numKeypad').classList.toggle('hidden');
    $('numKeypad').onclick = (e) => {
      const b = e.target.closest('[data-k]');
      if (!b || $('numInput').disabled) return;
      const k = b.dataset.k;
      const inp = $('numInput');
      if (k === 'clear') inp.value = '';
      else if (k === 'back') inp.value = inp.value.slice(0, -1);
      else inp.value += k;
      inp.focus();
    };
    $('numInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submitCurrent('arena'); }
    });
    $('btnSelfGot').onclick = () => recordSelfGrade(currentQ(), true, 'arena');
    $('btnSelfMiss').onclick = () => recordSelfGrade(currentQ(), false, 'arena');
    $('btnRevealAns').onclick = () => revealAnswer(currentQ(), 'arena');
    $('btnResetQ').onclick = () => resetQuestion(currentQ(), 'arena');
    $('btnBookmark').onclick = toggleBookmarkCurrent;
    $('btnRevisit').onclick = toggleRevisitCurrent;

    let noteSaveTimer = null;
    $('qNoteInput').oninput = (e) => {
      const q = currentQ();
      if (!q) return;
      const v = e.target.value;
      if (v.trim()) state.notes[q.id] = v;
      else delete state.notes[q.id];
      clearTimeout(noteSaveTimer);
      noteSaveTimer = setTimeout(() => {
        saveState();
        $('noteSavedTag').classList.remove('hidden');
        setTimeout(() => $('noteSavedTag').classList.add('hidden'), 1200);
      }, 280);
    };

    $('btnPrevQ').onclick = () => navQueue(-1, 'arena');
    $('btnNextQ').onclick = () => navQueue(1, 'arena');
    $('btnSkipQ').onclick = () => navQueue(1, 'arena');

    // Deck controls
    $('btnDeckBack').onclick = () => setView('dashboard');
    $('btnDeckToArena').onclick = () => {
      if (!queue.length) return setView('dashboard');
      setView('arena');
      $('cbtScroll').classList.remove('hidden');
      $('sheetScroll').classList.add('hidden');
      $('arenaFooter').classList.remove('hidden');
      if (window.innerWidth <= 900) palOpen = false;
      $('viewArena').classList.toggle('no-palette', !palOpen);
      renderPalette();
      renderArenaQuestion(false);
    };
    $('btnDeckPrev').onclick = () => navQueue(-1, 'deck');
    $('btnDeckNext').onclick = () => navQueue(1, 'deck');
    $('btnDeckPrevMob').onclick = () => navQueue(-1, 'deck');
    $('btnDeckNextMob').onclick = () => navQueue(1, 'deck');
    $('btnDeckReshuffle').onclick = () => startSession(buildRandomDrill(15, true), 'Rapid Deck 15', 'deck');
    $('btnDeckFullPage').onclick = toggleFullPage;
    $('btnDeckBookmark').onclick = toggleBookmarkCurrent;
    $('btnDeckRevisit').onclick = toggleRevisitCurrent;
    $('btnDeckPad').onclick = () => toggleScratchpad();
    $('btnDeckKey').onclick = toggleKeyDrawer;
    $('btnDeckNumSubmit').onclick = () => submitCurrent('deck');
    $('deckNumInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submitCurrent('deck'); }
    });
    $('btnDeckMultiSubmit').onclick = () => submitCurrent('deck');
    $('btnDeckSelfGot').onclick = () => recordSelfGrade(currentQ(), true, 'deck');
    $('btnDeckSelfMiss').onclick = () => recordSelfGrade(currentQ(), false, 'deck');
    $('btnDeckReveal').onclick = () => revealAnswer(currentQ(), 'deck');

    // Vault controls
    $('vaultTabs').onclick = (e) => {
      const b = e.target.closest('.v-tab');
      if (!b) return;
      vaultTab = b.dataset.vt;
      vaultDate = 'all';
      renderVault();
    };
    $('vaultSubjFilters').onclick = (e) => {
      const b = e.target.closest('.f-chip');
      if (!b) return;
      vaultSubj = b.dataset.vsubj;
      renderVault();
    };
    $('vaultSearch').oninput = (e) => { vaultSearch = e.target.value; renderVault(); };
    $('btnVaultToggleAns').onclick = () => { vaultShowAns = !vaultShowAns; renderVault(); };
    $('btnVaultDrill').onclick = () => startSession(getVaultIds(), `${vaultTab.toUpperCase()} Drill`, 'arena');
    $('btnVaultDeck').onclick = () => startSession(getVaultIds(), `${vaultTab.toUpperCase()} Deck`, 'deck');

    // Analytics & Backup
    $('chapSortBar').onclick = (e) => {
      const b = e.target.closest('.f-chip');
      if (!b) return;
      chapSort = b.dataset.csort;
      renderChapterBars();
    };
    $('btnDownloadCard').onclick = downloadRankerPng;
    $('btnExportPngTop').onclick = downloadRankerPng;
    $('btnExportJson').onclick = exportJson;
    $('btnImportJson').onclick = () => $('importFileInput').click();
    $('importFileInput').onchange = (e) => { importJsonFile(e.target.files[0]); e.target.value = ''; };
    $('btnResetAll').onclick = () => $('resetModal').classList.remove('hidden');
    $('btnCancelReset').onclick = () => $('resetModal').classList.add('hidden');
    $('btnCancelReset2').onclick = () => $('resetModal').classList.add('hidden');
    $('resetModal').onclick = (e) => { if (e.target === $('resetModal')) $('resetModal').classList.add('hidden'); };
    $('btnConfirmReset').onclick = () => {
      state = defaultState();
      saveState();
      applyInvert();
      applySfxIcons();
      syncHud();
      $('resetModal').classList.add('hidden');
      renderAnalytics();
      toast('All qrp_studio_v2 progress reset.', 'amber');
    };

    // Lightbox
    $('btnLbClose').onclick = closeLightbox;
    $('btnLbZoomIn').onclick = () => { lbZoomPct = Math.min(260, lbZoomPct + 25); applyLbZoom(); };
    $('btnLbZoomOut').onclick = () => { lbZoomPct = Math.max(50, lbZoomPct - 25); applyLbZoom(); };
    $('lightboxModal').onclick = (e) => { if (e.target === $('lightboxModal') || e.target === $('lbBody')) closeLightbox(); };

    // Summary Modal
    $('btnCloseSummary').onclick = () => $('summaryModal').classList.add('hidden');
    $('btnSumDash').onclick = () => { $('summaryModal').classList.add('hidden'); setView('dashboard'); };
    $('btnSumDeck').onclick = () => { $('summaryModal').classList.add('hidden'); startSession(queue, `${queueLabel} Replay`, 'deck'); };
    $('btnSumDrillMiss').onclick = () => { $('summaryModal').classList.add('hidden'); startSession(sessionStats.misses, 'Session Misses', 'arena'); };
    $('summaryModal').onclick = (e) => { if (e.target === $('summaryModal')) $('summaryModal').classList.add('hidden'); };

    // Global Keyboard Shortcuts & responsive palette collapse
    window.addEventListener('keydown', handleGlobalKey);
    window.addEventListener('resize', () => {
      if (window.innerWidth <= 900 && palOpen) {
        palOpen = false;
        $('viewArena').classList.add('no-palette');
      }
    });
  }

  function handleGlobalKey(e) {
    const tag = (e.target && e.target.tagName ? e.target.tagName : '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
    const key = e.key;
    const lower = key.toLowerCase();

    if (key === 'Escape') {
      if (!$('lightboxModal').classList.contains('hidden')) { closeLightbox(); return; }
      if (!$('shortcutsModal').classList.contains('hidden')) { $('shortcutsModal').classList.add('hidden'); return; }
      if (!$('summaryModal').classList.contains('hidden')) { $('summaryModal').classList.add('hidden'); return; }
      if (!$('resetModal').classList.contains('hidden')) { $('resetModal').classList.add('hidden'); return; }
      if (padOpen) { toggleScratchpad(false); return; }
      if (keyOpen) { closeKeyDrawer(); return; }
      return;
    }

    if (typing) return;
    if (key === '?') { e.preventDefault(); $('shortcutsModal').classList.toggle('hidden'); return; }

    const inPractice = currentView === 'deck' || (currentView === 'arena' && !sheetMode);
    if (currentView === 'arena' && sheetMode) {
      if (lower === 'a') { e.preventDefault(); toggleKeyDrawer(); }
      if (lower === 'p') { e.preventDefault(); toggleScratchpad(); }
      return;
    }
    if (!inPractice) return;

    const mode = currentView === 'deck' ? 'deck' : 'arena';
    const q = currentQ();
    const att = q ? state.attempts[q.id] : null;
    const finalized = !!(att && (att.status === 'correct' || att.status === 'wrong'));

    if (lower === 'p') { e.preventDefault(); toggleScratchpad(); return; }
    if (lower === 'b') { e.preventDefault(); toggleBookmarkCurrent(); return; }
    if (lower === 'r') { e.preventDefault(); toggleRevisitCurrent(); return; }
    if (lower === 'f') { e.preventDefault(); toggleFullPage(); return; }

    // Navigation: J/K or Left/Right (plus Up/Down in Deck)
    if (lower === 'j' || key === 'ArrowLeft' || (mode === 'deck' && key === 'ArrowUp')) {
      e.preventDefault();
      navQueue(-1, mode);
      return;
    }
    if (lower === 'k' || key === 'ArrowRight' || (mode === 'deck' && key === 'ArrowDown')) {
      e.preventDefault();
      navQueue(1, mode);
      return;
    }

    // Shift+A always toggles Answer Key Sheet
    if (e.shiftKey && lower === 'a') {
      e.preventDefault();
      toggleKeyDrawer();
      return;
    }

    // Option selection A-D or 1-4 while active MCQ/Multi
    if (q && q.hasKey && (q.type === 'mcq' || q.type === 'multi') && !finalized) {
      const idxMap = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', a: 'A', b: 'B', c: 'C', d: 'D' };
      if (!e.metaKey && !e.ctrlKey && !e.altKey && idxMap[lower]) {
        e.preventDefault();
        pickOption(idxMap[lower], mode);
        return;
      }
    } else if (!e.metaKey && !e.ctrlKey && !e.altKey && lower === 'a') {
      e.preventDefault();
      toggleKeyDrawer();
      return;
    }

    if (key === 'Enter') {
      e.preventDefault();
      if (finalized) navQueue(1, mode);
      else submitCurrent(mode);
    }
  }

  /* ============================================================
     BOOT
     ============================================================ */
  initScratchpad();
  wireEvents();
  applyInvert();
  applySfxIcons();
  applyZoom();
  syncHud();
  renderDashboard();
})();
