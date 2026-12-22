/* =========================================================
   CHEMGRAM — Instagram × Antigravity Chemistry Studio
   100% compatible with original localStorage key:
   "jee_chem_hwt_cbt_state_v1"
   ========================================================= */
(() => {
  'use strict';

  const RAW = window.CHEM_DATA;
  const REWARDS = Array.isArray(window.CHEM_REWARDS) ? window.CHEM_REWARDS : [];
  const TRICKS = Array.isArray(window.CHEM_TRICKS) ? window.CHEM_TRICKS : [];
  const POLLS = Array.isArray(window.CHEM_POLLS) ? window.CHEM_POLLS : [];
  const MYTHS = Array.isArray(window.CHEM_MYTHS) ? window.CHEM_MYTHS : [];
  const FEED_POSTS = Array.isArray(window.CHEM_FEED_POSTS) ? window.CHEM_FEED_POSTS : [];
  const ENGINE = window.CHEM_ENGINE || null;
  if (!RAW || !Array.isArray(RAW.hwt) || !Array.isArray(RAW.pyq)) {
    document.body.innerHTML = '<div style="padding:40px;font-family:sans-serif"><h1>Missing chem_data.js</h1><p>Run extract_chem_assets.mjs first.</p></div>';
    return;
  }

  const STORAGE_KEY = 'jee_chem_hwt_cbt_state_v1';
  const UI_KEY = 'chemgram_ui_v1';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Curated, crisp, never-truncated Instagram-style handles for every chapter & test
  const HWT_HANDLES = {
    1: '@mole.stoich',
    2: '@molarity.lab',
    3: '@empirical.hq',
    4: '@periodic.trends',
    5: '@bonding.mot',
    6: '@thermo.delta',
    7: '@equilibrium.hq',
    8: '@poc.analysis',
    9: '@goc.daily',
    10: '@raoult.solutions',
    11: '@nernst.cells',
    12: '@electro.chem',
    13: '@bohr.atomic',
    14: '@rate.kinetics',
    15: '@kinetics.lab',
    16: '@dblock.metals',
    17: '@fblock.notes',
    18: '@crystal.field',
    19: '@ligands.cft',
    20: '@sn1.sn2.halides',
    21: '@phenol.ethers',
    22: '@carbonyl.club',
    23: '@amines.bio',
    24: '@flame.saltlab'
  };
  const PYQ_HANDLES = {
    'Alcohols, Phenols & Ethers': '@phenol.ethers',
    'Aldehydes, Ketones & Carboxylic Acids': '@carbonyl.club',
    'Amines': '@amines.daily',
    'Atomic Structure': '@atomic.orbitals',
    'Biomolecules': '@bio.molecules',
    'Block Chemistry': '@block.archive',
    'Chemical Bonding': '@bonding.mot',
    'Chemical Kinetics': '@rate.kinetics',
    'Coordination Compounds': '@crystal.field',
    'Electrochemistry': '@nernst.cells',
    'Equilibrium': '@equilibrium.hq',
    'GOC, POC & Isomerism': '@goc.daily',
    'Haloalkanes & Haloarenes': '@sn1.sn2.halides',
    'Hydrocarbons': '@hydro.carbons',
    'Liquid Solutions': '@raoult.solutions',
    'Mole Concept': '@mole.stoich',
    'Periodic Properties': '@periodic.trends',
    'Redox Reactions': '@redox.balance',
    'Thermodynamics': '@thermo.delta',
    'd & f Block Elements': '@dblock.metals',
    'p & s Block Elements': '@psblock.notes'
  };

  // Safe chemical subscript formatter for spaced PDF extraction text (e.g. "2Fe 2 O 3" -> "2Fe₂O₃", "8SO 2" -> "8SO₂")
  const SUB_MAP = { '0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉' };
  const toSub = (d) => d.split('').map((c) => SUB_MAP[c] || c).join('');
  function formatChemText(str) {
    if (!str) return '';
    let s = String(str);
    const chemPat = /((?:Ca|Fe|Na|Mg|Al|Cu|Zn|Ag|Pb|Cl|Br|Si|Cr|Mn|Ba|Li|K|He|Be|Ne|Ar|H|O|N|C|S|P|F|I|B)+)\s+(\d{1,2})(?=\s|$|[.,;)+→\-])/g;
    for (let i = 0; i < 3; i++) {
      s = s.replace(chemPat, (m, sym, num, off, whole) => {
        const prev = off > 0 ? whole[off - 1] : ' ';
        if (/[a-z]/.test(prev)) return m;
        return sym + toSub(num);
      });
    }
    for (let i = 0; i < 3; i++) {
      s = s.replace(/([₀-₉])\s+((?:Ca|Fe|Na|Mg|Al|Cu|Zn|Ag|Pb|Cl|Br|Si|Cr|Mn|Ba|Li|K|H|O|N|C|S|P|F|I|B)+(?:[₀-₉]+)?)(?=\s|$|[.,;)+→\-])/g, '$1$2');
    }
    return s;
  }

  // Normalize unified feed list of all 1,732 questions
  const ALL_ITEMS = [];
  const BY_UID = {};
  const HWT_TESTS = [];
  const PYQ_CHAPTERS = {};

  for (const t of RAW.hwt) {
    const testItem = { kind: 'hwt', key: `hwt:${t.id}`, id: t.id, subject: t.subject, title: t.topic, short: `T${String(t.id).padStart(2, '0')}`, count: t.questions.length, uids: [] };
    for (const q of t.questions) {
      const uid = `hwt_${t.id}_${q.num}`;
      const rec = {
        uid,
        source: 'hwt',
        storageKey: `${t.id}_${q.num}`,
        testId: t.id,
        num: q.num,
        subject: t.subject,
        chapter: t.topic,
        year: null,
        type: 'mcq',
        qText: formatChemText(q.q),
        opts: q.opts,
        ans: q.ans,
        solText: formatChemText(q.sol),
        qImgs: q.qImgs || [],
        sImgs: q.sImgs || [],
        handle: HWT_HANDLES[t.id] || `@hwt.${slug(t.topic)}`,
        badge: `T${String(t.id).padStart(2, '0')} · Q${q.num}`,
        preview: formatChemText(q.q.slice(0, 180))
      };
      ALL_ITEMS.push(rec);
      BY_UID[uid] = rec;
      testItem.uids.push(uid);
    }
    HWT_TESTS.push(testItem);
  }

  for (const q of RAW.pyq) {
    const uid = `pyq_${q.id}`;
    const rec = {
      uid,
      source: 'pyq',
      storageKey: q.id,
      testId: null,
      num: q.num,
      subject: q.subject,
      chapter: q.chapter,
      year: q.year,
      type: q.type === 'num' ? 'num' : 'mcq',
      qText: '',
      opts: null,
      ans: q.ans,
      solText: '',
      qImgs: q.qImg ? [q.qImg] : [],
      sImgs: q.sImg ? [q.sImg] : [],
      handle: PYQ_HANDLES[q.chapter] || `@${slug(q.chapter)}`,
      badge: `${q.year} · Q${q.num}`,
      preview: q.preview || `${q.chapter} (${q.year} Q${q.num})`
    };
    ALL_ITEMS.push(rec);
    BY_UID[uid] = rec;
    if (!PYQ_CHAPTERS[q.chapter]) {
      PYQ_CHAPTERS[q.chapter] = { kind: 'pyq', key: `pyq:${q.chapter}`, subject: q.subject, title: q.chapter, short: shortLabel(q.chapter), count: 0, uids: [] };
    }
    PYQ_CHAPTERS[q.chapter].count++;
    PYQ_CHAPTERS[q.chapter].uids.push(uid);
  }
  const PYQ_CHAP_LIST = Object.values(PYQ_CHAPTERS).sort((a, b) => b.count - a.count);

  function slug(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 22);
  }
  function shortLabel(s) {
    const words = String(s || '').replace(/[,&]/g, ' ').split(/\s+/).filter(Boolean);
    if (words.length === 1) return words[0].slice(0, 6);
    return words.slice(0, 2).map((w) => w.slice(0, 3)).join('').toUpperCase();
  }
  function subjCls(subj) {
    const s = String(subj || '').toLowerCase();
    if (s.startsWith('org')) return 'org';
    if (s.startsWith('inorg')) return 'inorg';
    return 'phys';
  }

  // ---------- PERSISTENCE (exact original schema preserved!) ----------
  let store = loadStore();
  let ui = loadUi();

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          return {
            currentTestId: p.currentTestId || 1,
            theme: p.theme || 'ferrari',
            sidebarHidden: !!p.sidebarHidden,
            progress: p.progress || {},
            testsMeta: p.testsMeta || {},
            pyqProgress: p.pyqProgress || {},
            pyqTestMeta: p.pyqTestMeta || { submitted: false, elapsedSec: 0 }
          };
        }
      }
    } catch {}
    return { currentTestId: 1, theme: 'ferrari', sidebarHidden: false, progress: {}, testsMeta: {}, pyqProgress: {}, pyqTestMeta: { submitted: false, elapsedSec: 0 } };
  }
  function saveStore() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch {}
  }
  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function loadUi() {
    const base = {
      cgTheme: 'dark',
      cardTone: 'paper',
      examDate: '2027-01-01',
      dropsEnabled: true,
      dailyGoal: 75,
      soundOn: true,
      ambientFx: true,
      overdriveLeft: 0,
      bestStreak: 0,
      bestBlitz: 0,
      bestBlitzPace: [],
      bossCleared: {},
      feedMix: true,
      forYouOn: true,
      userElo: 1300,
      fsrsMap: {},
      totalReps: 0,
      recentWeakHandles: [],
      pollVotes: {},
      mythVotes: {},
      crateState: {},
      postLikes: {},
      xp: 0,
      streak: 0,
      missStreak: 0,
      todayDate: todayISO(),
      todayDone: 0,
      todayOk: 0
    };
    try {
      const raw = localStorage.getItem(UI_KEY);
      if (raw) {
        const parsed = Object.assign(base, JSON.parse(raw));
        if (parsed.todayDate !== todayISO()) {
          parsed.todayDate = todayISO();
          parsed.todayDone = 0;
          parsed.todayOk = 0;
        }
        // Upgrade older saved 20-Q default to new 75-Q target
        if (!parsed.dailyGoal || parsed.dailyGoal === 20) parsed.dailyGoal = 75;
        // One-time restore if feedMix was accidentally persisted false
        if (!parsed.mixV2) { parsed.feedMix = true; parsed.mixV2 = true; }
        return parsed;
      }
    } catch {}
    return base;
  }
  function saveUi() {
    try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch {}
  }

  // Reward deck non-repeating queues
  const rewardDeckIdx = { win: 0, comeback: 0, chill: 0 };
  const rewardShuffled = { win: [], comeback: [], chill: [] };
  function pickReward(cat) {
    const pool = REWARDS.filter((r) => r.cat === cat);
    if (!pool.length) return null;
    if (!rewardShuffled[cat].length || rewardDeckIdx[cat] >= rewardShuffled[cat].length) {
      rewardShuffled[cat] = shuffle(pool);
      rewardDeckIdx[cat] = 0;
    }
    return rewardShuffled[cat][rewardDeckIdx[cat]++];
  }

  let xpPopTimer = null;
  // ---------- DOPAMINE WEB AUDIO SFX ENGINE ----------
  let sfxCtx = null;
  function getAudio() {
    if (ui.soundOn === false) return null;
    try {
      if (!sfxCtx) sfxCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (sfxCtx.state === 'suspended') sfxCtx.resume();
      return sfxCtx;
    } catch { return null; }
  }
  function tone(ctx, freq, start, dur, type = 'triangle', vol = 0.09, endFreq = null) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(vol, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(start); o.stop(start + dur + 0.02);
  }
  function sfxCorrect(streak = 1, clutch = false) {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    // Pitch escalates subtly with streak for addictive momentum!
    const semis = Math.min(Math.max(streak - 1, 0), 7);
    const mult = Math.pow(2, semis / 12);
    const root = (clutch ? 493.88 : 523.25) * mult; // B4 clutch / C5 clean
    // Crisp layered harmonic sparkle (bright marimba + airy chime overtone)
    tone(ctx, root, t, 0.16, 'triangle', 0.11);
    tone(ctx, root * 1.25, t + 0.055, 0.19, 'triangle', 0.11);
    tone(ctx, root * 1.5, t + 0.11, 0.28, 'sine', 0.13);
    tone(ctx, root * 2.0, t + 0.155, 0.34, 'sine', 0.07);
    if (streak >= 3) {
      // Extra euphoric shimmer fifth octave on hot streak!
      tone(ctx, root * 2.5, t + 0.2, 0.38, 'sine', 0.055);
    }
  }
  function sfxRetry() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    // Short soft tactile bump (zero harsh buzz)
    tone(ctx, 210, t, 0.09, 'sine', 0.09, 145);
    tone(ctx, 165, t + 0.045, 0.09, 'triangle', 0.04, 120);
  }
  function sfxWrongFinal() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    tone(ctx, 220, t, 0.16, 'triangle', 0.1, 160);
    tone(ctx, 165, t + 0.1, 0.28, 'sawtooth', 0.045, 110);
  }
  function sfxLocked() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    tone(ctx, 320, t, 0.05, 'square', 0.025, 260);
    tone(ctx, 250, t + 0.05, 0.05, 'square', 0.02, 200);
  }
  function sfxBookmark() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    tone(ctx, 680, t, 0.07, 'sine', 0.07, 880);
  }
  function sfxTick() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    tone(ctx, 920, t, 0.032, 'triangle', 0.04, 620);
  }
  function sfxPop() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    tone(ctx, 480, t, 0.07, 'sine', 0.085, 860);
    tone(ctx, 980, t + 0.04, 0.09, 'sine', 0.05, 1180);
  }
  function sfxCrate() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    [330, 440, 554.37, 659.25, 880].forEach((f, i) => {
      tone(ctx, f, t + i * 0.05, 0.34, 'triangle', 0.075);
    });
  }
  function sfxLevelUp() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(ctx, f, t + i * 0.055, 0.65, 'triangle', 0.085);
      tone(ctx, f * 2, t + i * 0.055 + 0.02, 0.55, 'sine', 0.032);
    });
  }
  function sfxWhoosh() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.11);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1400, t);
    flt.frequency.exponentialRampToValueAtTime(420, t + 0.11);
    flt.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.055, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(t);
  }
  function sfxReveal() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    tone(ctx, 440, t, 0.08, 'sine', 0.055, 587.33);
    tone(ctx, 659.25, t + 0.05, 0.12, 'triangle', 0.05, 783.99);
  }
  function sfxBossHorn() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    tone(ctx, 98.0, t, 0.9, 'sawtooth', 0.08, 73.42);
    tone(ctx, 146.83, t + 0.04, 0.85, 'triangle', 0.09, 110.0);
    tone(ctx, 196.0, t + 0.12, 0.75, 'sine', 0.06, 130.81);
  }
  function sfxSnowChime() {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    tone(ctx, 1046.5, t, 0.22, 'sine', 0.04);
    tone(ctx, 1318.5, t + 0.06, 0.26, 'sine', 0.032);
  }
  function sfxReward(cat) {
    const ctx = getAudio(); if (!ctx) return;
    const t = ctx.currentTime;
    if (cat === 'win') {
      // Epic JoJo/anime triumphant synth fanfare
      [392.0, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
        tone(ctx, f, t + i * 0.065, 0.48, 'triangle', 0.09);
        tone(ctx, f * 2, t + i * 0.065 + 0.02, 0.42, 'sine', 0.035);
      });
    } else if (cat === 'comeback') {
      // Deep motivating pulse chord
      tone(ctx, 146.83, t, 0.45, 'triangle', 0.12);
      tone(ctx, 220.0, t + 0.08, 0.45, 'triangle', 0.08);
      tone(ctx, 293.66, t + 0.16, 0.55, 'sine', 0.08);
    } else {
      // Calm glassy breather chime
      tone(ctx, 523.25, t, 0.45, 'sine', 0.07);
      tone(ctx, 659.25, t + 0.12, 0.5, 'sine', 0.06);
      tone(ctx, 783.99, t + 0.24, 0.55, 'sine', 0.05);
    }
  }

  // Glowing spark burst right at the clicked button!
  function burstSparks(anchorEl, colors = ['#00e676', '#ffe600', '#00d4ff', '#ff6b9d']) {
    if (!anchorEl || !anchorEl.getBoundingClientRect) return;
    const r = anchorEl.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const n = 14;
    for (let i = 0; i < n; i++) {
      const d = document.createElement('span');
      d.className = 'spark-dot';
      const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.35;
      const dist = 42 + Math.random() * 58;
      d.style.left = cx + 'px';
      d.style.top = cy + 'px';
      d.style.background = colors[i % colors.length];
      d.style.setProperty('--tx', Math.cos(angle) * dist + 'px');
      d.style.setProperty('--ty', Math.sin(angle) * dist + 'px');
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 620);
    }
  }

  const SVG_SOUND_ON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" width="17" height="17"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.8 5.2a9.5 9.5 0 0 1 0 13.6"/></svg>`;
  const SVG_SOUND_OFF = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" width="17" height="17"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m22 9-6 6m0-6 6 6"/></svg>`;
  function updateSoundUI() {
    const on = ui.soundOn !== false;
    if ($('soundIco')) $('soundIco').innerHTML = on ? SVG_SOUND_ON : SVG_SOUND_OFF;
    if ($('soundLbl')) $('soundLbl').textContent = on ? 'Sound ON' : 'Muted';
    if ($('btnReelsSound')) $('btnReelsSound').innerHTML = on ? SVG_SOUND_ON : SVG_SOUND_OFF;
  }
  function toggleSound() {
    ui.soundOn = ui.soundOn === false;
    saveUi(); updateSoundUI();
    if (ui.soundOn) sfxBookmark();
  }

  function flashCardFx(uid, cls) {
    const el = document.querySelector(`[data-post-uid="${uid}"]`);
    if (!el) return;
    el.classList.remove('fx-ok', 'fx-retry', 'fx-bad');
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 460);
  }

  let feedMix = ui.feedMix !== false;
  let forYouOn = ui.forYouOn !== false;
  let feedShuffled = false;
  let feedOrderCache = [];
  let forYouCache = { items: [], posteriors: {}, ts: 0 };
  let skippedTopics = {};       // handle -> cooldown timestamp
  let sessionShown = [];        // recent uids for novelty penalty
  let reelEnterTs = performance.now();
  const usedTricks = new Set();
  const usedPolls = new Set();
  const usedMyths = new Set();
  const trickSlideIdx = {};     // trickId -> 0..2
  const trickRevealed = {};     // trickId -> bool
  const pollVotes = ui.pollVotes && typeof ui.pollVotes === 'object' ? ui.pollVotes : {};
  const mythVotes = ui.mythVotes && typeof ui.mythVotes === 'object' ? ui.mythVotes : {};
  const crateState = ui.crateState && typeof ui.crateState === 'object' ? ui.crateState : {};
  const postLikes = ui.postLikes && typeof ui.postLikes === 'object' ? ui.postLikes : {};
  let blitz = { active: false, leftMs: 60000, hits: 0, timer: null, startTs: 0, pace: [] };
  let boss = { active: false, key: null, title: '', hp: 3, maxHp: 3, cleared: 0, total: 5 };
  const bossCleared = ui.bossCleared && typeof ui.bossCleared === 'object' ? ui.bossCleared : {};

  function syncExtraState() {
    ui.feedMix = feedMix;
    ui.pollVotes = pollVotes;
    ui.mythVotes = mythVotes;
    ui.crateState = crateState;
    ui.postLikes = postLikes;
    saveUi();
  }

  function showLevelUp(lvl) {
    const el = $('lvlFlash');
    const num = $('lvlFlashNum');
    if (!el || !num) return;
    num.textContent = `LV ${lvl}`;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    sfxLevelUp();
    setTimeout(() => el.classList.add('hidden'), 1380);
  }

  function awardXp(pts, label) {
    const prevLvl = getLevel(ui.xp);
    let finalPts = pts;
    let lbl = label || `+${pts} XP`;
    if ((ui.overdriveLeft || 0) > 0 && pts <= 40) {
      finalPts = pts * 2;
      ui.overdriveLeft--;
      lbl = `2× +${finalPts} XP`;
    }
    ui.xp = (ui.xp || 0) + finalPts;
    const newLvl = getLevel(ui.xp);
    saveUi();
    updateHud();
    if (newLvl > prevLvl) showLevelUp(newLvl);
    const el = $('xpPop');
    if (el) {
      el.textContent = lbl;
      el.classList.remove('hidden');
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
      clearTimeout(xpPopTimer);
      xpPopTimer = setTimeout(() => el.classList.add('hidden'), 1120);
    }
  }
  function getLevel(xp) { return Math.floor((xp || 0) / 250) + 1; }
  function applyStandAwakening() {
    const s = ui.streak || 0;
    const tier = s >= 8 ? '3' : (s >= 5 ? '2' : (s >= 3 ? '1' : '0'));
    document.documentElement.setAttribute('data-stand', tier);
  }
  function updateHud() {
    applyStandAwakening();
    const stEl = $('hudStreak');
    if (stEl) {
      stEl.textContent = String(ui.streak || 0);
      stEl.classList.toggle('hot', (ui.streak || 0) >= 3);
    }
    if ($('hudXp')) $('hudXp').textContent = String(ui.xp || 0);
    if ($('hudLvl')) $('hudLvl').textContent = String(getLevel(ui.xp));
    const od = $('hudOverdrive');
    if (od) {
      const left = ui.overdriveLeft || 0;
      od.textContent = `2× (${left})`;
      od.classList.toggle('hidden', left <= 0);
    }
    if ($('btnReelsDrops')) $('btnReelsDrops').textContent = ui.dropsEnabled ? 'Drops: ON' : 'Drops: OFF';
    const done = ui.todayDone || 0;
    const goal = ui.dailyGoal || 75;
    if ($('dailyGoalLbl')) $('dailyGoalLbl').textContent = `${done} / ${goal} today`;
    if ($('dailyAccLbl')) {
      $('dailyAccLbl').textContent = done ? `${Math.round(((ui.todayOk || 0) / done) * 100)}% acc` : '—';
    }
    const pr = $('sidePulseFill');
    if (pr) pr.setAttribute('stroke-dashoffset', String((69.12 * (1 - Math.min(1, done / goal))).toFixed(2)));
    if ($('sidePulseText')) $('sidePulseText').textContent = `${done} / ${goal} today`;
    const seg = $('dailySegBar');
    if (seg) {
      const segCount = 25; // 25 crisp segments = 3 Qs each for 75 Q goal
      const filled = Math.min(segCount, Math.floor((done / goal) * segCount));
      let html = '';
      for (let i = 0; i < segCount; i++) {
        const cls = i < filled ? (i === filled - 1 ? 'filled latest' : 'filled') : '';
        html += `<i class="${cls}"></i>`;
      }
      seg.innerHTML = html;
    }
  }

  function getProg(rec, create = false) {
    const bucket = rec.source === 'hwt' ? store.progress : store.pyqProgress;
    if (!bucket[rec.storageKey]) {
      if (!create) return { selected: null, checked: false, attempts: 0, wrongChoices: [], mistakeDate: null, bookmarked: false, revisit: false, notes: '' };
      bucket[rec.storageKey] = { selected: null, checked: false, attempts: 0, wrongChoices: [], mistakeDate: null, bookmarked: false, revisit: false, confidence: null, mistake: null, notes: '', timeSec: 0 };
    }
    return bucket[rec.storageKey];
  }

  function isCorrect(rec, val) {
    const raw = String(val ?? '').trim();
    if (!raw) return false;
    if (rec.type === 'mcq') return raw.toUpperCase() === rec.ans.toUpperCase();
    const u = Number(raw.replace(/,/g, ''));
    const k = Number(String(rec.ans).replace(/,/g, ''));
    if (!Number.isFinite(u) || !Number.isFinite(k)) return raw.toLowerCase() === rec.ans.toLowerCase();
    return Math.abs(u - k) <= Math.max(0.02, Math.abs(k) * 0.008);
  }

  // MARKS-app 2-attempt status:
  //   'unseen'  -> 0 attempts
  //   'retry'   -> 1 wrong attempt (NOT in Mistakes yet, solution LOCKED!)
  //   'correct' -> nailed on attempt 1 OR attempt 2 (solution UNLOCKED)
  //   'wrong'   -> missed twice (OR legacy checked wrong!) -> logged in Mistakes with mistakeDate
  function getStatus(rec) {
    const p = getProg(rec);
    const atts = Number(p.attempts || 0);
    if (p.checked && p.selected && isCorrect(rec, p.selected)) return 'correct';
    if (atts === 1 && !p.checked) return 'retry';
    if (p.checked && p.selected && !isCorrect(rec, p.selected)) return 'wrong';
    return 'unseen';
  }
  function isBlindReview(rec) {
    const st = getStatus(rec);
    if (st !== 'wrong' && st !== 'correct') return false;
    if (revealedAttempted.has(rec.uid)) return false;
    if (activeView === 'feed') return forYouOn && !feedFilter.chapKey && feedFilter.status !== 'wrong';
    if (activeView === 'reels') return reelState.title === 'For You' || reelState.title === 'All Questions';
    return false;
  }
  function isSolUnlocked(rec) {
    if (isBlindReview(rec)) return false;
    const st = getStatus(rec);
    return st === 'correct' || st === 'wrong';
  }

  // ---------- RUNTIME STATE ----------
  let activeView = 'feed';
  let feedFilter = { src: 'all', subj: null, status: null, chapKey: null, chapTitle: '' };
  let feedPageSize = 12;
  let feedVisibleCount = 12;
  let solOpenMap = {};   // uid -> bool (ephemeral UI toggle)
  const revealedAttempted = new Set(); // uids re-attempted & revealed in this session
  const cardEnterTs = {}; // uid -> performance.now() when card became visible
  const twinUids = new Set(); // uids injected as Mistake Twin follow-ups
  let exploreTab = 'all';
  let exploreQuery = '';
  let mistakeSubj = 'All';
  let mistakeDateFilter = 'All';
  let savedTab = 'bookmarked';
  let profTab = 'chapters';
  let reelState = { title: 'All Questions', uids: [], idx: 0, resolvedInRun: 0, pendingReward: null };
  let toastTimer = null;

  // ---------- TOAST & THEME ----------
  function toast(msg, ms = 2000) {
    const el = $('igToast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
  }
  function applyTheme() {
    document.documentElement.setAttribute('data-cg-theme', ui.cgTheme);
    $('themeLbl').textContent = ui.cgTheme === 'dark' ? 'Light mode' : 'Dark mode';
    document.body.classList.toggle('card-dark', ui.cardTone === 'dark');
    const ctLbl = ui.cardTone === 'dark' ? 'Card: Dark' : 'Card: Paper';
    ['btnRailCardTone', 'btnReelsCardTone', 'btnMoreCardTone'].forEach((id) => { const el = $(id); if (el) el.textContent = ctLbl; });
  }
  function toggleTheme() {
    ui.cgTheme = ui.cgTheme === 'dark' ? 'light' : 'dark';
    if (ui.cgTheme === 'light' && ui.cardTone === 'dark') ui.cardTone = 'paper';
    saveUi(); applyTheme();
  }
  function toggleCardTone() {
    ui.cardTone = ui.cardTone === 'dark' ? 'paper' : 'dark';
    saveUi(); applyTheme();
    toast(ui.cardTone === 'dark' ? 'Soft Dark cards' : 'Crisp Paper cards');
  }

  // ---------- SVG ICONS ----------
  const ICO_HEART = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20.5s-7.5-4.7-9.5-9.2C1 7.6 3.3 4.5 6.8 4.5c2 0 3.7 1.1 5.2 2.9 1.5-1.8 3.2-2.9 5.2-2.9 3.5 0 5.8 3.1 4.3 6.8-2 4.5-9.5 9.2-9.5 9.2z"/></svg>`;
  const ICO_SOL = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 20.5l1.5-5.3A8.5 8.5 0 1 1 21 11.5z"/></svg>`;
  const ICO_REV = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`;
  const ICO_BM = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/></svg>`;
  const ICO_LOCK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="width:15px;height:15px"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;

  // ---------- VIEW ROUTING ----------
  function setView(v) {
    activeView = v;
    document.querySelectorAll('#igNav .ig-nav-item').forEach((b) => b.classList.toggle('active', b.dataset.view === v));
    ['feed', 'reels', 'explore', 'mistakes', 'saved', 'inbox', 'profile'].forEach((name) => {
      const el = $('view' + name[0].toUpperCase() + name.slice(1));
      if (el) el.classList.toggle('hidden', name !== v);
    });
    updateBadges();
    if (v === 'feed') renderFeed();
    if (v === 'reels') {
      if (!reelState.uids.length) launchReels('All Questions', getFilteredFeedItems().map((r) => r.uid), false);
      renderReel();
    }
    if (v === 'explore') renderExplore();
    if (v === 'mistakes') renderMistakes();
    if (v === 'saved') renderSaved();
    if (v === 'inbox') renderInbox();
    if (v === 'profile') renderProfile();
    if (v !== 'reels') {
      stopReelTimer();
      if (blitz.active) stopBlitz();
      if (boss.active) stopBoss();
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // ---------- STATS & BADGES ----------
  function computeStats() {
    let attempted = 0, correct = 0, wrong = 0, saved = 0, revisit = 0, noted = 0;
    const bySubj = { Physical: { tot: 0, att: 0, ok: 0 }, Organic: { tot: 0, att: 0, ok: 0 }, Inorganic: { tot: 0, att: 0, ok: 0 } };
    for (const r of ALL_ITEMS) {
      if (bySubj[r.subject]) bySubj[r.subject].tot++;
      const p = getProg(r);
      if (p.bookmarked) saved++;
      if (p.revisit) revisit++;
      if ((p.notes || '').trim()) noted++;
      if (p.checked && p.selected) {
        attempted++;
        if (bySubj[r.subject]) bySubj[r.subject].att++;
        if (isCorrect(r, p.selected)) { correct++; if (bySubj[r.subject]) bySubj[r.subject].ok++; }
        else wrong++;
      }
    }
    return { attempted, correct, wrong, saved, revisit, noted, bySubj };
  }

  function updateBadges() {
    const st = computeStats();
    const mb = $('navMistakeBadge');
    mb.textContent = st.wrong;
    mb.classList.toggle('hidden', st.wrong === 0);

    const threads = buildInboxThreads();
    const ib = $('navInboxBadge');
    if (ib) {
      ib.textContent = threads.length;
      ib.classList.toggle('hidden', threads.length === 0);
    }

    const sc = $('navSavedCount');
    if (sc) {
      sc.textContent = st.saved;
      sc.classList.toggle('hidden', st.saved === 0);
    }

    $('railMistakeSub').textContent = `${st.wrong} to fix`;
    $('railSavedSub').textContent = `${st.saved} saved`;
    $('railRevisitSub').textContent = `${st.revisit} marked`;

    // Sidebar daily pulse ring
    const done = ui.todayDone || 0;
    const goal = ui.dailyGoal || 75;
    const pct = Math.min(1, done / goal);
    const pr = $('sidePulseFill');
    if (pr) pr.setAttribute('stroke-dashoffset', String((69.12 * (1 - pct)).toFixed(2)));
    if ($('sidePulseText')) $('sidePulseText').textContent = `${done} / ${goal} today`;

    // Keep Stories bar Mistakes/Saved counters live without resetting scroll position
    const mCore = document.querySelector('#storiesBar button[data-sact="mistakes"] .story-core');
    if (mCore) mCore.textContent = `${st.wrong}`;
    const sCore = document.querySelector('#storiesBar button[data-sact="saved"] .story-core');
    if (sCore) sCore.textContent = `${st.saved}`;

    // Countdown
    const target = new Date((ui.examDate || '2027-01-01') + 'T00:00:00');
    const now = new Date();
    const diff = Math.ceil((target - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    if ($('sidePulseDays')) $('sidePulseDays').textContent = diff > 0 ? `${diff}d to JEE` : 'Exam day';
    $('railCountdown').textContent = `${diff > 0 ? diff + 'd left' : 'TODAY'} · ${ui.examDate}`;
    $('profTargetLbl').textContent = ui.examDate;
    if ($('profBestLbl')) $('profBestLbl').textContent = `Best: ${ui.bestStreak || 0} streak · ${ui.bestBlitz || 0} blitz`;
    $('inpExamDate').value = ui.examDate;

    $('railStats').innerHTML = Object.entries(st.bySubj).map(([name, s]) => {
      const pct = s.tot ? Math.round((s.att / s.tot) * 100) : 0;
      return `<div class="rms-row"><span class="rms-lbl">${name}</span><div class="rms-track"><div class="rms-fill" style="width:${pct}%"></div></div><span class="rms-val">${s.att}/${s.tot}</span></div>`;
    }).join('');
  }

  // ---------- STORIES BAR (1-Click Chapter Switcher) ----------
  function renderStories() {
    const st = computeStats();
    const items = [];
    items.push({ act: 'mistakes', label: 'Mistakes', core: `${st.wrong}`, ring: 'ring-mistake', cls: '', active: feedFilter.status === 'wrong' });
    items.push({ act: 'saved', label: 'Saved', core: `${st.saved}`, ring: 'ring-saved', cls: '', active: false });
    // Top PYQ chapters + first HWT tests mixed nicely for fast tapping
    for (const c of PYQ_CHAP_LIST) {
      const done = c.uids.filter((u) => getStatus(BY_UID[u]) !== 'unseen').length;
      items.push({
        act: 'chap', key: c.key, title: `PYQ · ${c.title}`, label: c.title.split(/[,&]/)[0].trim().slice(0, 10),
        core: c.short, ring: bossCleared[c.key] ? 'boss-gold' : (done >= c.count ? 'done' : ''), cls: `subj-${subjCls(c.subject)}`,
        active: feedFilter.chapKey === c.key
      });
    }
    for (const t of HWT_TESTS) {
      const done = t.uids.filter((u) => getStatus(BY_UID[u]) !== 'unseen').length;
      items.push({
        act: 'chap', key: t.key, title: `HWT T${String(t.id).padStart(2, '0')} · ${t.title}`, label: `T${t.id} ${t.title.split(' ')[0]}`,
        core: t.short, ring: bossCleared[t.key] ? 'boss-gold' : (done >= t.count ? 'done' : ''), cls: `subj-${subjCls(t.subject)}`,
        active: feedFilter.chapKey === t.key
      });
    }
    $('storiesBar').innerHTML = items.map((it) => `
      <button type="button" class="story-item ${it.active ? 'active' : ''}" data-sact="${it.act}" data-skey="${esc(it.key || '')}" data-stitle="${esc(it.title || '')}" title="${esc(it.title || it.label)}">
        <span class="story-ring ${it.ring} ${it.active ? 'selected' : ''}">
          <span class="story-core ${it.cls}">${esc(it.core)}</span>
        </span>
        <span class="story-name">${esc(it.label)}</span>
      </button>`).join('');
  }

  function getExamDaysLeft() {
    const target = new Date((ui.examDate || '2027-01-01') + 'T00:00:00');
    const now = new Date();
    return Math.max(0, Math.ceil((target - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000));
  }
  function recomputeForYou(pool) {
    if (!ENGINE) return pool;
    const res = ENGINE.rankForYou(pool, {
      fsrsMap: ui.fsrsMap || {},
      getStatus,
      getProg,
      userElo: ui.userElo || 1300,
      streak: ui.streak || 0,
      missStreak: ui.missStreak || 0,
      sessionHistory: sessionShown,
      skippedTopics,
      examDaysLeft: getExamDaysLeft(),
      nowMs: Date.now(),
      limit: Math.min(240, pool.length)
    });
    forYouCache = { items: res.items, posteriors: res.posteriors, ts: Date.now(), targetP: res.targetP };
    updateAlgoTelemetry();
    return res.items;
  }
  function updateAlgoTelemetry() {
    const el = $('algoTelemetry');
    if (!el || !ENGINE) return;
    const wk = ENGINE.weakestChapter(forYouCache.posteriors);
    const due = Object.values(ui.fsrsMap || {}).filter((c) => c.dueTs && c.dueTs <= Date.now()).length;
    el.textContent = `Elo ${ui.userElo || 1300} · ${due} due${wk ? ' · ' + wk.chapter.split(/[,&]/)[0].trim() : ''}`;
  }

  // ---------- FILTERING ----------
  function getFilteredFeedItems() {
    let pool = ALL_ITEMS;
    if (feedFilter.chapKey) {
      if (feedFilter.chapKey.startsWith('hwt:')) {
        const tid = Number(feedFilter.chapKey.slice(4));
        const t = HWT_TESTS.find((x) => x.id === tid);
        pool = t ? t.uids.map((u) => BY_UID[u]) : [];
      } else if (feedFilter.chapKey.startsWith('pyq:')) {
        const ch = feedFilter.chapKey.slice(4);
        pool = PYQ_CHAPTERS[ch] ? PYQ_CHAPTERS[ch].uids.map((u) => BY_UID[u]) : [];
      } else if (feedFilter.chapKey.startsWith('year:')) {
        const yr = Number(feedFilter.chapKey.slice(5));
        pool = ALL_ITEMS.filter((r) => r.year === yr);
      }
    } else {
      if (feedFilter.src !== 'all') pool = pool.filter((r) => r.source === feedFilter.src);
      if (feedFilter.subj) pool = pool.filter((r) => r.subject === feedFilter.subj);
    }
    if (feedFilter.status === 'unseen') pool = pool.filter((r) => getStatus(r) === 'unseen');
    else if (feedFilter.status === 'wrong') pool = pool.filter((r) => getStatus(r) === 'wrong');
    else if (feedFilter.status === 'num') pool = pool.filter((r) => r.type === 'num');
    if (feedShuffled) {
      if (feedOrderCache.length !== pool.length) feedOrderCache = shuffle(pool);
      return feedOrderCache;
    }
    if (forYouOn && !feedFilter.chapKey && ENGINE) {
      if (!forYouCache.items.length || Date.now() - forYouCache.ts > 45000) {
        return recomputeForYou(pool);
      }
      const allowed = new Set(pool.map((r) => r.uid));
      const hit = forYouCache.items.filter((r) => allowed.has(r.uid));
      return hit.length >= Math.min(12, pool.length) ? hit : recomputeForYou(pool);
    }
    return pool;
  }

  // ---------- FEED EXTRA CARDS (Trick Carousel, Poll, Wallpaper Interlude, Mystery Crate) ----------
  function buildTrickHTML(tr) {
    const idx = Math.max(0, Math.min((trickSlideIdx[tr.id] || 0), tr.slides.length - 1));
    const sl = tr.slides[idx];
    const rev = !!trickRevealed[tr.id];
    const sCls = subjCls(tr.subject);
    const hasRev = !!sl.reveal;
    return `
      <article class="post-card trick-card" data-trick-id="${esc(tr.id)}">
        <header class="post-head">
          <div class="avatar-ring xs"><div class="avatar-core subj-${sCls}">${tr.subject[0]}</div></div>
          <div class="post-head-meta">
            <div class="post-handle">${esc(tr.handle)} <span class="verified-dot">✓</span></div>
            <div class="post-sub"><span>${esc(tr.subject)}</span>·<span>${esc(tr.tag)}</span>·<span>${idx + 1}/${tr.slides.length}</span></div>
          </div>
          <span class="status-pill">${esc(tr.title)}</span>
        </header>
        <div class="trick-stage">
          <button type="button" class="trick-arrow prev" data-tr-dir="-1" data-tr-id="${esc(tr.id)}" ${idx === 0 ? 'disabled' : ''}>‹</button>
          <div class="trick-slide-head">${esc(sl.head)}</div>
          <div class="trick-slide-body">${esc(sl.body)}</div>
          ${hasRev ? (rev
            ? `<div class="trick-reveal-ans">✓ ${esc(sl.reveal)}</div>`
            : `<button type="button" class="trick-reveal-btn" data-tr-reveal="${esc(tr.id)}">Tap to reveal</button>`) : ''}
          <button type="button" class="trick-arrow next" data-tr-dir="1" data-tr-id="${esc(tr.id)}" ${idx >= tr.slides.length - 1 ? 'disabled' : ''}>›</button>
        </div>
        <div class="trick-dots">${tr.slides.map((_, i) => `<i class="${i === idx ? 'active' : ''}"></i>`).join('')}</div>
      </article>`;
  }

  function buildPollHTML(pl) {
    const voted = pollVotes[pl.id] || null;
    const isOk = voted && voted === pl.ans;
    const pctA = voted ? (pl.ans === 'a' ? 78 : 22) : 0;
    const pctB = voted ? (pl.ans === 'b' ? 78 : 22) : 0;
    const clsA = voted ? (pl.ans === 'a' ? 'ok' : (voted === 'a' ? 'bad' : '')) : '';
    const clsB = voted ? (pl.ans === 'b' ? 'ok' : (voted === 'b' ? 'bad' : '')) : '';
    const sCls = subjCls(pl.subject);
    return `
      <article class="post-card" data-poll-id="${esc(pl.id)}">
        <header class="post-head">
          <div class="avatar-ring xs"><div class="avatar-core subj-${sCls}">${pl.subject[0]}</div></div>
          <div class="post-head-meta">
            <div class="post-handle">${esc(pl.handle)} <span class="verified-dot">✓</span></div>
            <div class="post-sub"><span>${esc(pl.subject)}</span>·<span>QUICK POLL</span></div>
          </div>
          ${voted ? `<span class="status-pill ${isOk ? 'ok' : 'bad'}">${isOk ? '+15 XP' : 'Trap!'}</span>` : ''}
        </header>
        <div class="poll-card-body">
          <div class="poll-q">${esc(pl.q)}</div>
          <div class="poll-choices">
            <button type="button" class="poll-opt ${clsA}" data-poll-vote="a" data-pid="${esc(pl.id)}" ${voted ? 'disabled' : ''}>
              <i class="poll-fill" style="width:${pctA}%"></i>
              <span>${esc(pl.a)}</span>
              ${voted ? `<span>${pl.ans === 'a' ? '✓' : (voted === 'a' ? '✕' : '')}</span>` : ''}
            </button>
            <button type="button" class="poll-opt ${clsB}" data-poll-vote="b" data-pid="${esc(pl.id)}" ${voted ? 'disabled' : ''}>
              <i class="poll-fill" style="width:${pctB}%"></i>
              <span>${esc(pl.b)}</span>
              ${voted ? `<span>${pl.ans === 'b' ? '✓' : (voted === 'b' ? '✕' : '')}</span>` : ''}
            </button>
          </div>
          ${voted ? `<div class="poll-why">${esc(pl.why)}</div>` : ''}
        </div>
      </article>`;
  }

  function buildInterludeHTML(rw) {
    return `
      <article class="interlude-card">
        <img src="${rw.src}" alt="${esc(rw.tag)}" decoding="async" />
        <div class="interlude-scrim"></div>
        <div class="interlude-copy">
          <span class="interlude-tag">${esc(rw.tag)}</span>
          <div class="interlude-quote">${esc(rw.quote)}</div>
        </div>
      </article>`;
  }

  function buildMythHTML(my) {
    const voted = mythVotes[my.id]; // true | false | undefined
    const hasVoted = typeof voted === 'boolean';
    const isOk = hasVoted && voted === my.ans;
    const tCls = hasVoted ? (my.ans === true ? 'ok' : (voted === true ? 'bad' : '')) : '';
    const fCls = hasVoted ? (my.ans === false ? 'ok' : (voted === false ? 'bad' : '')) : '';
    const sCls = subjCls(my.subject);
    return `
      <article class="post-card" data-myth-id="${esc(my.id)}">
        <header class="post-head">
          <div class="avatar-ring xs"><div class="avatar-core subj-${sCls}">${my.subject[0]}</div></div>
          <div class="post-head-meta">
            <div class="post-handle">${esc(my.handle)} <span class="verified-dot">✓</span></div>
            <div class="post-sub"><span>${esc(my.subject)}</span>·<span>FACT OR MYTH</span></div>
          </div>
          ${hasVoted ? `<span class="status-pill ${isOk ? 'ok' : 'bad'}">${isOk ? '+15 XP' : 'Trap!'}</span>` : ''}
        </header>
        <div class="myth-body">
          <div class="myth-stmt">${esc(my.stmt)}</div>
          <div class="myth-actions">
            <button type="button" class="myth-btn ${tCls}" data-myth-vote="true" data-mid="${esc(my.id)}" ${hasVoted ? 'disabled' : ''}>TRUE</button>
            <button type="button" class="myth-btn ${fCls}" data-myth-vote="false" data-mid="${esc(my.id)}" ${hasVoted ? 'disabled' : ''}>FALSE</button>
          </div>
          ${hasVoted ? `<div class="poll-why">${esc(my.why)}</div>` : ''}
        </div>
      </article>`;
  }

  function buildSocialPostHTML(fp) {
    const liked = !!postLikes[fp.id];
    const likeCount = (fp.likes || 0) + (liked ? 1 : 0);
    const avLetter = fp.handle.replace('@', '')[0].toUpperCase();
    return `
      <article class="post-card" data-social-id="${esc(fp.id)}">
        <header class="post-head">
          <div class="avatar-ring xs"><div class="avatar-core">${avLetter}</div></div>
          <div class="post-head-meta">
            <div class="post-handle">${esc(fp.handle)} <span class="verified-dot">✓</span></div>
            <div class="post-sub"><span>${esc(fp.loc)}</span></div>
          </div>
          <span class="status-pill">Break</span>
        </header>
        <div class="social-media-wrap" data-social-dbl="${esc(fp.id)}" title="Double-tap to like">
          <img class="social-img" src="${fp.src}" alt="${esc(fp.handle)}" decoding="async" />
        </div>
        <div class="social-foot">
          <div class="social-actions">
            <button type="button" class="act-btn ${liked ? 'liked' : ''}" data-social-like="${esc(fp.id)}" aria-label="Like">${ICO_HEART}</button>
          </div>
          <div class="social-likes">${likeCount.toLocaleString()} likes</div>
          <div class="social-cap"><strong>${esc(fp.handle.replace('@', ''))}</strong>${esc(fp.cap)}</div>
        </div>
      </article>`;
  }

  function buildCrateHTML(cid) {
    const st = crateState[cid];
    if (!st) {
      return `
        <article class="crate-card" data-crate-id="${esc(cid)}" role="button" tabindex="0">
          <div class="crate-kicker">DROP · UNOPENED</div>
          <div class="crate-title">Sealed Supply Crate</div>
          <div class="crate-sub">Tap to crack open</div>
        </article>`;
    }
    return `
      <article class="crate-card crate-opened">
        <div class="crate-kicker">${esc(st.kicker)}</div>
        <div class="crate-title">${esc(st.title)}</div>
        <div class="crate-sub">${esc(st.sub)}</div>
        <span class="crate-reward-val">${esc(st.val)}</span>
      </article>`;
  }

  // Universal shuffled decks so reward wallpapers & break photos work everywhere in the feed (not chapter-locked)
  const feedRewardDeck = REWARDS.length ? shuffle(REWARDS) : [];
  const feedSocialDeck = FEED_POSTS.length ? shuffle(FEED_POSTS) : [];
  const moodBuckets = {
    win: shuffle(REWARDS.filter((r) => r.cat === 'win')),
    comeback: shuffle(REWARDS.filter((r) => r.cat === 'comeback')),
    chill: shuffle(REWARDS.filter((r) => r.cat === 'chill'))
  };
  const moodIdx = { win: 0, comeback: 0, chill: 0 };
  function pickMoodReward() {
    if (!REWARDS.length) return null;
    const cat = (ui.streak || 0) >= 3 ? 'win' : ((ui.missStreak || 0) >= 1 ? 'comeback' : 'chill');
    const bucket = moodBuckets[cat] && moodBuckets[cat].length ? moodBuckets[cat] : feedRewardDeck;
    if (!bucket.length) return null;
    const item = bucket[moodIdx[cat] % bucket.length];
    moodIdx[cat] = (moodIdx[cat] || 0) + 1;
    return item;
  }

  // Queue 1 unseen question from the exact same concept/handle 2 cards later after a double miss
  function queueMistakeTwin(rec) {
    if (!rec) return;
    const twin = ALL_ITEMS.find((x) => x.uid !== rec.uid && x.handle === rec.handle && getStatus(x) === 'unseen' && !twinUids.has(x.uid));
    if (!twin) return;
    twinUids.add(twin.uid);
    if (activeView === 'reels' && Array.isArray(reelState.uids)) {
      const insertAt = Math.min(reelState.uids.length, reelState.idx + 2);
      const existingIdx = reelState.uids.indexOf(twin.uid);
      if (existingIdx !== -1 && existingIdx > reelState.idx + 1) reelState.uids.splice(existingIdx, 1);
      if (!reelState.uids.includes(twin.uid)) reelState.uids.splice(insertAt, 0, twin.uid);
      return;
    }
    const stream = $('postsStream');
    const curEl = stream ? stream.querySelector(`[data-post-uid="${rec.uid}"]`) : null;
    if (!curEl) return;
    // Skip 1 question card ahead so there's a natural 1-card buffer before the Twin
    let anchor = curEl.nextElementSibling;
    while (anchor && !anchor.hasAttribute('data-post-uid') && anchor.nextElementSibling) {
      anchor = anchor.nextElementSibling;
    }
    const target = anchor || curEl;
    if (stream.querySelector(`[data-post-uid="${twin.uid}"]`)) return;
    target.insertAdjacentHTML('afterend', buildPostHTML(twin, false));
    if (feedDwellObs) {
      const inserted = stream.querySelector(`[data-post-uid="${twin.uid}"]`);
      if (inserted) feedDwellObs.observe(inserted);
    }
  }

  // Build interleaved HTML for slice [startIdx..endIdx)
  function buildFeedChunkHTML(slice, startIdx) {
    const parts = [];
    for (let k = 0; k < slice.length; k++) {
      const pos = startIdx + k + 1;
      parts.push(buildPostHTML(slice[k], false));
      if (feedMix) {
        const weakH = Array.isArray(ui.recentWeakHandles) ? ui.recentWeakHandles : [];
        if (pos % 10 === 0) {
          parts.push(buildCrateHTML(`crate_${pos}`));
        } else if (pos % 9 === 0 && MYTHS.length) {
          const my = ENGINE ? ENGINE.pickContextualExtra(MYTHS, usedMyths, weakH) : MYTHS[(Math.floor(pos / 9) - 1) % MYTHS.length];
          if (my) parts.push(buildMythHTML(my));
        } else if (pos % 7 === 0 && POLLS.length) {
          const pl = ENGINE ? ENGINE.pickContextualExtra(POLLS, usedPolls, weakH) : POLLS[(Math.floor(pos / 7) - 1) % POLLS.length];
          if (pl) parts.push(buildPollHTML(pl));
        } else if (pos % 5 === 0 && feedRewardDeck.length) {
          const rw = pickMoodReward() || feedRewardDeck[(Math.floor(pos / 5) - 1) % feedRewardDeck.length];
          if (rw) parts.push(buildInterludeHTML(rw));
        } else if (pos % 4 === 0 && feedSocialDeck.length) {
          parts.push(buildSocialPostHTML(feedSocialDeck[(Math.floor(pos / 4) - 1) % feedSocialDeck.length]));
        } else if (pos % 3 === 0 && TRICKS.length) {
          const tr = ENGINE ? ENGINE.pickContextualExtra(TRICKS, usedTricks, weakH) : TRICKS[(Math.floor(pos / 3) - 1) % TRICKS.length];
          if (tr) parts.push(buildTrickHTML(tr));
        }
      }
    }
    return parts.join('');
  }

  function appendMoreFeed() {
    const pool = getFilteredFeedItems();
    if (feedVisibleCount >= pool.length) return;
    const prev = feedVisibleCount;
    feedVisibleCount = Math.min(pool.length, feedVisibleCount + feedPageSize);
    const chunk = pool.slice(prev, feedVisibleCount);
    $('postsStream').insertAdjacentHTML('beforeend', buildFeedChunkHTML(chunk, prev));
    observeFeedPosts();
    $('btnLoadMore').classList.toggle('hidden', feedVisibleCount >= pool.length);
    $('feedCountMeta').textContent = `${feedVisibleCount} / ${pool.length}`;
  }

  function preloadNextReels() {
    for (let d = 1; d <= 2; d++) {
      const uid = reelState.uids[reelState.idx + d];
      const r = uid ? BY_UID[uid] : null;
      if (!r) continue;
      [...(r.qImgs || []), ...(r.sImgs || [])].forEach((src) => {
        const im = new Image(); im.src = src;
      });
    }
  }

  // ---------- BUILD POST CARD HTML ----------
  function buildPostHTML(rec, inReel = false) {
    const p = getProg(rec);
    const st = getStatus(rec);
    const blind = isBlindReview(rec);
    const unlocked = isSolUnlocked(rec);
    const solOpen = unlocked && !!solOpenMap[rec.uid];
    const wrongChoices = blind ? [] : (Array.isArray(p.wrongChoices) ? p.wrongChoices.map((x) => x.toUpperCase()) : []);
    const sCls = subjCls(rec.subject);
    const avatarTxt = rec.subject[0];

    const mediaParts = [];
    if (rec.qText) mediaParts.push(`<div class="post-q-text">${esc(rec.qText)}</div>`);
    if (rec.qImgs.length) {
      rec.qImgs.forEach((src) => {
        mediaParts.push(`<img class="post-img" src="${src}" alt="${esc(rec.badge)}" loading="${inReel ? 'eager' : 'lazy'}" data-zoom="${src}" />`);
      });
    }

    let answerHtml = '';
    if (rec.type === 'mcq') {
      const hasOptText = rec.opts && Object.keys(rec.opts).length > 0;
      const letters = ['A', 'B', 'C', 'D'];
      answerHtml = `<div class="post-options ${hasOptText ? '' : 'grid-4'}">
        ${letters.map((L) => {
          let cls = 'ig-opt';
          let dis = '';
          if (p.checked && !blind) {
            if (L === rec.ans.toUpperCase()) cls += ' correct';
            else if (L === (p.selected || '').toUpperCase() && st === 'wrong') cls += ' wrong';
            else if (wrongChoices.includes(L)) cls += ' eliminated';
          } else if (wrongChoices.includes(L)) {
            cls += ' eliminated';
            dis = 'disabled';
          } else if (!blind && L === (p.selected || '').toUpperCase()) {
            cls += ' selected';
          }
          const txt = hasOptText ? esc(rec.opts[L] || '') : `Option ${L}`;
          return `<button type="button" class="${cls}" data-uid="${rec.uid}" data-opt="${L}" ${dis}><span class="opt-badge">${L}</span><span>${txt}</span></button>`;
        }).join('')}
      </div>`;
    } else {
      const hintDis = p.checked && !blind ? 'disabled' : '';
      answerHtml = `<div class="post-num-row">
        <input type="text" class="ig-num-input" inputmode="decimal" placeholder="${st === 'retry' ? 'Attempt 2/2 — try again...' : 'Enter numerical answer...'}" value="${esc(blind || st === 'retry' ? '' : (p.selected || ''))}" data-num-uid="${rec.uid}" ${hintDis} />
        <button type="button" class="ig-btn ig-btn-primary ig-btn-sm" data-check-uid="${rec.uid}" ${hintDis}>Check</button>
      </div>`;
    }

    let fbHtml = '';
    if (st === 'correct' && !blind) {
      const isClutch = Number(p.attempts) >= 2;
      fbHtml = `<div class="post-feedback compact ok">✓ ${isClutch ? 'CLUTCH +20 XP' : '+40 XP'} · ${esc(rec.ans)}</div>`;
    } else if (st === 'retry') {
      fbHtml = `<div class="post-feedback compact retry"><i class="retry-pip"></i> 1/2</div>`;
    } else if (st === 'wrong' && !blind) {
      fbHtml = `<div class="post-feedback compact bad">✕ ${esc(rec.ans)}${p.mistakeDate ? ' · ' + esc(p.mistakeDate) : ''}</div>`;
    }

    let solHtml = '';
    if (solOpen) {
      const innerSol = [];
      if (rec.solText) innerSol.push(`<div class="sol-text">${esc(rec.solText)}</div>`);
      if (rec.sImgs.length) {
        innerSol.push(`<div class="sol-img-box">${rec.sImgs.map((s) => `<img class="post-img" src="${s}" alt="Solution ${esc(rec.badge)}" loading="lazy" data-zoom="${s}" />`).join('')}</div>`);
      }
      if (!innerSol.length) innerSol.push(`<div class="sol-text">Correct Answer Key: <strong>${esc(rec.ans)}</strong></div>`);
      solHtml = `<div class="post-solution">
        <div class="sol-top"><strong>Step-by-step Solution</strong><span class="sol-key-chip">KEY: ${esc(rec.ans)}</span></div>
        ${innerSol.join('')}
      </div>`;
    }

    const statusBadge = blind
      ? (st === 'wrong' ? '<span class="status-pill bad">↻ Mistake</span>' : '<span class="status-pill">↻ Review</span>')
      : (st === 'correct'
        ? '<span class="status-pill ok">✓ Correct</span>'
        : (st === 'retry' ? '<span class="status-pill" style="color:#fbbf24;border-color:#fbbf24;">1/2 Left</span>' : (st === 'wrong' ? '<span class="status-pill bad">✕ Mistake</span>' : (p.revisit ? '<span class="status-pill">↻ Revisit</span>' : (twinUids.has(rec.uid) ? '<span class="status-pill">Twin</span>' : '')))));

    const solIcon = unlocked ? ICO_SOL : ICO_LOCK;
    const solLbl = unlocked ? (solOpen ? 'Hide' : 'Solution') : `${!blind && p.attempts ? '1/2' : '0/2'}`;
    const solCls = unlocked ? (st === 'wrong' && !solOpen ? 'sol-pulse' : '') : 'sol-locked';

    return `
      <article class="post-card" data-post-uid="${rec.uid}">
        <header class="post-head">
          <div class="avatar-ring xs"><div class="avatar-core subj-${sCls}">${avatarTxt}</div></div>
          <div class="post-head-meta">
            <div class="post-handle">${esc(rec.handle)} <span class="verified-dot" title="Verified Key">✓</span></div>
            <div class="post-sub"><span>${esc(rec.subject)}</span>·<span>${esc(rec.badge)}</span>${statusBadge}</div>
          </div>
          ${st === 'wrong' && !blind ? `<button type="button" class="link-btn accent" data-retry-uid="${rec.uid}" title="Try this question again">Retry</button>` : ''}
        </header>

        <div class="post-media" data-dbl-uid="${rec.uid}" title="Double-tap to bookmark">
          ${mediaParts.join('')}
        </div>

        ${answerHtml}
        ${fbHtml}

        <div class="post-actions">
          <button type="button" class="act-btn ${st === 'correct' && !blind ? 'liked' : ''}" data-act="like" data-uid="${rec.uid}" title="Mark Got It">${ICO_HEART}</button>
          <button type="button" class="act-btn ${solCls}" data-act="sol" data-uid="${rec.uid}" title="${unlocked ? 'Toggle Solution (S)' : 'Attempt twice to unlock Solution'}">${solIcon}<span>${solLbl}</span></button>
          <button type="button" class="act-btn ${p.revisit ? 'revisited' : ''}" data-act="revisit" data-uid="${rec.uid}" title="Mark Revisit (R)">${ICO_REV}</button>
          <span class="act-spacer"></span>
          <button type="button" class="act-btn ${p.bookmarked ? 'saved' : ''}" data-act="save" data-uid="${rec.uid}" title="Bookmark (B)">${ICO_BM}</button>
        </div>

        ${solHtml}

        <div class="post-note-row">
          <input type="text" class="post-note-input" placeholder="Add a takeaway note..." value="${esc(p.notes || '')}" data-note-uid="${rec.uid}" />
          <button type="button" class="link-btn accent" data-save-note="${rec.uid}">Post</button>
        </div>
      </article>`;
  }

  // ---------- FEED RENDER ----------
  function renderFeed() {
    renderStories();
    updateBadges();

    // Update quick filter chips active state
    if ($('chipForYou')) $('chipForYou').classList.toggle('active', forYouOn && !feedShuffled && !feedFilter.chapKey);
    document.querySelectorAll('#quickFilterChips .ig-chip').forEach((b) => {
      if (b.dataset.src) b.classList.toggle('active', !forYouOn && !feedFilter.chapKey && feedFilter.src === b.dataset.src);
      if (b.dataset.subj) b.classList.toggle('active', !feedFilter.chapKey && feedFilter.subj === b.dataset.subj);
      if (b.dataset.status) b.classList.toggle('active', feedFilter.status === b.dataset.status);
    });

    const banner = $('activeChapBanner');
    if (feedFilter.chapKey) {
      $('activeChapText').textContent = `Showing: ${feedFilter.chapTitle}`;
      banner.classList.remove('hidden');
    } else banner.classList.add('hidden');

    if ($('chipMixToggle')) $('chipMixToggle').classList.toggle('active', feedMix);
    if ($('chipShuffleFeed')) $('chipShuffleFeed').classList.toggle('active', feedShuffled);

    const pool = getFilteredFeedItems();
    const slice = pool.slice(0, feedVisibleCount);
    const stream = $('postsStream');

    if (!pool.length) {
      stream.innerHTML = `<div class="empty-state"><h3>No questions match this filter</h3><p>Clear your filter or pick another Story ring above.</p></div>`;
      $('loadMoreWrap').classList.add('hidden');
      return;
    }

    stream.innerHTML = buildFeedChunkHTML(slice, 0);
    observeFeedPosts();
    $('loadMoreWrap').classList.remove('hidden');
    $('btnLoadMore').classList.toggle('hidden', feedVisibleCount >= pool.length);
    $('feedCountMeta').textContent = `${slice.length} / ${pool.length}`;
  }

  // ---------- REELS MODE (+ Reward Wallpaper Interstitials!) ----------
  function launchReels(title, uids, switchNow = true) {
    if (!uids.length) { toast('No questions in this queue yet!'); return; }
    reelState = { title, uids: [...uids], idx: 0, resolvedInRun: 0, pendingReward: null };
    if (switchNow) setView('reels');
    else renderReel();
  }
  function maybeQueueReward(outcome) {
    if (!ui.dropsEnabled || activeView !== 'reels' || !REWARDS.length) return;
    if (outcome === 'correct' && ui.streak > 0 && ui.streak % 3 === 0) {
      const rw = pickReward('win');
      if (rw) {
        awardXp(50, `🔥 +50`);
        reelState.pendingReward = { ...rw, bonus: `+50 XP · ${ui.streak}×`, cta: 'Keep Going →', _sfxPending: true };
      }
    } else if (outcome === 'wrong' && ui.missStreak >= 2) {
      const rw = pickReward('comeback');
      if (rw) {
        ui.missStreak = 0; saveUi();
        reelState.pendingReward = { ...rw, bonus: 'RESET', cta: 'Back In →', _sfxPending: true };
      }
    } else if (reelState.resolvedInRun > 0 && reelState.resolvedInRun % 5 === 0) {
      const rw = pickReward('chill');
      if (rw) {
        awardXp(25, '+25 XP');
        reelState.pendingReward = { ...rw, bonus: `${reelState.resolvedInRun} DONE · +25 XP`, cta: 'Next →', _sfxPending: true };
      }
    }
  }
  // ---------- 60s SPEED BLITZ + #5 GHOST RACE ----------
  function updateBlitzBar() {
    const wrap = $('blitzBarWrap');
    const btn = $('btnReelsBlitz');
    if (btn) btn.classList.toggle('blitz-on', blitz.active);
    if (!wrap) return;
    wrap.classList.toggle('hidden', !blitz.active);
    if (!blitz.active) return;
    const secs = Math.max(0, blitz.leftMs / 1000);
    const pct = Math.min(100, (secs / 60) * 100);
    const lbl = $('blitzLbl');
    const fill = $('blitzFill');
    if (lbl) { lbl.textContent = `${secs.toFixed(1)}s`; lbl.classList.toggle('urgent', secs <= 10); }
    if (fill) { fill.style.width = `${pct}%`; fill.classList.toggle('urgent', secs <= 10); }
    const elapsed = performance.now() - blitz.startTs;
    const gDot = $('blitzGhostDot');
    const pace = Array.isArray(ui.bestBlitzPace) ? ui.bestBlitzPace : [];
    if (gDot && pace.length > 0) {
      gDot.classList.remove('hidden');
      const gHits = pace.filter((t) => t <= elapsed).length;
      const gPct = Math.min(100, (elapsed / 60000) * 100);
      gDot.style.left = `${gPct}%`;
      if ($('blitzScoreLbl')) $('blitzScoreLbl').textContent = `${blitz.hits} · ${gHits}`;
    } else {
      if (gDot) gDot.classList.add('hidden');
      if ($('blitzScoreLbl')) $('blitzScoreLbl').textContent = `${blitz.hits}`;
    }
  }
  function stopBlitz() {
    if (blitz.timer) { clearInterval(blitz.timer); blitz.timer = null; }
    blitz.active = false;
    updateBlitzBar();
  }
  function finishBlitz() {
    const hits = blitz.hits;
    const runPace = [...blitz.pace];
    stopBlitz();
    if (hits > (ui.bestBlitz || 0)) {
      ui.bestBlitz = hits;
      ui.bestBlitzPace = runPace;
      saveUi();
    }
    const rw = pickReward(hits >= 4 ? 'win' : (hits >= 2 ? 'chill' : 'comeback')) || REWARDS[0];
    sfxReward(hits >= 4 ? 'win' : 'chill');
    if (rw) {
      reelState.pendingReward = {
        ...rw,
        tag: `BLITZ · ${hits} HIT${hits === 1 ? '' : 'S'}`,
        bonus: `BEST: ${ui.bestBlitz}`,
        quote: hits >= 5 ? 'Unreal reflexes. That speed buys 15 extra minutes in the hall.' : 'Solid round. Chase your ghost and shatter your best.',
        cta: 'Run Again →',
        _isBlitzEnd: true
      };
    }
    renderReel();
  }
  function startBlitz() {
    stopBoss();
    stopBlitz();
    const mcqPool = shuffle(ALL_ITEMS.filter((r) => r.type === 'mcq' && getStatus(r) !== 'correct').map((r) => r.uid));
    if (!mcqPool.length) return;
    blitz = { active: true, leftMs: 60000, hits: 0, timer: null, startTs: performance.now(), pace: [] };
    reelState = { title: '60s Blitz', uids: mcqPool.slice(0, 60), idx: 0, resolvedInRun: 0, pendingReward: null };
    if (activeView !== 'reels') setView('reels');
    else renderReel();
    updateBlitzBar();
    sfxBookmark();
    let last = performance.now();
    blitz.timer = setInterval(() => {
      if (activeView !== 'reels' || !blitz.active) { stopBlitz(); return; }
      const now = performance.now();
      blitz.leftMs -= (now - last);
      last = now;
      if (blitz.leftMs <= 0) { finishBlitz(); return; }
      updateBlitzBar();
    }, 100);
  }

  // ---------- #3 SURPRISE BOSS INVASION (Only at >=80% chapter done & unattempted left!) ----------
  function updateBossBar() {
    const wrap = $('bossBarWrap');
    if (!wrap) return;
    wrap.classList.toggle('hidden', !boss.active);
    if (!boss.active) return;
    if ($('bossLbl')) $('bossLbl').textContent = `${boss.cleared} / ${boss.total}`;
    if ($('bossHp')) {
      let hearts = '';
      for (let i = 0; i < boss.maxHp; i++) {
        hearts += `<svg class="${i >= boss.hp ? 'lost' : ''}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 20.5s-7.5-4.7-9.5-9.2C1 7.6 3.3 4.5 6.8 4.5c2 0 3.7 1.1 5.2 2.9 1.5-1.8 3.2-2.9 5.2-2.9 3.5 0 5.8 3.1 4.3 6.8-2 4.5-9.5 9.2-9.5 9.2z"/></svg>`;
      }
      $('bossHp').innerHTML = hearts;
    }
  }
  function stopBoss() {
    boss.active = false;
    updateBossBar();
  }
  function getChapterInfo(rec) {
    if (rec.source === 'hwt') {
      const t = HWT_TESTS.find((x) => x.id === rec.testId);
      return t ? { key: t.key, title: t.topic || t.title, uids: t.uids } : null;
    }
    const ch = PYQ_CHAPTERS[rec.chapter];
    return ch ? { key: ch.key, title: ch.title, uids: ch.uids } : null;
  }
  function checkSurpriseBoss(rec) {
    if (boss.active || blitz.active) return false;
    const info = getChapterInfo(rec);
    if (!info || bossCleared[info.key]) return false;
    const unattempted = info.uids.filter((u) => getStatus(BY_UID[u]) === 'unseen');
    const doneRatio = (info.uids.length - unattempted.length) / info.uids.length;
    // Trigger ONLY when >=80% solved AND unattempted questions remain!
    if (doneRatio >= 0.8 && unattempted.length >= 1) {
      const lineup = shuffle(unattempted).slice(0, Math.min(5, unattempted.length));
      triggerBossInvasion(info.key, info.title, lineup);
      return true;
    }
    return false;
  }
  function triggerBossInvasion(key, title, lineup) {
    const ov = $('bossInvasion');
    const bg = $('biBg');
    const ttl = $('biTitle');
    const hts = $('biHearts');
    const enterBtn = $('btnBossEnter');
    if (!ov) return;
    const art = pickReward('win') || REWARDS[0];
    if (bg && art) bg.style.backgroundImage = `url('${art.src}')`;
    if (ttl) ttl.textContent = title;
    if (hts) {
      hts.innerHTML = [0, 1, 2].map(() => `<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.7-9.5-9.2C1 7.6 3.3 4.5 6.8 4.5c2 0 3.7 1.1 5.2 2.9 1.5-1.8 3.2-2.9 5.2-2.9 3.5 0 5.8 3.1 4.3 6.8-2 4.5-9.5 9.2-9.5 9.2z"/></svg>`).join('');
    }
    ov.classList.remove('hidden');
    sfxReward('comeback');
    if (enterBtn) {
      enterBtn.onclick = () => {
        ov.classList.add('hidden');
        boss = { active: true, key, title, hp: 3, maxHp: 3, cleared: 0, total: lineup.length };
        reelState = { title: title, uids: lineup, idx: 0, resolvedInRun: 0, pendingReward: null };
        setView('reels');
        updateBossBar();
      };
    }
  }
  function finishBoss(won) {
    const k = boss.key, t = boss.title, hpLeft = boss.hp;
    stopBoss();
    if (won) {
      bossCleared[k] = true;
      ui.bossCleared = bossCleared;
      saveUi();
      awardXp(120, '+120');
      const rw = pickReward('win') || REWARDS[0];
      sfxReward('win');
      if (rw) {
        reelState.pendingReward = { ...rw, tag: t.toUpperCase(), bonus: `${hpLeft} ♥`, quote: '', cta: '→', _isBossEnd: true };
      }
    } else {
      const rw = pickReward('comeback') || REWARDS[0];
      sfxWrongFinal();
      if (rw) {
        reelState.pendingReward = { ...rw, tag: t.toUpperCase(), bonus: '0 ♥', quote: '', cta: '↻', _isBossRetry: true, _bossKey: k, _bossTitle: t };
      }
    }
    renderReel();
  }

  let reelSlideDir = '';
  function dismissRewardAndAdvance() {
    const pr = reelState.pendingReward;
    reelState.pendingReward = null;
    if (pr?._isBlitzEnd) { startBlitz(); return; }
    if (pr?._isBossEnd) { setView('explore'); return; }
    if (pr?._isBossRetry) {
      const fake = { source: pr._bossKey.startsWith('hwt:') ? 'hwt' : 'pyq', testId: pr._bossKey.startsWith('hwt:') ? Number(pr._bossKey.slice(4)) : null, chapter: pr._bossKey.slice(4) };
      const info = getChapterInfo(fake);
      const pool = info ? info.uids.filter((u) => getStatus(BY_UID[u]) !== 'correct') : [];
      if (pool.length) triggerBossInvasion(pr._bossKey, pr._bossTitle, shuffle(pool).slice(0, Math.min(5, pool.length)));
      else setView('explore');
      return;
    }
    if (reelState.idx < reelState.uids.length - 1) reelState.idx++;
    reelSlideDir = 'next';
    renderReel();
  }
  function renderReel() {
    updateHud();
    const rewardEl = $('reelReward');
    const cardEl = $('reelCard');
    const sideEl = $('reelSideControls');

    if (reelState.pendingReward) {
      const rw = reelState.pendingReward;
      if (rw._sfxPending) { sfxReward(rw.cat); rw._sfxPending = false; }
      cardEl.classList.add('hidden');
      sideEl.classList.add('hidden');
      rewardEl.classList.remove('hidden', 'cat-win', 'cat-comeback', 'cat-chill');
      rewardEl.classList.add('cat-' + rw.cat);
      stopReelTimer();
      rewardEl.innerHTML = `
        <img class="rr-img" src="${rw.src}" alt="${esc(rw.tag)}" />
        <div class="rr-scrim"></div>
        <div class="rr-content">
          <div class="rr-kicker-row">
            <span class="rr-badge">${esc(rw.tag)}</span>
            <span class="rr-bonus">${esc(rw.bonus)}</span>
          </div>
          <p class="rr-quote">${esc(rw.quote)}</p>
          <div class="rr-stats">
            <span>🔥 STREAK: ${ui.streak || 0}</span>
            <span>⚡ XP: ${ui.xp || 0} (LVL ${getLevel(ui.xp)})</span>
            <span>TODAY: ${ui.todayDone || 0}/${ui.dailyGoal || 20}</span>
          </div>
          <div class="rr-btn-row">
            <button type="button" class="rr-next-btn" id="btnRewardContinue">${esc(rw.cta)}</button>
            <button type="button" class="ig-btn ig-btn-ghost" id="btnRewardStay">Stay on Prev Q</button>
          </div>
        </div>`;
      $('btnRewardContinue').onclick = dismissRewardAndAdvance;
      $('btnRewardStay').onclick = () => { reelState.pendingReward = null; renderReel(); };
      return;
    }

    rewardEl.classList.add('hidden');
    cardEl.classList.remove('hidden');
    sideEl.classList.remove('hidden');

    const uid = reelState.uids[reelState.idx];
    const rec = BY_UID[uid];
    if (!rec) return;
    $('reelsTitle').textContent = reelState.title;
    $('reelsCounter').textContent = `${reelState.idx + 1} / ${reelState.uids.length}`;
    cardEl.innerHTML = buildPostHTML(rec, true);
    if (reelSlideDir) {
      sfxWhoosh();
      cardEl.classList.remove('slide-next', 'slide-prev');
      void cardEl.offsetWidth;
      cardEl.classList.add(reelSlideDir === 'prev' ? 'slide-prev' : 'slide-next');
      reelSlideDir = '';
    }
    startReelTimer();

    const p = getProg(rec);
    const st = getStatus(rec);
    const unlocked = isSolUnlocked(rec);
    $('btnReelLike').classList.toggle('active-red', st === 'correct' || !!p.bookmarked);
    $('btnReelSol').style.opacity = unlocked ? '1' : '0.5';
    $('btnReelSol').innerHTML = unlocked ? ICO_SOL : ICO_LOCK;
    if ($('fabSolLbl')) $('fabSolLbl').textContent = unlocked ? (solOpenMap[uid] ? 'Hide' : 'Sol') : `${Number(p.attempts || 0)}/2`;
    $('btnReelSave').classList.toggle('active-save', !!p.bookmarked);
    $('btnReelRevisit').classList.toggle('active-amber', !!p.revisit);
    $('btnReelPrev').disabled = reelState.idx === 0;
    $('btnReelNext').disabled = reelState.idx >= reelState.uids.length - 1;
    reelEnterTs = performance.now();
    if (!sessionShown.includes(uid)) {
      sessionShown.push(uid);
      if (sessionShown.length > 40) sessionShown.shift();
    }
    preloadNextReels();
  }

  // ---------- EXPLORE / CHAPTERS ----------
  function renderExplore() {
    let list = [];
    if (exploreTab === 'all' || exploreTab === 'hwt') list = list.concat(HWT_TESTS);
    if (exploreTab === 'all' || exploreTab === 'pyq') list = list.concat(PYQ_CHAP_LIST);
    const q = exploreQuery.trim().toLowerCase();
    if (q) list = list.filter((c) => c.title.toLowerCase().includes(q) || c.subject.toLowerCase().includes(q) || c.short.toLowerCase().includes(q));

    $('exploreGrid').innerHTML = list.map((c) => {
      let done = 0, ok = 0;
      for (const u of c.uids) {
        const s = getStatus(BY_UID[u]);
        if (s !== 'unseen') { done++; if (s === 'correct') ok++; }
      }
      const pct = c.count ? Math.round((done / c.count) * 100) : 0;
      const acc = done ? `${Math.round((ok / done) * 100)}% acc` : 'Fresh';
      return `
        <article class="chap-tile ${bossCleared[c.key] ? 'boss-cleared' : ''}" data-open-chap="${esc(c.key)}" data-open-title="${esc((c.kind === 'hwt' ? 'HWT ' + c.short : 'PYQ') + ' · ' + c.title)}">
          <div class="ct-top">
            <span class="ct-tag ${subjCls(c.subject)}">${esc(c.kind === 'hwt' ? 'HWT ' + c.short : 'PYQ')} · ${esc(c.subject)}</span>
            ${bossCleared[c.key] ? '<span class="crown-mark" title="Cleared">♛</span>' : `<span class="muted-sm">${c.count}</span>`}
          </div>
          <div class="ct-title">${esc(c.title)}</div>
          <div class="ct-meta"><span>${done}/${c.count}</span><span>${acc}</span></div>
          <div class="ct-bar"><div class="ct-bar-fill" style="width:${pct}%"></div></div>
        </article>`;
    }).join('') || `<div class="empty-state"><h3>No matching chapters</h3></div>`;
  }

  // ---------- MISTAKES (+ DATE FILTERING) ----------
  function getMistakeUids(subj = 'All', dateFilt = 'All') {
    return ALL_ITEMS.filter((r) => {
      if (getStatus(r) !== 'wrong') return false;
      if (subj !== 'All' && r.subject !== subj) return false;
      const md = getProg(r).mistakeDate || 'Earlier';
      if (dateFilt !== 'All' && md !== dateFilt) return false;
      return true;
    }).map((r) => r.uid);
  }
  function renderMistakes() {
    document.querySelectorAll('#mistakeSubjChips .ig-chip').forEach((b) => b.classList.toggle('active', b.dataset.ms === mistakeSubj));
    // Build distinct logged dates
    const dateCounts = {};
    for (const r of ALL_ITEMS) {
      if (getStatus(r) !== 'wrong') continue;
      if (mistakeSubj !== 'All' && r.subject !== mistakeSubj) continue;
      const md = getProg(r).mistakeDate || 'Earlier';
      dateCounts[md] = (dateCounts[md] || 0) + 1;
    }
    const dates = Object.keys(dateCounts).sort().reverse();
    if (mistakeDateFilter !== 'All' && !dateCounts[mistakeDateFilter]) mistakeDateFilter = 'All';
    const dWrap = $('mistakeDateChips');
    if (dWrap) {
      const today = todayISO();
      dWrap.innerHTML = dates.length
        ? `<button type="button" class="ig-chip ${mistakeDateFilter === 'All' ? 'active' : ''}" data-md="All">All Dates</button>` +
          dates.map((d) => `<button type="button" class="ig-chip ${mistakeDateFilter === d ? 'active' : ''}" data-md="${esc(d)}">${d === today ? 'Today' : esc(d)} (${dateCounts[d]})</button>`).join('')
        : '';
    }

    const uids = getMistakeUids(mistakeSubj, mistakeDateFilter);
    const grid = $('mistakesGrid');
    if (!uids.length) {
      grid.innerHTML = `<div class="empty-state"><h3>Zero mistakes in ${esc(mistakeSubj)}!</h3><p>Only questions you miss TWICE get logged here with today's date.</p></div>`;
      return;
    }
    grid.innerHTML = uids.map((u) => buildMiniCard(BY_UID[u])).join('');
  }

  // ---------- SAVED ----------
  function getSavedUids(tab) {
    return ALL_ITEMS.filter((r) => {
      const p = getProg(r);
      if (tab === 'bookmarked') return !!p.bookmarked;
      if (tab === 'revisit') return !!p.revisit;
      return !!(p.notes || '').trim();
    }).map((r) => r.uid);
  }
  function renderSaved() {
    document.querySelectorAll('#savedTabs .prof-tab').forEach((b) => b.classList.toggle('active', b.dataset.sv === savedTab));
    const uids = getSavedUids(savedTab);
    const grid = $('savedGrid');
    if (!uids.length) {
      grid.innerHTML = `<div class="empty-state"><h3>Nothing saved here yet</h3><p>Double-tap any question card (or click 🔖) to save it for fast revision.</p></div>`;
      return;
    }
    grid.innerHTML = uids.map((u) => buildMiniCard(BY_UID[u])).join('');
  }

  function buildMiniCard(rec) {
    const p = getProg(rec);
    const st = getStatus(rec);
    const dateChip = st === 'wrong' && p.mistakeDate ? `<span class="date-chip-sm">📅 ${esc(p.mistakeDate)}</span>` : '';
    return `
      <article class="mini-q-card" data-open-uid="${rec.uid}">
        <div class="mqc-top">
          <span>${esc(rec.badge)} · ${esc(rec.subject)}</span>
          <span class="status-pill ${st === 'correct' ? 'ok' : (st === 'wrong' ? 'bad' : '')}">${st === 'wrong' ? 'Mistake' : (st === 'correct' ? 'OK' : 'Saved')}</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span style="font-weight:700;font-size:13px">${esc(rec.chapter)}</span>
          ${dateChip}
        </div>
        <div class="mqc-preview">${esc(rec.preview)}</div>
        ${p.notes ? `<div class="mqc-note">💬 ${esc(p.notes)}</div>` : ''}
      </article>`;
  }

  // ---------- #7 DM INBOX (Spaced-Repetition Threads) ----------
  function buildInboxThreads() {
    const groups = {};
    for (const r of ALL_ITEMS) {
      const p = getProg(r);
      const st = getStatus(r);
      if (st !== 'wrong' && !p.revisit) continue;
      if (!groups[r.handle]) {
        groups[r.handle] = { handle: r.handle, subject: r.subject, chapter: r.chapter, wrong: 0, revisit: 0, uids: [] };
      }
      if (st === 'wrong') groups[r.handle].wrong++;
      if (p.revisit) groups[r.handle].revisit++;
      groups[r.handle].uids.push(r.uid);
    }
    return Object.values(groups).sort((a, b) => b.wrong - a.wrong || b.revisit - a.revisit);
  }
  function renderInbox() {
    const threads = buildInboxThreads();
    const pill = $('inboxSummaryPill');
    if (pill) pill.textContent = `${threads.length}`;
    const wrap = $('dmList');
    if (!wrap) return;
    if (!threads.length) {
      wrap.innerHTML = `<div class="empty-state"><h3>Inbox Zero</h3></div>`;
      return;
    }
    wrap.innerHTML = threads.map((th, i) => {
      const msg = th.wrong ? `${th.wrong} missed` : `${th.revisit} revisit`;
      return `
        <button type="button" class="dm-row" data-dm-idx="${i}">
          <div class="avatar-ring sm"><div class="avatar-core subj-${subjCls(th.subject)}">${th.subject[0]}</div></div>
          <div class="dm-meta">
            <span class="dm-handle">${esc(th.handle)}</span>
            <span class="dm-msg">${esc(msg)}</span>
          </div>
          <div class="dm-right">
            <span class="muted-sm">${th.uids.length}</span>
            <i class="dm-unread-dot"></i>
          </div>
        </button>`;
    }).join('');
    wrap.querySelectorAll('.dm-row').forEach((btn) => {
      btn.onclick = () => {
        const th = threads[Number(btn.dataset.dmIdx)];
        if (th) launchReels(`DM · ${th.handle}`, th.uids);
      };
    });
  }

  // ---------- #8 WRAPPED POSTER GENERATOR (Canvas PNG Download!) ----------
  function openWrapped() {
    const modal = $('wrappedModal');
    const cv = $('wrappedCanvas');
    if (!modal || !cv) return;
    modal.classList.remove('hidden');
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const st = computeStats();
    const acc = st.attempted ? Math.round((st.correct / st.attempted) * 100) : 0;
    const rank = ui.xp >= 1500 ? 'STAND MASTER' : (ui.xp >= 750 ? 'RANK S GRINDER' : (ui.xp >= 250 ? 'RISING CONTENDER' : 'DAY ONE WARRIOR'));
    const bgPick = pickReward('win') || REWARDS[0];

    const drawPoster = (img) => {
      ctx.fillStyle = '#070709';
      ctx.fillRect(0, 0, W, H);
      if (img) {
        const ratio = Math.max(W / img.width, H / img.height);
        const dw = img.width * ratio, dh = img.height * ratio;
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
        ctx.restore();
      }
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, 'rgba(7,7,9,0.55)');
      grad.addColorStop(0.5, 'rgba(7,7,9,0.72)');
      grad.addColorStop(1, 'rgba(7,7,9,0.96)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(32, 32, W - 64, H - 64);

      ctx.fillStyle = '#a1a1aa';
      ctx.font = '700 20px monospace';
      ctx.fillText('CHEMGRAM · WRAPPED', 64, 96);
      ctx.fillText(todayISO(), W - 210, 96);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 48px sans-serif';
      ctx.fillText(rank, 64, 206, W - 128);

      ctx.fillStyle = '#f59e0b';
      ctx.font = '700 22px monospace';
      ctx.fillText(`LV ${getLevel(ui.xp)}  ·  ${ui.xp || 0} XP  ·  ${ui.todayDone || 0}/${ui.dailyGoal || 75} TODAY`, 64, 254, W - 128);

      const stats = [
        ['ATTEMPTED', `${st.attempted}`],
        ['ACCURACY', `${acc}%`],
        ['BEST STREAK', `${ui.bestStreak || 0}`],
        ['BEST BLITZ', `${ui.bestBlitz || 0}`],
        ['BOSSES CROWNED', `${Object.keys(bossCleared).length}`],
        ['SAVED / MISTAKES', `${st.saved} / ${st.wrong}`]
      ];
      stats.forEach((pair, i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const x = 64 + col * 310;
        const y = 370 + row * 150;
        ctx.fillStyle = '#8b919e';
        ctx.font = '700 18px monospace';
        ctx.fillText(pair[0], x, y);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 62px sans-serif';
        ctx.fillText(pair[1], x, y + 66);
      });

      ctx.fillStyle = '#71717a';
      ctx.font = '600 18px monospace';
      ctx.fillText('JEE MAIN 2027 · TARGET ' + (ui.examDate || '2027-01-01'), 64, H - 72);
    };

    drawPoster(null);
    if (bgPick) {
      const im = new Image();
      im.onload = () => drawPoster(im);
      im.src = bgPick.src;
    }
  }

  // ---------- PROFILE (Instagram Analytics) ----------
  function renderProfile() {
    const st = computeStats();
    $('profAttempted').textContent = st.attempted;
    $('profAccuracy').textContent = st.attempted ? `${Math.round((st.correct / st.attempted) * 100)}%` : '—';
    $('profSaved').textContent = st.saved;
    $('profWrong').textContent = st.wrong;

    $('profHighlights').innerHTML = Object.entries(st.bySubj).map(([name, s]) => {
      const pct = s.tot ? Math.round((s.att / s.tot) * 100) : 0;
      return `<div class="hl-item"><div class="hl-ring"><div class="hl-core">${pct}%</div></div><span class="hl-lbl">${name}</span></div>`;
    }).concat([
      `<div class="hl-item"><div class="hl-ring"><div class="hl-core">${st.revisit}</div></div><span class="hl-lbl">Revisit</span></div>`,
      `<div class="hl-item"><div class="hl-ring"><div class="hl-core">${st.noted}</div></div><span class="hl-lbl">Notes</span></div>`
    ]).join('');

    document.querySelectorAll('#viewProfile .prof-tab').forEach((b) => b.classList.toggle('active', b.dataset.pt === profTab));
    const wrap = $('profTabContent');
    if (profTab === 'chapters') {
      wrap.innerHTML = `<div class="explore-grid">${PYQ_CHAP_LIST.map((c) => {
        const done = c.uids.filter((u) => getStatus(BY_UID[u]) !== 'unseen').length;
        const ok = c.uids.filter((u) => getStatus(BY_UID[u]) === 'correct').length;
        const pct = Math.round((done / c.count) * 100);
        return `<article class="chap-tile" data-open-chap="${esc(c.key)}" data-open-title="PYQ · ${esc(c.title)}">
          <div class="ct-title">${esc(c.title)}</div>
          <div class="ct-meta"><span>${done}/${c.count}</span><span>${done ? Math.round((ok / done) * 100) + '% acc' : '—'}</span></div>
          <div class="ct-bar"><div class="ct-bar-fill" style="width:${pct}%"></div></div>
        </article>`;
      }).join('')}</div>`;
    } else {
      const years = [2025, 2024, 2023, 2022, 2021];
      wrap.innerHTML = `<div class="explore-grid">${years.map((yr) => {
        const items = ALL_ITEMS.filter((r) => r.year === yr);
        const done = items.filter((r) => getStatus(r) !== 'unseen').length;
        const ok = items.filter((r) => getStatus(r) === 'correct').length;
        const pct = items.length ? Math.round((done / items.length) * 100) : 0;
        return `<article class="chap-tile" data-open-chap="year:${yr}" data-open-title="PYQ ${yr}">
          <div class="ct-title">JEE Main ${yr}</div>
          <div class="ct-meta"><span>${done}/${items.length} done</span><span>${done ? Math.round((ok / done) * 100) + '% acc' : '—'}</span></div>
          <div class="ct-bar"><div class="ct-bar-fill" style="width:${pct}%"></div></div>
        </article>`;
      }).join('')}</div>`;
    }
  }

  // ---------- INTERACTION HANDLER (Shared by Feed + Reels!) ----------
  function rerenderCard(uid) {
    if (activeView === 'reels') { renderReel(); updateBadges(); return; }
    const el = document.querySelector(`[data-post-uid="${uid}"]`);
    if (el) el.outerHTML = buildPostHTML(BY_UID[uid], false);
    updateBadges();
  }

  // ---------- SUBMIT ATTEMPT (MARKS-APP 2-ATTEMPT RULE) ----------
  function submitAttempt(rec, val, anchorEl = null) {
    const p = getProg(rec, true);
    if (p.checked && isBlindReview(rec)) {
      // Allow fresh blind re-attempt directly inside For You without leaking the previous answer
      p.checked = false;
      p.attempts = 0;
      p.wrongChoices = [];
      p.selected = '';
      delete solOpenMap[rec.uid];
    } else if (p.checked) {
      return;
    }
    if (!Array.isArray(p.wrongChoices)) p.wrongChoices = [];
    const raw = String(val ?? '').trim();
    if (!raw) { sfxLocked(); return; }
    if (rec.type === 'mcq' && p.wrongChoices.includes(raw.toUpperCase())) return;

    const ok = isCorrect(rec, raw);
    p.attempts = Number(p.attempts || 0) + 1;
    p.selected = raw;
    let fxCls = '';

    if (ok) {
      const enterTs = activeView === 'reels' ? reelEnterTs : (cardEnterTs[rec.uid] || 0);
      const elapsedSec = enterTs > 0 ? Math.max(0.5, (performance.now() - enterTs) / 1000) : 20;
      p.timeSec = Math.round(elapsedSec);
      p.checked = true;
      p.mistakeDate = null;
      revealedAttempted.add(rec.uid);
      ui.streak = (ui.streak || 0) + 1;
      if (ui.streak > (ui.bestStreak || 0)) ui.bestStreak = ui.streak;
      ui.missStreak = 0;
      ui.todayDone = (ui.todayDone || 0) + 1;
      ui.todayOk = (ui.todayOk || 0) + 1;
      if (activeView === 'reels') reelState.resolvedInRun++;
      if (blitz.active) {
        blitz.hits++;
        blitz.pace.push(performance.now() - blitz.startTs);
        blitz.leftMs = Math.min(60000, blitz.leftMs + 4000);
        updateBlitzBar();
      }
      if (boss.active) {
        boss.cleared++;
        updateBossBar();
      }
      const pts = p.attempts === 1 ? 40 : 20;
      if (ENGINE) {
        if (!ui.fsrsMap) ui.fsrsMap = {};
        const itemElo = ENGINE.estimateItemElo(rec, ui.fsrsMap[rec.uid]);
        // Silent confidence grading from solve speed: <12s fast = Easy(4), <=45s = Good(3), slow/clutch = Hard(2)
        const grade = p.attempts === 1 ? (elapsedSec < 12 ? 4 : (elapsedSec <= 45 ? 3 : 2)) : 2;
        ui.fsrsMap[rec.uid] = ENGINE.updateFsrs(ui.fsrsMap[rec.uid], grade);
        ui.totalReps = (ui.totalReps || 0) + 1;
        ui.userElo = ENGINE.updateUserElo(ui.userElo || 1300, itemElo, 1, ui.totalReps);
        forYouCache.ts = 0;
        updateAlgoTelemetry();
      }
      saveStore();
      sfxCorrect(ui.streak, p.attempts >= 2);
      burstSparks(anchorEl);
      awardXp(pts, blitz.active ? '+4s · +40' : (p.attempts === 1 ? '+40 XP' : '+20 XP'));
      fxCls = 'fx-ok';
      if (ui.todayDone === (ui.dailyGoal || 75)) {
        setTimeout(() => openWrapped(), 600);
      }
      if (boss.active) {
        if (boss.cleared >= boss.total) { setTimeout(() => finishBoss(true), 450); }
        else { setTimeout(() => { if (boss.active && reelState.idx < reelState.uids.length - 1) { reelState.idx++; reelSlideDir = 'next'; renderReel(); } }, 450); }
      } else if (blitz.active) {
        setTimeout(() => {
          if (blitz.active && activeView === 'reels' && reelState.idx < reelState.uids.length - 1) {
            reelState.idx++; reelSlideDir = 'next'; renderReel();
          }
        }, 420);
      } else {
        if (!checkSurpriseBoss(rec)) maybeQueueReward('correct');
      }
    } else {
      if (rec.type === 'mcq' && !p.wrongChoices.includes(raw.toUpperCase())) p.wrongChoices.push(raw.toUpperCase());
      if (p.attempts < 2) {
        p.checked = false;
        saveStore();
        sfxRetry();
        fxCls = 'fx-retry';
      } else {
        p.checked = true;
        p.mistakeDate = todayISO();
        revealedAttempted.add(rec.uid);
        ui.streak = 0;
        ui.missStreak = (ui.missStreak || 0) + 1;
        ui.todayDone = (ui.todayDone || 0) + 1;
        if (ENGINE) {
          if (!ui.fsrsMap) ui.fsrsMap = {};
          const itemElo = ENGINE.estimateItemElo(rec, ui.fsrsMap[rec.uid]);
          ui.fsrsMap[rec.uid] = ENGINE.updateFsrs(ui.fsrsMap[rec.uid], 1);
          ui.totalReps = (ui.totalReps || 0) + 1;
          ui.userElo = ENGINE.updateUserElo(ui.userElo || 1300, itemElo, 0, ui.totalReps);
          if (!Array.isArray(ui.recentWeakHandles)) ui.recentWeakHandles = [];
          ui.recentWeakHandles = [rec.handle, ...ui.recentWeakHandles.filter((h) => h !== rec.handle)].slice(0, 6);
          forYouCache.ts = 0;
          updateAlgoTelemetry();
        }
        if (activeView === 'reels') reelState.resolvedInRun++;
        saveStore(); saveUi();
        sfxWrongFinal();
        fxCls = 'fx-bad';
        queueMistakeTwin(rec);
        if (boss.active) {
          boss.hp--;
          updateBossBar();
          if (boss.hp <= 0) { setTimeout(() => finishBoss(false), 380); }
        } else {
          maybeQueueReward('wrong');
        }
      }
    }
    rerenderCard(rec.uid);
    if (fxCls && !reelState.pendingReward) flashCardFx(rec.uid, fxCls);
  }

  function handleContainerClick(e) {
    // Social break post like button
    const socLike = e.target.closest('button[data-social-like]');
    if (socLike) {
      const id = socLike.dataset.socialLike;
      const fp = FEED_POSTS.find((x) => x.id === id);
      if (fp) {
        postLikes[id] = !postLikes[id];
        if (postLikes[id]) { sfxBookmark(); burstSparks(socLike, ['#ff3040', '#ff6b9d', '#ffe600']); }
        syncExtraState();
        const card = socLike.closest('[data-social-id]');
        if (card) card.outerHTML = buildSocialPostHTML(fp);
      }
      return;
    }

    // Trick Carousel arrows & answer reveal
    const trArrow = e.target.closest('button[data-tr-dir][data-tr-id]');
    if (trArrow) {
      const id = trArrow.dataset.trId;
      const tr = TRICKS.find((x) => x.id === id);
      if (tr) {
        trickSlideIdx[id] = Math.max(0, Math.min(tr.slides.length - 1, (trickSlideIdx[id] || 0) + Number(trArrow.dataset.trDir)));
        sfxTick();
        const card = trArrow.closest('[data-trick-id]');
        if (card) card.outerHTML = buildTrickHTML(tr);
      }
      return;
    }
    const trRev = e.target.closest('button[data-tr-reveal]');
    if (trRev) {
      const id = trRev.dataset.trReveal;
      const tr = TRICKS.find((x) => x.id === id);
      if (tr) {
        trickRevealed[id] = true;
        sfxReveal();
        const card = trRev.closest('[data-trick-id]');
        if (card) card.outerHTML = buildTrickHTML(tr);
      }
      return;
    }

    // Rapid 1-Tap Poll vote
    const pollBtn = e.target.closest('button[data-poll-vote][data-pid]');
    if (pollBtn && !pollBtn.disabled) {
      const id = pollBtn.dataset.pid;
      const choice = pollBtn.dataset.pollVote;
      const pl = POLLS.find((x) => x.id === id);
      if (pl && !pollVotes[id]) {
        pollVotes[id] = choice;
        syncExtraState();
        if (choice === pl.ans) {
          sfxCorrect(Math.max(1, ui.streak || 1), false);
          burstSparks(pollBtn);
          awardXp(15, '+15 XP');
        } else {
          sfxRetry();
        }
        const card = pollBtn.closest('[data-poll-id]');
        if (card) card.outerHTML = buildPollHTML(pl);
      }
      return;
    }

    // Fact or Myth True/False vote
    const mythBtn = e.target.closest('button[data-myth-vote][data-mid]');
    if (mythBtn && !mythBtn.disabled) {
      const id = mythBtn.dataset.mid;
      const choice = mythBtn.dataset.mythVote === 'true';
      const my = MYTHS.find((x) => x.id === id);
      if (my && typeof mythVotes[id] !== 'boolean') {
        mythVotes[id] = choice;
        syncExtraState();
        if (choice === my.ans) {
          sfxCorrect(Math.max(1, ui.streak || 1), false);
          burstSparks(mythBtn);
          awardXp(15, '+15 XP');
        } else {
          sfxRetry();
        }
        const card = mythBtn.closest('[data-myth-id]');
        if (card) card.outerHTML = buildMythHTML(my);
      }
      return;
    }

    // Sealed Mystery Crate open!
    const crateEl = e.target.closest('[data-crate-id]');
    if (crateEl) {
      const cid = crateEl.dataset.crateId;
      if (!crateState[cid]) {
        const roll = Math.random();
        sfxCrate();
        burstSparks(crateEl, ['#ffe600', '#00d4ff', '#ff2e55', '#00e676']);
        if (roll < 0.5) {
          ui.overdriveLeft = (ui.overdriveLeft || 0) + 3;
          saveUi(); updateHud();
          crateState[cid] = { kicker: 'BUFF UNLOCKED', title: '2× XP Overdrive', sub: 'Active on your next 3 correct answers', val: '2× · 3 QS' };
        } else {
          awardXp(75, '+75 CRATE');
          crateState[cid] = { kicker: 'BONUS CACHE', title: 'Direct XP Drop', sub: 'Keep scrolling to find the next one', val: '+75 XP' };
        }
        syncExtraState();
        crateEl.outerHTML = buildCrateHTML(cid);
      }
      return;
    }

    // Zoom image
    const zImg = e.target.closest('img[data-zoom]');
    if (zImg && e.detail === 1 && zImg.closest('.sol-img-box')) {
      $('lightboxImg').src = zImg.dataset.zoom;
      $('lightboxModal').classList.remove('hidden');
      return;
    }

    // Retry finalized wrong question
    const retryBtn = e.target.closest('button[data-retry-uid]');
    if (retryBtn) {
      const uid = retryBtn.dataset.retryUid;
      const rec = BY_UID[uid]; if (!rec) return;
      const p = getProg(rec, true);
      p.checked = false; p.selected = null; p.attempts = 0; p.wrongChoices = [];
      solOpenMap[uid] = false;
      saveStore();
      rerenderCard(uid);
      toast('Fresh 2-attempt try ready!');
      return;
    }

    // Select MCQ option -> instant 2-attempt grading
    const optBtn = e.target.closest('button[data-opt][data-uid]');
    if (optBtn && !optBtn.disabled) {
      const rec = BY_UID[optBtn.dataset.uid]; if (!rec) return;
      submitAttempt(rec, optBtn.dataset.opt, optBtn);
      return;
    }

    // Explicit Check (Numerical)
    const chkBtn = e.target.closest('button[data-check-uid]');
    if (chkBtn && !chkBtn.disabled) {
      const uid = chkBtn.dataset.checkUid;
      const rec = BY_UID[uid]; if (!rec) return;
      let val = '';
      if (rec.type === 'num') {
        const inp = document.querySelector(`input[data-num-uid="${uid}"]`);
        val = inp ? inp.value.trim() : '';
      }
      submitAttempt(rec, val, chkBtn);
      return;
    }

    // Action buttons (Heart / Sol / Revisit / Save)
    const actBtn = e.target.closest('button[data-act][data-uid]');
    if (actBtn) {
      const uid = actBtn.dataset.uid;
      const act = actBtn.dataset.act;
      const rec = BY_UID[uid]; if (!rec) return;
      const p = getProg(rec, true);
      if (act === 'sol') {
        if (!isSolUnlocked(rec)) {
          sfxLocked();
          actBtn.classList.remove('shake-sm'); void actBtn.offsetWidth; actBtn.classList.add('shake-sm');
          return;
        }
        solOpenMap[uid] = !solOpenMap[uid];
      } else if (act === 'save') {
        p.bookmarked = !p.bookmarked;
        if (p.bookmarked) sfxBookmark();
        saveStore();
      } else if (act === 'revisit') {
        p.revisit = !p.revisit;
        if (p.revisit) sfxBookmark();
        saveStore();
      } else if (act === 'like') {
        if (!p.checked) { sfxLocked(); return; }
        p.bookmarked = !p.bookmarked;
        if (p.bookmarked) sfxBookmark();
        saveStore();
      }
      rerenderCard(uid);
      return;
    }

    // Save note
    const noteBtn = e.target.closest('button[data-save-note]');
    if (noteBtn) {
      const uid = noteBtn.dataset.saveNote;
      const rec = BY_UID[uid]; if (!rec) return;
      const inp = document.querySelector(`input[data-note-uid="${uid}"]`);
      const p = getProg(rec, true);
      p.notes = inp ? inp.value.trim() : '';
      saveStore();
      toast('Note saved!');
      updateBadges();
    }
  }

  function handleDoubleTap(e) {
    const socMedia = e.target.closest('[data-social-dbl]');
    if (socMedia) {
      const id = socMedia.dataset.socialDbl;
      const fp = FEED_POSTS.find((x) => x.id === id);
      if (fp) {
        postLikes[id] = true;
        sfxBookmark();
        syncExtraState();
        const pop = document.createElement('div');
        pop.className = 'heart-burst';
        pop.textContent = '♥';
        pop.style.color = '#ff3040';
        socMedia.appendChild(pop);
        sfxPop();
        burstSparks(socMedia, ['#ff3040', '#ff6b9d', '#ffd166', '#ffffff']);
        setTimeout(() => {
          const card = document.querySelector(`[data-social-id="${id}"]`);
          if (card) card.outerHTML = buildSocialPostHTML(fp);
        }, 480);
      }
      return;
    }
    const media = e.target.closest('[data-dbl-uid]');
    if (!media) return;
    const uid = media.dataset.dblUid;
    const rec = BY_UID[uid]; if (!rec) return;
    const p = getProg(rec, true);
    p.bookmarked = true;
    saveStore();
    const pop = document.createElement('div');
    pop.className = 'heart-burst';
    pop.textContent = '🔖';
    media.appendChild(pop);
    setTimeout(() => pop.remove(), 750);
    rerenderCard(uid);
    toast('Saved!');
  }

  // ---------- COMMAND PALETTE (Ctrl+K) ----------
  function openCmd() {
    $('cmdModal').classList.remove('hidden');
    $('cmdInput').value = '';
    renderCmd('');
    setTimeout(() => $('cmdInput').focus(), 20);
  }
  function renderCmd(q) {
    const s = q.trim().toLowerCase();
    const actions = [
      { label: 'Attempt Mistakes Queue', sub: 'Action', fn: () => setView('mistakes') },
      { label: 'Open Saved & Bookmarks', sub: 'Action', fn: () => setView('saved') },
      { label: 'Start 60s Speed Blitz', sub: 'Blitz', fn: startBlitz },
      { label: 'Open DM Inbox', sub: 'Inbox', fn: () => setView('inbox') },
      { label: 'Open Wrapped Poster', sub: 'Share', fn: openWrapped },
      { label: 'Start 20-Q Shuffle Reels', sub: 'Reels', fn: () => launchReels('20-Q Shuffle', shuffle(ALL_ITEMS.map((r) => r.uid)).slice(0, 20)) },
      { label: 'Toggle Dark / Light Theme', sub: 'UI', fn: toggleTheme },
      ...PYQ_CHAP_LIST.map((c) => ({ label: `PYQ · ${c.title}`, sub: `${c.subject} · ${c.count} Qs`, fn: () => openChapter(c.key, `PYQ · ${c.title}`) })),
      ...HWT_TESTS.map((t) => ({ label: `HWT ${t.short} · ${t.title}`, sub: `${t.subject} · 20 Qs`, fn: () => openChapter(t.key, `HWT ${t.short} · ${t.title}`) })),
      ...[2025, 2024, 2023, 2022, 2021].map((y) => ({ label: `PYQ Year ${y}`, sub: 'Year Filter', fn: () => openChapter(`year:${y}`, `PYQ ${y}`) }))
    ];
    const hits = (s ? actions.filter((a) => a.label.toLowerCase().includes(s) || a.sub.toLowerCase().includes(s)) : actions).slice(0, 24);
    const wrap = $('cmdResults');
    wrap.innerHTML = hits.map((h, i) => `<button type="button" class="cmd-item" data-ci="${i}"><strong>${esc(h.label)}</strong><span>${esc(h.sub)}</span></button>`).join('') || '<div class="muted-sm" style="padding:14px;">No matches</div>';
    wrap.querySelectorAll('.cmd-item').forEach((b) => {
      b.onclick = () => {
        $('cmdModal').classList.add('hidden');
        hits[Number(b.dataset.ci)].fn();
      };
    });
  }

  function openChapter(key, title) {
    feedFilter = { src: 'all', subj: null, status: null, chapKey: key, chapTitle: title };
    feedVisibleCount = feedPageSize;
    setView('feed');
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---------- EVENTS ----------
  function bindEvents() {
    $('brandLogo').onclick = () => { feedFilter = { src: 'all', subj: null, status: null, chapKey: null, chapTitle: '' }; setView('feed'); };
    document.querySelectorAll('#igNav .ig-nav-item[data-view]').forEach((b) => { b.onclick = () => setView(b.dataset.view); });
    $('btnThemeToggle').onclick = toggleTheme;
    $('btnMobileTheme').onclick = toggleTheme;
    if ($('btnSoundToggle')) $('btnSoundToggle').onclick = toggleSound;
    if ($('btnReelsSound')) $('btnReelsSound').onclick = toggleSound;
    $('btnCmdOpen').onclick = openCmd;
    $('btnMobileSearch').onclick = openCmd;
    $('btnMoreOpen').onclick = () => $('moreModal').classList.remove('hidden');
    $('btnMobileMore').onclick = () => $('moreModal').classList.remove('hidden');
    $('btnProfBackup').onclick = () => $('moreModal').classList.remove('hidden');
    if ($('btnOpenWrapped')) $('btnOpenWrapped').onclick = openWrapped;
    if ($('btnDownloadWrapped')) {
      $('btnDownloadWrapped').onclick = () => {
        const cv = $('wrappedCanvas');
        if (!cv) return;
        const a = document.createElement('a');
        a.href = cv.toDataURL('image/png');
        a.download = `chemgram-wrapped-${todayISO()}.png`;
        a.click();
      };
    }

    ['btnRailCardTone', 'btnReelsCardTone', 'btnMoreCardTone'].forEach((id) => { $(id).onclick = toggleCardTone; });
    $('btnRailReels').onclick = () => launchReels('Feed Reels', getFilteredFeedItems().map((r) => r.uid));
    $('btnRailExplore').onclick = () => setView('explore');

    document.querySelectorAll('.right-rail .rail-item[data-drill]').forEach((b) => {
      b.onclick = () => {
        const d = b.dataset.drill;
        if (d === 'mistakes') setView('mistakes');
        else if (d === 'saved') setView('saved');
        else if (d === 'revisit') launchReels('Revisit Queue', getSavedUids('revisit'));
        else if (d === 'random20') launchReels('20-Q Shuffle Reel', shuffle(ALL_ITEMS.map((r) => r.uid)).slice(0, 20));
      };
    });

    // Stories bar clicks
    $('storiesBar').onclick = (e) => {
      const btn = e.target.closest('button[data-sact]'); if (!btn) return;
      const act = btn.dataset.sact;
      if (act === 'mistakes') setView('mistakes');
      else if (act === 'saved') setView('saved');
      else if (act === 'chap') openChapter(btn.dataset.skey, btn.dataset.stitle);
    };

    // Quick filter chips
    $('quickFilterChips').onclick = (e) => {
      const b = e.target.closest('.ig-chip'); if (!b) return;
      if (b.id === 'chipForYou') { forYouOn = true; feedShuffled = false; feedFilter.chapKey = null; forYouCache.ts = 0; usedTricks.clear(); usedPolls.clear(); usedMyths.clear(); syncExtraState(); renderFeed(); return; }
      if (b.id === 'chipMixToggle') { feedMix = !feedMix; syncExtraState(); renderFeed(); return; }
      if (b.id === 'chipShuffleFeed') { feedShuffled = !feedShuffled; if (feedShuffled) forYouOn = false; feedOrderCache = []; renderFeed(); return; }
      if (b.dataset.src) { forYouOn = false; feedShuffled = false; feedFilter.src = b.dataset.src; feedFilter.chapKey = null; feedOrderCache = []; }
      else if (b.dataset.subj) { feedFilter.subj = feedFilter.subj === b.dataset.subj ? null : b.dataset.subj; feedFilter.chapKey = null; feedOrderCache = []; forYouCache.ts = 0; }
      else if (b.dataset.status) { feedFilter.status = feedFilter.status === b.dataset.status ? null : b.dataset.status; feedOrderCache = []; forYouCache.ts = 0; }
      feedVisibleCount = feedPageSize;
      renderFeed();
    };
    $('btnClearChap').onclick = () => { feedFilter.chapKey = null; feedVisibleCount = feedPageSize; renderFeed(); };
    $('btnOpenInReels').onclick = () => launchReels(feedFilter.chapTitle || 'Filtered Queue', getFilteredFeedItems().map((r) => r.uid));
    $('btnLoadMore').onclick = appendMoreFeed;

    // Feed + Reels delegation
    $('postsStream').addEventListener('click', handleContainerClick);
    $('postsStream').addEventListener('dblclick', handleDoubleTap);
    $('reelCard').addEventListener('click', handleContainerClick);
    $('reelCard').addEventListener('dblclick', handleDoubleTap);

    // Reels side buttons
    $('btnReelPrev').onclick = () => { reelState.pendingReward = null; if (reelState.idx > 0) { reelState.idx--; reelSlideDir = 'prev'; renderReel(); } };
    $('btnReelNext').onclick = () => {
      const curUid = reelState.uids[reelState.idx];
      const curRec = curUid ? BY_UID[curUid] : null;
      if (curRec && !getProg(curRec).checked && performance.now() - reelEnterTs < 2000) {
        skippedTopics[curRec.handle] = Date.now() + 8 * 60000;
        forYouCache.ts = 0;
      }
      reelState.pendingReward = null;
      if (reelState.idx < reelState.uids.length - 1) { reelState.idx++; reelSlideDir = 'next'; renderReel(); }
    };
    $('btnReelSol').onclick = () => {
      const u = reelState.uids[reelState.idx]; if (!u) return;
      const rec = BY_UID[u];
      if (!isSolUnlocked(rec)) {
        sfxLocked();
        const b = $('btnReelSol');
        b.classList.remove('shake-sm'); void b.offsetWidth; b.classList.add('shake-sm');
        return;
      }
      solOpenMap[u] = !solOpenMap[u]; renderReel();
    };
    $('btnReelsDrops').onclick = () => {
      ui.dropsEnabled = !ui.dropsEnabled; saveUi(); updateHud();
      toast(ui.dropsEnabled ? 'Wallpaper reward drops ON' : 'Wallpaper drops muted');
    };
    $('btnReelSave').onclick = () => {
      const u = reelState.uids[reelState.idx]; if (!u) return;
      const p = getProg(BY_UID[u], true); p.bookmarked = !p.bookmarked; saveStore(); renderReel(); toast(p.bookmarked ? 'Saved!' : 'Removed');
    };
    $('btnReelRevisit').onclick = () => {
      const u = reelState.uids[reelState.idx]; if (!u) return;
      const p = getProg(BY_UID[u], true); p.revisit = !p.revisit; saveStore(); renderReel(); toast(p.revisit ? 'Revisit marked!' : 'Removed');
    };
    $('btnReelLike').onclick = () => {
      const u = reelState.uids[reelState.idx]; if (!u) return;
      const rec = BY_UID[u], p = getProg(rec, true);
      if (!p.checked) { toast('Answer it to earn a Heart + XP! 🔒'); return; }
      p.bookmarked = !p.bookmarked; saveStore(); renderReel(); toast(p.bookmarked ? 'Bookmarked ♥' : 'Removed');
    };
    if ($('btnReelsBlitz')) $('btnReelsBlitz').onclick = () => { if (blitz.active) stopBlitz(); else startBlitz(); };
    $('btnReelsShuffle').onclick = () => { reelState.uids = shuffle(reelState.uids); reelState.idx = 0; renderReel(); toast('Shuffled!'); };
    $('btnReelsExit').onclick = () => setView('feed');

    // Explore
    $('exploreSearch').oninput = (e) => { exploreQuery = e.target.value; renderExplore(); };
    document.querySelectorAll('#exploreTabs .exp-tab').forEach((b) => {
      b.onclick = () => { exploreTab = b.dataset.exp; document.querySelectorAll('#exploreTabs .exp-tab').forEach((x) => x.classList.remove('active')); b.classList.add('active'); renderExplore(); };
    });
    $('exploreGrid').onclick = (e) => {
      const tile = e.target.closest('[data-open-chap]'); if (!tile) return;
      openChapter(tile.dataset.openChap, tile.dataset.openTitle);
    };

    // Mistakes
    $('mistakeSubjChips').onclick = (e) => {
      const b = e.target.closest('.ig-chip'); if (!b) return;
      mistakeSubj = b.dataset.ms; renderMistakes();
    };
    $('mistakeDateChips').onclick = (e) => {
      const b = e.target.closest('.ig-chip'); if (!b) return;
      mistakeDateFilter = b.dataset.md; renderMistakes();
    };
    $('btnMistakesReels').onclick = () => launchReels(`Mistakes · ${mistakeSubj}${mistakeDateFilter !== 'All' ? ' (' + mistakeDateFilter + ')' : ''}`, getMistakeUids(mistakeSubj, mistakeDateFilter));
    $('btnMistakesFeed').onclick = () => {
      feedFilter = { src: 'all', subj: mistakeSubj === 'All' ? null : mistakeSubj, status: 'wrong', chapKey: null, chapTitle: '' };
      setView('feed');
    };
    $('mistakesGrid').onclick = (e) => {
      const card = e.target.closest('[data-open-uid]'); if (!card) return;
      const uids = getMistakeUids(mistakeSubj, mistakeDateFilter);
      launchReels(`Mistakes · ${mistakeSubj}`, uids);
      reelState.idx = Math.max(0, uids.indexOf(card.dataset.openUid));
      renderReel();
    };

    // Saved
    document.querySelectorAll('#savedTabs .prof-tab').forEach((b) => {
      b.onclick = () => { savedTab = b.dataset.sv; renderSaved(); };
    });
    $('btnSavedReels').onclick = () => launchReels(`Saved · ${savedTab}`, getSavedUids(savedTab));
    $('savedGrid').onclick = (e) => {
      const card = e.target.closest('[data-open-uid]'); if (!card) return;
      const uids = getSavedUids(savedTab);
      launchReels(`Saved · ${savedTab}`, uids);
      reelState.idx = Math.max(0, uids.indexOf(card.dataset.openUid));
      renderReel();
    };

    // Profile
    document.querySelectorAll('#viewProfile .prof-tab').forEach((b) => {
      b.onclick = () => { profTab = b.dataset.pt; renderProfile(); };
    });
    $('profTabContent').onclick = (e) => {
      const tile = e.target.closest('[data-open-chap]'); if (!tile) return;
      openChapter(tile.dataset.openChap, tile.dataset.openTitle);
    };

    // Modals
    document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => $(b.dataset.close).classList.add('hidden'); });
    document.querySelectorAll('.ig-modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => { if (e.target === bd) bd.classList.add('hidden'); });
    });
    $('cmdInput').oninput = (e) => renderCmd(e.target.value);

    // Settings & Backup
    $('inpExamDate').onchange = (e) => { if (e.target.value) { ui.examDate = e.target.value; saveUi(); updateBadges(); toast('Target date saved'); } };
    $('btnExportBackup').onclick = () => {
      const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `chemgram-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      toast('Exported Chemistry backup');
    };
    $('inpImportBackup').onchange = (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(String(r.result));
          if (parsed && (parsed.progress || parsed.pyqProgress)) {
            store = Object.assign(store, parsed);
            saveStore(); setView(activeView); toast('Backup restored!');
          } else toast('Invalid backup JSON');
        } catch { toast('Could not parse file'); }
      };
      r.readAsText(f);
    };
    if ($('btnRecomputeForYou')) {
      $('btnRecomputeForYou').onclick = () => {
        forYouOn = true; feedShuffled = false; forYouCache.ts = 0;
        usedTricks.clear(); usedPolls.clear(); usedMyths.clear();
        $('moreModal').classList.add('hidden');
        setView('feed');
        toast('Re-ranked');
      };
    }
    $('btnResetChem').onclick = () => {
      if (!confirm('Reset ALL Chemistry HWT + PYQ progress? (Your Maths apps stay untouched.)')) return;
      store.progress = {}; store.pyqProgress = {}; store.testsMeta = {};
      ui.xp = 0; ui.streak = 0; ui.missStreak = 0; ui.todayDone = 0; ui.todayOk = 0; ui.overdriveLeft = 0;
      ui.bestStreak = 0; ui.bestBlitz = 0; ui.bestBlitzPace = []; ui.bossCleared = {};
      ui.userElo = 1300; ui.fsrsMap = {}; ui.totalReps = 0; ui.recentWeakHandles = [];
      ui.pollVotes = {}; ui.mythVotes = {}; ui.crateState = {}; ui.postLikes = {};
      forYouCache.ts = 0;
      saveStore(); saveUi(); updateHud(); updateAlgoTelemetry(); $('moreModal').classList.add('hidden'); setView('feed'); toast('Progress cleared');
    };

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmd(); return; }
      if (e.key === 'Escape') {
        document.querySelectorAll('.ig-modal-backdrop').forEach((m) => m.classList.add('hidden'));
        return;
      }
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        if (e.key === 'Enter' && e.target.dataset.noteUid) {
          const btn = document.querySelector(`button[data-save-note="${e.target.dataset.noteUid}"]`);
          if (btn) btn.click();
        }
        if (e.key === 'Enter' && e.target.dataset.numUid) {
          const btn = document.querySelector(`button[data-check-uid="${e.target.dataset.numUid}"]`);
          if (btn) btn.click();
        }
        return;
      }
      if (activeView !== 'reels') return;
      if (reelState.pendingReward) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key.toLowerCase() === 'j') {
          e.preventDefault(); dismissRewardAndAdvance();
        }
        return;
      }
      const uid = reelState.uids[reelState.idx]; if (!uid) return;
      const rec = BY_UID[uid];
      const k = e.key.toLowerCase();
      if (e.key === 'ArrowDown' || k === 'j') { e.preventDefault(); $('btnReelNext').click(); }
      else if (e.key === 'ArrowUp' || k === 'k') { e.preventDefault(); $('btnReelPrev').click(); }
      else if (k === 's') $('btnReelSol').click();
      else if (k === 'b') $('btnReelSave').click();
      else if (k === 'r') $('btnReelRevisit').click();
      else if (k === 'l') $('btnReelLike').click();
      else if (rec.type === 'mcq' && ['a', 'b', 'c', 'd'].includes(k)) {
        submitAttempt(rec, k.toUpperCase());
      }
    });
  }

  // ---------- FEED DWELL-TIME TRACKING & SILENT CONFIDENCE TIMER ----------
  let feedDwellObs = null;
  function observeFeedPosts() {
    if (!('IntersectionObserver' in window)) return;
    if (!feedDwellObs) {
      feedDwellObs = new IntersectionObserver((entries) => {
        if (activeView !== 'feed') return;
        const now = performance.now();
        for (const en of entries) {
          const uid = en.target.getAttribute('data-post-uid');
          if (!uid) continue;
          if (en.isIntersecting) {
            if (!cardEnterTs[uid]) cardEnterTs[uid] = now;
          } else if (cardEnterTs[uid]) {
            const dwellSec = (now - cardEnterTs[uid]) / 1000;
            const rec = BY_UID[uid];
            if (rec && dwellSec < 2.0 && dwellSec > 0.15 && getStatus(rec) === 'unseen') {
              // Fast scroll-past => 3-min handle cooldown in For You ranker
              skippedTopics[rec.handle] = Date.now() + 3 * 60 * 1000;
            }
            delete cardEnterTs[uid];
          }
        }
      }, { threshold: 0.45 });
    }
    document.querySelectorAll('#postsStream .post-card[data-post-uid]').forEach((el) => feedDwellObs.observe(el));
  }

  // ---------- REELS VISIBLE PER-QUESTION TIMER ----------
  let reelTimerId = null;
  let reelTimerStart = 0;
  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  function updateReelTimerChip() {
    const el = $('reelTimerChip');
    if (!el || activeView !== 'reels') return;
    const sec = (performance.now() - reelTimerStart) / 1000;
    el.textContent = formatClock(sec);
    el.classList.toggle('warn', sec >= 45 && sec < 90);
    el.classList.toggle('hot', sec >= 90);
  }
  function startReelTimer() {
    stopReelTimer();
    reelTimerStart = performance.now();
    updateReelTimerChip();
    reelTimerId = setInterval(updateReelTimerChip, 500);
  }
  function stopReelTimer() {
    if (reelTimerId) { clearInterval(reelTimerId); reelTimerId = null; }
  }

  // ---------- AMBIENT FX CANVAS (Snow -> Gold Sparks -> Crimson Embers -> Aura) ----------
  let ambientRaf = null;
  function updateAmbientBtn() {
    const b = $('btnToggleAmbientFx');
    if (b) b.textContent = ui.ambientFx !== false ? 'ON' : 'OFF';
    const cv = $('fxCanvas');
    if (cv) cv.style.display = ui.ambientFx !== false ? 'block' : 'none';
  }
  function initAmbientFx() {
    const cv = $('fxCanvas');
    if (!cv || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let W = 0, H = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.floor(W * dpr); cv.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });
    const count = 34;
    const parts = Array.from({ length: count }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.9 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 0.45,
      vy: 0.35 + Math.random() * 0.85,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.5
    }));
    const tick = () => {
      if (ui.ambientFx === false) { ctx.clearRect(0, 0, W, H); ambientRaf = requestAnimationFrame(tick); return; }
      ctx.clearRect(0, 0, W, H);
      const streak = ui.streak || 0;
      const mode = streak >= 8 ? 'aura' : (streak >= 5 ? 'ember' : (streak >= 3 ? 'gold' : 'snow'));
      const isLight = document.documentElement.getAttribute('data-cg-theme') === 'light';
      for (const p of parts) {
        p.phase += 0.025;
        if (mode === 'snow') {
          p.x += p.vx + Math.sin(p.phase) * 0.25;
          p.y += p.vy * 0.72;
          if (p.y > H + 8) { p.y = -8; p.x = Math.random() * W; }
          ctx.fillStyle = isLight ? `rgba(120,130,150,${p.alpha * 0.55})` : `rgba(255,255,255,${p.alpha * 0.55})`;
        } else {
          // Rising sparks / embers / aura!
          const speed = mode === 'aura' ? 1.55 : (mode === 'ember' ? 1.25 : 0.9);
          p.x += Math.sin(p.phase * 1.4) * 0.55;
          p.y -= p.vy * speed;
          if (p.y < -8) { p.y = H + 8; p.x = Math.random() * W; }
          if (mode === 'gold') ctx.fillStyle = `rgba(245,180,45,${p.alpha * 0.75})`;
          else if (mode === 'ember') ctx.fillStyle = `rgba(255,64,72,${p.alpha * 0.8})`;
          else ctx.fillStyle = `rgba(196,75,255,${p.alpha * 0.85})`;
        }
        if (p.x < -10) p.x = W + 10;
        if (p.x > W + 10) p.x = -10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ambientRaf = requestAnimationFrame(tick);
    };
    ambientRaf = requestAnimationFrame(tick);
    updateAmbientBtn();
    const btn = $('btnToggleAmbientFx');
    if (btn) {
      btn.onclick = () => {
        ui.ambientFx = ui.ambientFx === false;
        saveUi();
        updateAmbientBtn();
        sfxSnowChime();
      };
    }
  }

  // ---------- INIT ----------
  applyTheme();
  updateSoundUI();
  bindEvents();
  initAmbientFx();
  renderFeed();

  // Seamless Instagram-style Infinite Scroll via IntersectionObserver
  const sentinel = $('scrollSentinel');
  if (sentinel && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (activeView !== 'feed' || !entries[0]?.isIntersecting) return;
      appendMoreFeed();
    }, { rootMargin: '500px' });
    io.observe(sentinel);
  }

  // Horizontal touch swipe-to-save (right) / swipe-to-skip (left) inside Feed
  const pStream = $('postsStream');
  if (pStream) {
    let sx = 0, sy = 0, activeCard = null, locked = null;
    pStream.addEventListener('touchstart', (e) => {
      const card = e.target.closest('.post-card[data-post-uid]');
      if (!card || !e.touches[0]) return;
      activeCard = card;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      locked = null;
    }, { passive: true });
    pStream.addEventListener('touchmove', (e) => {
      if (!activeCard || !e.touches[0]) return;
      const dx = e.touches[0].clientX - sx;
      const dy = e.touches[0].clientY - sy;
      if (locked === null) {
        if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.4) locked = 'x';
        else if (Math.abs(dy) > 16) locked = 'y';
      }
      if (locked === 'x') {
        const clamped = Math.max(-120, Math.min(120, dx));
        activeCard.style.transition = 'none';
        activeCard.style.transform = `translateX(${clamped}px)`;
        activeCard.style.opacity = String(Math.max(0.45, 1 - Math.abs(clamped) / 220));
      }
    }, { passive: true });
    pStream.addEventListener('touchend', (e) => {
      if (!activeCard) return;
      const dx = ((e.changedTouches[0]?.clientX ?? sx) - sx);
      const card = activeCard;
      const uid = card.getAttribute('data-post-uid');
      activeCard = null;
      if (locked !== 'x') { locked = null; return; }
      locked = null;
      card.style.transition = 'transform 0.24s cubic-bezier(0.22,1,0.36,1), opacity 0.24s ease';
      if (dx > 75 && uid && BY_UID[uid]) {
        // Swipe right => bookmark
        const rec = BY_UID[uid];
        const p = getProg(rec, true);
        p.bookmarked = !p.bookmarked;
        saveStore();
        sfxBookmark();
        rerenderCard(uid);
        toast(p.bookmarked ? 'Saved' : 'Removed');
      } else if (dx < -75 && uid && BY_UID[uid]) {
        // Swipe left => skip with 3-min cooldown
        const rec = BY_UID[uid];
        skippedTopics[rec.handle] = Date.now() + 3 * 60 * 1000;
        card.style.transform = 'translateX(-110%)';
        card.style.opacity = '0';
        setTimeout(() => card.remove(), 240);
      } else {
        card.style.transform = '';
        card.style.opacity = '';
      }
    }, { passive: true });
  }

  // Vertical swipe navigation inside Reels (touch / trackpad friendly)
  let touchStartY = null;
  const rStage = $('reelStage');
  if (rStage) {
    rStage.addEventListener('touchstart', (e) => { touchStartY = e.touches[0]?.clientY ?? null; }, { passive: true });
    rStage.addEventListener('touchend', (e) => {
      if (touchStartY === null) return;
      const dy = (e.changedTouches[0]?.clientY ?? touchStartY) - touchStartY;
      touchStartY = null;
      if (Math.abs(dy) > 60) {
        if (dy < 0) $('btnReelNext').click();
        else $('btnReelPrev').click();
      }
    }, { passive: true });
  }
})();
