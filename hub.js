/* =========================================================
   JEE COMMAND HUB — Live Telemetry, Parallax Hero,
   Cursor Spotlight, 3D Micro-Tilt & Ambient Starlight
   ========================================================= */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const readJSON = (k) => {
    try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : null; }
    catch { return null; }
  };
  const pct = (d, t) => (t ? Math.min(100, Math.round((d / t) * 100)) : 0);

  // ---------- 1. LIVE TELEMETRY ACROSS ALL 5 EXACT VERIFIED KEYS ----------
  let mathsDone = 0, mathsWrong = 0;
  const mRaw = readJSON('neha_pyq_studio_v2_state');
  if (mRaw && mRaw.attempts && typeof mRaw.attempts === 'object') {
    for (const a of Object.values(mRaw.attempts)) {
      if (a && (Number(a.attempts || 0) > 0 || a.status || a.lastResult)) mathsDone++;
      if (a && (a.lastResult === 'wrong' || a.status === 'wrong')) mathsWrong++;
    }
  }

  let hwtDone = 0, hwtWrong = 0;
  const hRaw = readJSON('vedantu_hwt_v1_state');
  if (hRaw) {
    const hAtt = hRaw.attempts || hRaw.progress || {};
    for (const a of Object.values(hAtt)) {
      if (a && (a.checked || a.status || a.selected || Number(a.attempts || 0) > 0)) hwtDone++;
      if (a && (a.status === 'wrong' || a.lastResult === 'wrong' || a.isCorrect === false)) hwtWrong++;
    }
  }

  let chemDone = 0, chemWrong = 0, chemToday = 0, chemGoal = 75, chemStreak = 0, chemLvl = 1, examDate = '2027-01-01';
  const cStore = readJSON('jee_chem_hwt_cbt_state_v1');
  if (cStore) {
    for (const bucket of [cStore.progress || {}, cStore.pyqProgress || {}]) {
      for (const p of Object.values(bucket)) {
        if (p && p.checked && p.selected) {
          chemDone++;
          if (p.mistakeDate) chemWrong++;
        }
      }
    }
  }
  const cUi = readJSON('chemgram_ui_v1');
  if (cUi) {
    chemToday = cUi.todayDone || 0;
    chemGoal = cUi.dailyGoal || 75;
    chemStreak = cUi.streak || 0;
    chemLvl = Math.floor((cUi.xp || 0) / 250) + 1;
    if (cUi.examDate) examDate = cUi.examDate;
  }

  let qrpDone = 0, qrpWrong = 0;
  const qStore = readJSON('qrp_studio_v2');
  if (qStore) {
    const qAtt = qStore.attempts || {};
    for (const a of Object.values(qAtt)) {
      if (a && (a.checked || a.status === 'correct' || a.status === 'wrong')) qrpDone++;
    }
    const qMiss = qStore.mistakes || {};
    for (const m of Object.values(qMiss)) {
      if (m && !m.cleared) qrpWrong++;
    }
  }

  let advDone = 0, advWrong = 0;
  const aStore = readJSON('adv_studio_v2');
  if (aStore) {
    const aAtt = aStore.attempts || {};
    for (const a of Object.values(aAtt)) {
      if (a && (a.checked || a.status === 'correct' || a.status === 'wrong' || a.status === 'partial')) advDone++;
      if (a && a.status === 'wrong') advWrong++;
    }
  }

  // Countdown
  const target = new Date(examDate + 'T00:00:00');
  const now = new Date();
  const diffDays = Math.max(0, Math.ceil((target - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000));
  if ($('cdDays')) $('cdDays').textContent = String(diffDays);
  if ($('navDays')) $('navDays').textContent = String(diffDays);
  if ($('cdDate')) $('cdDate').textContent = examDate;

  // Smooth Apple-style number count-up
  function countUp(el, end, suffix = '') {
    if (!el) return;
    const t0 = performance.now();
    const dur = 650;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      const ease = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(end * ease).toLocaleString() + suffix;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const totalSolved = mathsDone + hwtDone + chemDone + qrpDone + advDone;
  const totalMistakes = mathsWrong + hwtWrong + chemWrong + qrpWrong + advWrong;
  countUp($('statSolved'), totalSolved);
  if ($('statSolvedPct')) $('statSolvedPct').textContent = `${pct(totalSolved, 5590)}% of 5,590`;
  countUp($('statMistakes'), totalMistakes);
  if ($('statToday')) $('statToday').textContent = `${chemToday} / ${chemGoal}`;
  if ($('statStreak')) $('statStreak').textContent = `${chemStreak} streak · LV ${chemLvl}`;

  const setBar = (txtId, barId, done, total) => {
    if ($(txtId)) $(txtId).textContent = `${done.toLocaleString()} / ${total.toLocaleString()} done`;
    if ($(barId)) $(barId).style.width = `${pct(done, total)}%`;
  };
  setBar('mMathsDone', 'bMaths', mathsDone, 643);
  setBar('mHwtDone', 'bHwt', hwtDone, 500);
  setBar('mChemDone', 'bChem', chemDone, 1732);
  setBar('mQrpDone', 'bQrp', qrpDone, 2340);
  setBar('mAdvDone', 'bAdv', advDone, 375);

  // ---------- 2. ROTATING HERO SCENES & MOTIVATIONAL QUOTES ----------
  const QUOTES = [
    '“Lesson 5: trust the concept and watch the marks spin.”',
    '“Stop time. Solve it cleanly. Move on.”',
    '“Nobody is coming to solve it for you — you look good when you fight back.”',
    '“Quiet consistency beats loud panic every single day.”',
    '“Every mistake caught tonight is free marks on January 1.”'
  ];
  const slides = Array.from(document.querySelectorAll('.hero-slide'));
  const dots = Array.from(document.querySelectorAll('.h-dot'));
  let curSlide = 0;
  let curQuote = 0;

  function showSlide(i) {
    curSlide = (i + slides.length) % slides.length;
    slides.forEach((s, idx) => s.classList.toggle('active', idx === curSlide));
    dots.forEach((d, idx) => d.classList.toggle('active', idx === curSlide));
  }
  dots.forEach((d) => {
    d.addEventListener('click', () => showSlide(Number(d.dataset.slide)));
  });
  setInterval(() => showSlide(curSlide + 1), 7800);

  const qEl = $('heroQuote');
  if (qEl) {
    setInterval(() => {
      qEl.style.opacity = '0';
      setTimeout(() => {
        curQuote = (curQuote + 1) % QUOTES.length;
        qEl.textContent = QUOTES[curQuote];
        qEl.style.opacity = '1';
      }, 380);
    }, 6400);
  }

  // ---------- 3. CURSOR SPOTLIGHT + SUBTLE 3D TILT ----------
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced) {
    document.querySelectorAll('.bento-card').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        card.style.setProperty('--mx', `${x}px`);
        card.style.setProperty('--my', `${y}px`);
        const rx = ((y / r.height) - 0.5) * -3.5;
        const ry = ((x / r.width) - 0.5) * 3.5;
        card.style.transform = `translateY(-4px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });
    });
  }

  // ---------- 4. SCROLL REVEAL ----------
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      }
    }, { threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  // ---------- 5. AMBIENT STARLIGHT CANVAS ----------
  const cv = $('hubCanvas');
  if (cv && !reduced) {
    const ctx = cv.getContext('2d');
    if (ctx) {
      let W = 0, H = 0;
      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        W = window.innerWidth; H = window.innerHeight;
        cv.width = Math.floor(W * dpr); cv.height = Math.floor(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize();
      window.addEventListener('resize', resize, { passive: true });
      const dust = Array.from({ length: 36 }, () => ({
        x: Math.random() * W, y: Math.random() * H,
        r: 0.7 + Math.random() * 1.4,
        vy: 0.14 + Math.random() * 0.28,
        a: 0.15 + Math.random() * 0.45
      }));
      const frame = () => {
        ctx.clearRect(0, 0, W, H);
        for (const p of dust) {
          p.y -= p.vy;
          if (p.y < -6) { p.y = H + 6; p.x = Math.random() * W; }
          ctx.fillStyle = `rgba(255,255,255,${p.a})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }
  }

  // ---------- 6. STUDIO LAUNCH + SWITCHER HOOK ----------
  const btnSw = $('btnOpenSwitcher');
  if (btnSw) {
    btnSw.addEventListener('click', () => {
      const bd = document.getElementById('snBackdrop');
      if (bd) bd.classList.remove('hidden');
    });
  }
  const map = { '1': 'maths.html', '2': 'hwt/index.html', '3': 'chem/index.html', '4': 'qrp/index.html', '5': 'adv/index.html' };
  const launch = (href) => {
    if (typeof window.KC_SKIP === 'function') window.KC_SKIP(href);
    else location.href = href;
  };
  document.querySelectorAll('.bento-card, #btnPrimaryCta, [data-kc-link]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      if (!href || href.startsWith('#')) return;
      e.preventDefault();
      launch(href);
    });
  });
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (map[e.key]) { e.preventDefault(); launch(map[e.key]); }
  });
})();
