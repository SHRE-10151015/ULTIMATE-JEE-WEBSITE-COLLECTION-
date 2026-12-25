/* =========================================================
   QRP PINTEREST PIN FEED — Individual Question Masonry Board
   Every single one of the 2,340 QRP questions is its own Pin!
   Click any pin -> Solve in Close-Up Modal -> "More like this"
   Synced 100% with localStorage key: "qrp_studio_v2"
   ========================================================= */
(() => {
  'use strict';

  const QDATA = window.QRP_QUESTIONS;
  if (!QDATA || !Array.isArray(QDATA.questions) || !QDATA.questions.length) return;
  const QUESTIONS = QDATA.questions;
  const QBY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));
  const COVERS = Array.isArray(window.QRP_COVERS) ? window.QRP_COVERS : [];
  const STORE_KEY = 'qrp_studio_v2';
  const PAGE = 28;

  const QUOTES = [
    'One pin at a time. Momentum compounds.',
    'Harder questions today = calmer hall on Jan 1.',
    'Trust the concept. Spot the trap. Next pin.',
    'Every miss caught now is +5 marks in the real exam.',
    'Quiet reps beat loud motivation.'
  ];

  let activeFilter = 'For You';
  let searchQ = '';
  let pool = [];
  let shownCount = 0;
  let modeActive = true; // default Home = Pinterest individual Pin Feed!
  let openPinId = null;
  let selectedOpt = null;
  let showKeyImg = false;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function loadStore() {
    try {
      const r = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      return Object.assign({ attempts: {}, saved: {}, revisit: {}, mistakes: {}, notes: {}, xp: 0, streak: 0, bestStreak: 0 }, r);
    } catch {
      return { attempts: {}, saved: {}, revisit: {}, mistakes: {}, notes: {}, xp: 0, streak: 0, bestStreak: 0 };
    }
  }
  function saveStore(st) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch {}
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function playTone(freq, dur, type = 'triangle', vol = 0.07) {
    try {
      const st = loadStore();
      if (st.muted) return;
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0.001, ctx.currentTime);
      g.gain.linearRampToValueAtTime(vol, ctx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + dur + 0.02);
    } catch {}
  }

  function buildPool() {
    const st = loadStore();
    const term = searchQ.trim().toLowerCase();
    let list = QUESTIONS.filter((q) => {
      if (activeFilter === 'Physics' && q.subject !== 'Physics') return false;
      if (activeFilter === 'Chemistry' && q.subject !== 'Chemistry') return false;
      if (activeFilter === 'Maths' && q.subject !== 'Maths') return false;
      if (activeFilter === 'Numerical' && q.type !== 'num') return false;
      if (activeFilter === 'Ranker' && q.difficulty !== 'ranker') return false;
      if (activeFilter === 'Saved' && !st.saved[q.id]) return false;
      if (activeFilter === 'Mistakes') {
        const m = st.mistakes[q.id];
        if (!m || m.cleared) return false;
      }
      if (term) {
        const hay = `${q.subject} ${q.chapter} ${q.code} ${q.preview || ''}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });

    if (activeFilter === 'For You') {
      // Unseen first (interleaved PCM!), mistakes allowed blind, solved pushed back!
      const unseen = shuffle(list.filter((q) => !st.attempts[q.id]));
      const missed = shuffle(list.filter((q) => st.mistakes[q.id] && !st.mistakes[q.id].cleared));
      const solved = shuffle(list.filter((q) => st.attempts[q.id] && st.attempts[q.id].status === 'correct'));
      list = [...missed.slice(0, 12), ...unseen, ...missed.slice(12), ...solved];
    }
    pool = list;
  }

  function pinStatus(q, st) {
    const a = st.attempts[q.id];
    if (!a) return '';
    if (a.status === 'correct') return 'ok';
    if (a.status === 'wrong') return 'bad';
    if (a.tries === 1) return 'try';
    return '';
  }

  function renderPinHTML(q, st, idx, allowClip = true) {
    const src = (q.qImgs && q.qImgs[0]) || q.fullQPage || '';
    const isSaved = !!st.saved[q.id];
    const pSt = pinStatus(q, st);
    const badge = pSt === 'ok' ? '<span class="pf-status-tag ok">✓</span>'
      : (pSt === 'bad' ? '<span class="pf-status-tag bad">✕</span>'
      : (pSt === 'try' ? '<span class="pf-status-tag try">1/2</span>' : ''));
    const typeLbl = q.type === 'num' ? 'NUM' : (q.type === 'multi' ? 'MULTI' : 'MCQ');
    const loadAttr = idx < 18 ? 'eager' : 'lazy';
    return `
      <article class="pf-pin" data-pin-id="${esc(q.id)}">
        <div class="pf-card">
          ${badge}
          <div class="pf-q-wrap ${allowClip && idx % 3 === 0 ? 'clipped' : ''}">
            <img class="pf-q-img" src="${esc(src)}" alt="${esc(q.chapter)} Q${q.qNum}" loading="${loadAttr}" decoding="async" onerror="this.closest('.pf-pin')?.remove()" />
          </div>
          <div class="pf-hover">
            <div class="pf-hover-top">
              <button type="button" class="pf-save-btn ${isSaved ? 'saved' : ''}" data-pin-save="${esc(q.id)}">${isSaved ? 'Saved' : 'Save'}</button>
            </div>
            <div class="pf-hover-bot">
              <span class="pf-open-chip">Solve</span>
              <span class="pf-type-chip">${typeLbl}</span>
            </div>
          </div>
        </div>
        <div class="pf-cap">
          <div class="pf-cap-left">
            <span class="pf-dot ${esc(q.subject)}"></span>
            <span class="pf-cap-txt">${esc(q.chapter)}</span>
          </div>
          <span class="pf-cap-q">Q${q.qNum}</span>
        </div>
      </article>`;
  }

  function renderArtPinHTML(idx) {
    if (!COVERS.length) return '';
    const src = COVERS[idx % COVERS.length];
    const quote = QUOTES[idx % QUOTES.length];
    return `
      <article class="pf-pin pf-art-pin">
        <div class="pf-art-card">
          <img src="${esc(src)}" alt="" loading="lazy" />
          <div class="pf-art-scrim">
            <div class="pf-art-quote">“${esc(quote)}”</div>
          </div>
        </div>
      </article>`;
  }

  function renderBatch(reset = false) {
    const grid = document.getElementById('pfMasonry');
    const meta = document.getElementById('pfCountMeta');
    const sent = document.getElementById('pfSentinel');
    if (!grid) return;
    if (reset) {
      grid.innerHTML = '';
      shownCount = 0;
    }
    if (meta) meta.textContent = `${pool.length.toLocaleString()} pins`;
    if (!pool.length) {
      grid.innerHTML = `<div style="column-span:all;text-align:center;padding:60px 20px;color:#8b8b94;">No pins match this filter yet.</div>`;
      if (sent) sent.textContent = '';
      return;
    }
    const st = loadStore();
    const slice = pool.slice(shownCount, shownCount + PAGE);
    const parts = [];
    for (let i = 0; i < slice.length; i++) {
      const globalIdx = shownCount + i;
      parts.push(renderPinHTML(slice[i], st, globalIdx));
      if (activeFilter === 'For You' && (globalIdx + 1) % 10 === 0) {
        parts.push(renderArtPinHTML(Math.floor(globalIdx / 10)));
      }
    }
    grid.insertAdjacentHTML('beforeend', parts.join(''));
    shownCount += slice.length;
    if (sent) {
      if (shownCount >= pool.length) {
        sent.innerHTML = `<span>All ${pool.length.toLocaleString()} pins shown</span>`;
      } else {
        sent.innerHTML = `<button type="button" class="pf-load-more-btn" id="pfLoadMoreBtn">Load more pins (${shownCount} / ${pool.length.toLocaleString()})</button>`;
        const lb = document.getElementById('pfLoadMoreBtn');
        if (lb) lb.onclick = () => renderBatch(false);
      }
    }
  }

  function getSimilarPins(q, limit = 12) {
    const sameChap = QUESTIONS.filter((x) => x.id !== q.id && x.chapter === q.chapter);
    const sameSubj = QUESTIONS.filter((x) => x.id !== q.id && x.chapter !== q.chapter && x.subject === q.subject && x.type === q.type);
    return [...shuffle(sameChap).slice(0, 8), ...shuffle(sameSubj).slice(0, 8)].slice(0, limit);
  }

  function isCorrectAns(q, userVal) {
    const raw = String(userVal ?? '').trim();
    if (!raw) return false;
    if (q.type === 'mcq') return raw.toUpperCase() === String(q.ans).toUpperCase();
    const u = Number(raw.replace(/,/g, ''));
    const k = Number(String(q.ans).replace(/,/g, ''));
    if (!Number.isFinite(u) || !Number.isFinite(k)) return raw.toLowerCase() === String(q.ans).toLowerCase();
    return Math.abs(u - k) <= Math.max(0.02, Math.abs(k) * 0.008);
  }

  function renderModal() {
    const bd = document.getElementById('pmBackdrop');
    if (!bd || !openPinId) return;
    const q = QBY_ID.get(openPinId);
    if (!q) return;
    const st = loadStore();
    const a = st.attempts[q.id] || { tries: 0, wrongChoices: [], status: '' };
    const isSaved = !!st.saved[q.id];
    const imgs = (q.qImgs && q.qImgs.length) ? q.qImgs : [q.fullQPage];
    const noteVal = st.notes[q.id] || '';
    const isDone = a.status === 'correct' || a.status === 'wrong';

    let ansHtml = '';
    if (q.type === 'mcq') {
      const wc = Array.isArray(a.wrongChoices) ? a.wrongChoices : [];
      ansHtml = `<div class="pm-opts">${['A', 'B', 'C', 'D'].map((L) => {
        let cls = 'pm-opt', dis = '';
        if (isDone) {
          if (L === String(q.ans).toUpperCase()) cls += ' ok';
          else if (L === (a.picked || '').toUpperCase() && a.status === 'wrong') cls += ' bad';
          else if (wc.includes(L)) cls += ' elim';
          dis = 'disabled';
        } else if (wc.includes(L)) {
          cls += ' elim'; dis = 'disabled';
        } else if (selectedOpt === L) cls += ' sel';
        return `<button type="button" class="${cls}" data-pm-opt="${L}" ${dis}>${L}</button>`;
      }).join('')}</div>`;
    } else {
      ansHtml = `<div class="pm-num-row">
        <input type="text" class="pm-num-in" id="pmNumIn" inputmode="decimal" placeholder="Enter numerical answer…" value="${isDone ? esc(a.picked || '') : ''}" ${isDone ? 'disabled' : ''} />
        <button type="button" class="pm-check-btn" id="pmCheckBtn" ${isDone ? 'disabled' : ''}>Check</button>
      </div>`;
    }

    let fbHtml = '';
    if (a.status === 'correct') fbHtml = `<div class="pm-fb ok">✓ Correct · Key: ${esc(q.ans)}</div>`;
    else if (a.status === 'wrong') fbHtml = `<div class="pm-fb bad">✕ Missed · Key: ${esc(q.ans)} (logged in Mistakes)</div>`;
    else if (a.tries === 1) fbHtml = `<div class="pm-fb retry">• 1/2 tries left — try again!</div>`;

    const similar = getSimilarPins(q, 12);

    bd.innerHTML = `
      <div class="pm-shell">
        <div class="pm-close-row">
          <button type="button" class="pm-back-btn" id="pmCloseBtn">← Back to Pins</button>
          <span class="pm-meta-chip">${esc(q.code)} · ${esc(q.subject)} · ${esc(q.chapter)} · Q${q.qNum}</span>
        </div>

        <div class="pm-card">
          <div class="pm-left">
            ${imgs.map((src) => `<div class="pm-img-frame"><img src="${esc(src)}" alt="${esc(q.chapter)}" /></div>`).join('')}
          </div>
          <div class="pm-right">
            <div class="pm-head-row">
              <span class="pm-meta-chip">${esc(q.subject)} · ${esc(q.type.toUpperCase())} · ${esc(q.difficulty || 'ranker').toUpperCase()}</span>
              <button type="button" class="pf-save-btn ${isSaved ? 'saved' : ''}" id="pmSaveBtn">${isSaved ? 'Saved' : 'Save'}</button>
            </div>
            <h2 class="pm-title">${esc(q.chapter)} — Q${q.qNum}</h2>
            ${ansHtml}
            ${fbHtml}
            ${showKeyImg && q.keyPage ? `<div class="pm-key-box"><img src="${esc(q.keyPage)}" alt="Answer Key" /></div>` : ''}
            <input type="text" class="pm-note" id="pmNoteIn" placeholder="Add a quick takeaway note…" value="${esc(noteVal)}" />
            <div class="pm-actions-row">
              ${isDone && q.keyPage ? `<button type="button" class="pm-ghost-btn" id="pmKeyBtn">${showKeyImg ? 'Hide Key Sheet' : 'Key Sheet'}</button>` : ''}
              ${isDone ? `<button type="button" class="pm-ghost-btn" id="pmRetryBtn">↻ Retry Blind</button>` : ''}
              <button type="button" class="pm-ghost-btn" id="pmToneBtn">Invert Tone</button>
            </div>
          </div>
        </div>

        <div class="pm-more-head">
          More like this
          <span>Similar pins from ${esc(q.chapter)} &amp; ${esc(q.subject)}</span>
        </div>
        <div class="pf-masonry" id="pmMoreGrid">
          ${similar.map((sq, i) => renderPinHTML(sq, st, i, true)).join('')}
        </div>
      </div>`;

    bd.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    // Events
    bd.querySelector('#pmCloseBtn').onclick = closeModal;
    bd.querySelector('#pmSaveBtn').onclick = () => {
      const s2 = loadStore();
      s2.saved[q.id] = !s2.saved[q.id];
      saveStore(s2);
      playTone(720, 0.08, 'sine', 0.06);
      renderModal();
      refreshPinCard(q.id);
    };
    bd.querySelectorAll('[data-pm-opt]').forEach((btn) => {
      btn.onclick = () => {
        selectedOpt = btn.dataset.pmOpt;
        submitPinAnswer(q, selectedOpt);
      };
    });
    const chkBtn = bd.querySelector('#pmCheckBtn');
    const numIn = bd.querySelector('#pmNumIn');
    if (chkBtn && numIn) {
      chkBtn.onclick = () => submitPinAnswer(q, numIn.value);
      numIn.onkeydown = (e) => { if (e.key === 'Enter') submitPinAnswer(q, numIn.value); };
    }
    const noteIn = bd.querySelector('#pmNoteIn');
    if (noteIn) {
      noteIn.onchange = () => {
        const s2 = loadStore();
        s2.notes[q.id] = noteIn.value.trim();
        saveStore(s2);
      };
    }
    const keyBtn = bd.querySelector('#pmKeyBtn');
    if (keyBtn) keyBtn.onclick = () => { showKeyImg = !showKeyImg; renderModal(); };
    const retryBtn = bd.querySelector('#pmRetryBtn');
    if (retryBtn) retryBtn.onclick = () => {
      const s2 = loadStore();
      delete s2.attempts[q.id];
      saveStore(s2);
      selectedOpt = null;
      renderModal();
      refreshPinCard(q.id);
    };
    const toneBtn = bd.querySelector('#pmToneBtn');
    if (toneBtn) toneBtn.onclick = () => {
      document.body.classList.toggle('invert-pages');
    };
    bd.querySelectorAll('#pmMoreGrid .pf-pin').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-pin-save]')) return;
        openPin(el.dataset.pinId);
      });
    });
    bd.querySelectorAll('#pmMoreGrid [data-pin-save]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const pid = btn.dataset.pinSave;
        const s2 = loadStore();
        s2.saved[pid] = !s2.saved[pid];
        saveStore(s2);
        btn.textContent = s2.saved[pid] ? 'Saved' : 'Save';
        btn.classList.toggle('saved', !!s2.saved[pid]);
      };
    });
  }

  function submitPinAnswer(q, val) {
    const raw = String(val ?? '').trim();
    if (!raw) return;
    const st = loadStore();
    const cur = st.attempts[q.id] || { tries: 0, wrongChoices: [], status: '' };
    if (cur.status === 'correct' || cur.status === 'wrong') return;
    const ok = isCorrectAns(q, raw);
    cur.tries = (cur.tries || 0) + 1;
    cur.picked = raw;
    if (!Array.isArray(cur.wrongChoices)) cur.wrongChoices = [];

    if (ok) {
      cur.status = 'correct';
      cur.checked = true;
      if (st.mistakes[q.id]) st.mistakes[q.id].cleared = true;
      st.streak = (st.streak || 0) + 1;
      if (st.streak > (st.bestStreak || 0)) st.bestStreak = st.streak;
      st.xp = (st.xp || 0) + (cur.tries === 1 ? 40 : 20);
      playTone(523.25 * Math.pow(1.06, Math.min(st.streak, 7)), 0.22, 'triangle', 0.08);
    } else {
      if (q.type === 'mcq' && !cur.wrongChoices.includes(raw.toUpperCase())) cur.wrongChoices.push(raw.toUpperCase());
      if (cur.tries >= 2) {
        cur.status = 'wrong';
        cur.checked = true;
        const d = new Date();
        st.mistakes[q.id] = { date: d.toISOString().slice(0, 10), cleared: false, tries: cur.tries };
        st.streak = 0;
        playTone(170, 0.28, 'sawtooth', 0.045);
      } else {
        playTone(220, 0.12, 'sine', 0.07);
      }
    }
    st.attempts[q.id] = cur;
    saveStore(st);
    renderModal();
    refreshPinCard(q.id);
  }

  function refreshPinCard(qid) {
    const el = document.querySelector(`#pfMasonry .pf-pin[data-pin-id="${qid}"]`);
    const q = QBY_ID.get(qid);
    if (!el || !q) return;
    el.outerHTML = renderPinHTML(q, loadStore(), 1);
  }

  function openPin(id) {
    openPinId = id;
    selectedOpt = null;
    showKeyImg = false;
    renderModal();
    const bd = document.getElementById('pmBackdrop');
    if (bd) bd.scrollTop = 0;
  }

  function closeModal() {
    openPinId = null;
    const bd = document.getElementById('pmBackdrop');
    if (bd) bd.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function showPinFeed(show) {
    modeActive = show;
    const pf = document.getElementById('pfShell');
    const vd = document.getElementById('viewDash');
    if (pf) pf.classList.toggle('hidden', !show);
    if (vd) vd.classList.toggle('hidden', show);
    if (show) {
      ['viewArena', 'viewDeck', 'viewVault', 'viewAnalytics'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });
    }
  }

  function mount() {
    const viewDash = document.getElementById('viewDash');
    if (!viewDash || document.getElementById('pfShell')) return;

    // Build Pinterest Pin Feed right BEFORE #viewDash
    const shell = document.createElement('main');
    shell.id = 'pfShell';
    shell.className = 'pf-shell';
    shell.innerHTML = `
      <div class="pf-bar">
        <div class="pf-search-row">
          <div class="pf-search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
            <input type="search" id="pfSearch" class="pf-search-input" placeholder="Search 2,340 Ranker pins (e.g. Electrostatics, Integration, GOC)…" autocomplete="off" />
          </div>
          <button type="button" class="pf-shuffle-btn" id="pfShuffleBtn">↻ Shuffle</button>
          <button type="button" class="pf-sets-btn" id="pfOpenSetsBtn">36 Sets Board</button>
        </div>
        <div class="pf-pills" id="pfPills">
          <button type="button" class="pf-pill active" data-pf="For You">For You</button>
          <button type="button" class="pf-pill" data-pf="Physics">Physics</button>
          <button type="button" class="pf-pill" data-pf="Chemistry">Chemistry</button>
          <button type="button" class="pf-pill" data-pf="Maths">Maths</button>
          <button type="button" class="pf-pill" data-pf="Numerical">Numerical</button>
          <button type="button" class="pf-pill" data-pf="Ranker">Hard / Ranker</button>
          <button type="button" class="pf-pill" data-pf="Saved">Saved</button>
          <button type="button" class="pf-pill" data-pf="Mistakes">Mistakes</button>
          <span class="pf-count-meta" id="pfCountMeta"></span>
        </div>
      </div>
      <section class="pf-masonry" id="pfMasonry"></section>
      <div class="pf-sentinel" id="pfSentinel">Loading pins…</div>`;
    viewDash.parentNode.insertBefore(shell, viewDash);

    // Add "← Back to Question Pins" pill inside #viewDash
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'pf-return-pins';
    backBtn.textContent = '← Back to Question Pins';
    backBtn.onclick = () => showPinFeed(true);
    viewDash.insertBefore(backBtn, viewDash.firstChild);

    // Build Close-Up Pin Modal
    const modal = document.createElement('div');
    modal.id = 'pmBackdrop';
    modal.className = 'pm-backdrop hidden';
    document.body.appendChild(modal);

    // Hook clicks
    shell.addEventListener('click', (e) => {
      const saveBtn = e.target.closest('[data-pin-save]');
      if (saveBtn) {
        e.stopPropagation();
        const pid = saveBtn.dataset.pinSave;
        const st = loadStore();
        st.saved[pid] = !st.saved[pid];
        saveStore(st);
        saveBtn.textContent = st.saved[pid] ? 'Saved' : 'Save';
        saveBtn.classList.toggle('saved', !!st.saved[pid]);
        playTone(720, 0.06, 'sine', 0.05);
        return;
      }
      const pin = e.target.closest('.pf-pin[data-pin-id]');
      if (pin) openPin(pin.dataset.pinId);
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    document.getElementById('pfPills').onclick = (e) => {
      const b = e.target.closest('.pf-pill');
      if (!b) return;
      activeFilter = b.dataset.pf;
      document.querySelectorAll('#pfPills .pf-pill').forEach((x) => x.classList.toggle('active', x === b));
      buildPool();
      renderBatch(true);
    };
    document.getElementById('pfSearch').oninput = (e) => {
      searchQ = e.target.value;
      buildPool();
      renderBatch(true);
    };
    document.getElementById('pfShuffleBtn').onclick = () => {
      pool = shuffle(pool);
      renderBatch(true);
    };
    document.getElementById('pfOpenSetsBtn').onclick = () => showPinFeed(false);

    // Clicking QRP top nav tabs hides Pin Feed so Deck / Vault / Telemetry work seamlessly!
    document.querySelectorAll('#mainNav .nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.view === 'dashboard') {
          setTimeout(() => showPinFeed(true), 0);
        } else {
          shell.classList.add('hidden');
        }
      });
    });
    const homeBtn = document.getElementById('btnQrpHome');
    if (homeBtn) homeBtn.addEventListener('click', () => setTimeout(() => showPinFeed(true), 0));

    // Infinite scroll + reliable scroll fallback (guarded against double-triggers)
    const sent = document.getElementById('pfSentinel');
    let appending = false;
    const maybeLoadMore = () => {
      if (appending || document.hidden || shell.classList.contains('hidden') || shownCount >= pool.length) return;
      appending = true;
      renderBatch(false);
      setTimeout(() => { appending = false; }, 120);
    };
    if (sent && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries[0]?.isIntersecting) maybeLoadMore();
      }, { rootMargin: '800px' });
      io.observe(sent);
    }
    window.addEventListener('scroll', () => {
      if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 900) maybeLoadMore();
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && openPinId) closeModal();
    });

    buildPool();
    renderBatch(true);
    showPinFeed(true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
