(() => {
  'use strict';

  const STORAGE_PROGRESS_KEY = 'neha_pyq_cbt_progress_v1';
  const STORAGE_SESSION_KEY = 'neha_pyq_cbt_active_session_v1';
  const STORAGE_PREFS_KEY = 'neha_pyq_cbt_prefs_v1';

  const PRESETS = {
    ALGEBRA: [
      'Sequence & Series', 'Matrices & Determinants', 'Complex Numbers',
      'Quadratic Equations', 'Binomial Theorem', 'Permutations & Combinations',
      'Probability', 'Sets, Relations & Functions', 'Trigonometry', 'Statistics'
    ],
    CALCULUS: [
      'Limits, Continuity & Differentiability', 'Application of Derivatives',
      'Integration', 'Differential Equations', 'Area Under Curve'
    ],
    VECTORS_COORDINATE: [
      'Vectors', '3D Geometry', 'Straight Lines', 'Circles', 'Conic Sections'
    ],
    HIGH_WEIGHTAGE: [
      'Vectors', '3D Geometry', 'Sequence & Series', 'Matrices & Determinants',
      'Limits, Continuity & Differentiability', 'Integration', 'Differential Equations',
      'Conic Sections', 'Binomial Theorem', 'Probability'
    ]
  };

  let allQuestions = [];
  let chaptersMeta = [];
  let progress = loadJson(STORAGE_PROGRESS_KEY, { attempts: {}, bookmarks: {} });
  let prefs = loadJson(STORAGE_PREFS_KEY, { darkInvert: true });

  // Builder state
  const builderState = {
    chapters: new Set(),
    session: 'ALL',
    type: 'ALL',
    status: 'ALL',
    search: '',
    mode: 'practice',
    limit: 'ALL',
    order: 'CHAPTER',
    timerMinutes: 60
  };

  // Active CBT session state
  let session = null;
  let tickTimerId = null;
  let lastTickTs = null;
  let reviewFilter = 'ALL';

  const $ = (id) => document.getElementById(id);

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveProgress() {
    localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(progress));
  }

  function savePrefs() {
    localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
  }

  function saveActiveSession() {
    if (!session) {
      localStorage.removeItem(STORAGE_SESSION_KEY);
      return;
    }
    try {
      localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify({
        mode: session.mode,
        questionIds: session.questions.map(q => q.id),
        currentIndex: session.currentIndex,
        states: session.states,
        remainingSeconds: session.remainingSeconds,
        elapsedSeconds: session.elapsedSeconds,
        submitted: session.submitted
      }));
    } catch (e) {
      console.warn('Could not persist active session:', e);
    }
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
  }

  function isAnswerCorrect(q, userAns) {
    if (userAns === null || userAns === undefined) return false;
    const u = String(userAns).trim();
    const c = String(q.correctAnswer || '').trim();
    if (!u || !c) return false;
    if (q.type === 'MCQ') {
      return u.toUpperCase() === c.toUpperCase();
    }
    const un = Number(u);
    const cn = Number(c);
    if (!Number.isNaN(un) && !Number.isNaN(cn)) {
      return Math.abs(un - cn) < 1e-6;
    }
    return u.toLowerCase() === c.toLowerCase();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function typesetMath(el) {
    if (window.MathJax && typeof window.MathJax.typesetPromise === 'function' && el) {
      window.MathJax.typesetPromise([el]).catch(() => {});
    }
  }

  // Initialization
  async function init() {
    applyInvertPref();
    bindEvents();
    try {
      const resp = await fetch('questions.json', { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      allQuestions = data.questions || [];
      const chapCounts = new Map();
      for (const q of allQuestions) {
        chapCounts.set(q.chapter, (chapCounts.get(q.chapter) || 0) + 1);
      }
      const orderedChaps = (data.meta && data.meta.chapters) ? data.meta.chapters : Array.from(chapCounts.keys());
      chaptersMeta = orderedChaps
        .filter(c => chapCounts.has(c))
        .map(c => ({ name: c, count: chapCounts.get(c) }));
      builderState.chapters = new Set(chaptersMeta.map(c => c.name));

      renderHeroStats();
      renderChapterGrid();
      updateMatchCount();
      checkSavedSession();
    } catch (err) {
      console.error('Failed to load questions.json:', err);
      $('chapterGrid').innerHTML = `<div style="color:#fca5a5; padding:12px;">Failed to load <code>questions.json</code>. Please run via <code>start_cbt.bat</code> or a local HTTP server (<code>python -m http.server 8765</code>).</div>`;
    }
  }

  function applyInvertPref() {
    const btn = $('btnToggleInvertGlobal');
    const card = $('qImageCard');
    btn.textContent = prefs.darkInvert ? 'Dark Q-Cards: ON' : 'Dark Q-Cards: OFF';
    if (card) {
      card.classList.toggle('dark-invert', !!prefs.darkInvert);
    }
  }

  function checkSavedSession() {
    const saved = loadJson(STORAGE_SESSION_KEY, null);
    const btn = $('btnContinueSession');
    if (saved && Array.isArray(saved.questionIds) && saved.questionIds.length > 0 && !saved.submitted) {
      btn.classList.remove('hidden');
      btn.textContent = `Resume Session (${saved.questionIds.length} Qs)`;
    } else {
      btn.classList.add('hidden');
    }
  }

  function renderHeroStats() {
    const total = allQuestions.length;
    const attempts = progress.attempts || {};
    const attemptedIds = Object.keys(attempts);
    let correct = 0;
    let wrong = 0;
    for (const id of attemptedIds) {
      if (attempts[id].correct) correct++;
      else wrong++;
    }
    const bmCount = Object.keys(progress.bookmarks || {}).filter(k => progress.bookmarks[k]).length;
    $('statTotalQs').textContent = total;
    $('statAttempted').textContent = attemptedIds.length;
    $('statCoverage').textContent = total ? `${Math.round((attemptedIds.length / total) * 100)}% bank coverage` : '0%';
    $('statAccuracy').textContent = attemptedIds.length ? `${Math.round((correct / attemptedIds.length) * 100)}%` : '—';
    $('statCorrectWrong').textContent = `${correct} correct · ${wrong} wrong`;
    $('statBookmarked').textContent = bmCount;
  }

  function renderChapterGrid() {
    const grid = $('chapterGrid');
    grid.innerHTML = '';
    for (const ch of chaptersMeta) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chapter-chip' + (builderState.chapters.has(ch.name) ? ' selected' : '');
      btn.innerHTML = `<span>${escapeHtml(ch.name)}</span><span class="chapter-count">${ch.count}</span>`;
      btn.addEventListener('click', () => {
        if (builderState.chapters.has(ch.name)) builderState.chapters.delete(ch.name);
        else builderState.chapters.add(ch.name);
        renderChapterGrid();
        updateMatchCount();
      });
      grid.appendChild(btn);
    }
    const selCount = builderState.chapters.size;
    $('selectedChaptersSummary').textContent =
      selCount === chaptersMeta.length
        ? `All ${chaptersMeta.length} chapters selected`
        : `${selCount} of ${chaptersMeta.length} chapters selected`;
  }

  function getFilteredQuestions() {
    const q = builderState.search.trim().toLowerCase();
    const attempts = progress.attempts || {};
    const bookmarks = progress.bookmarks || {};

    let list = allQuestions.filter(item => {
      if (!builderState.chapters.has(item.chapter)) return false;
      if (builderState.session !== 'ALL' && item.session !== builderState.session) return false;
      if (builderState.type !== 'ALL' && item.type !== builderState.type) return false;

      if (builderState.status === 'UNATTEMPTED' && attempts[item.id]) return false;
      if (builderState.status === 'INCORRECT' && (!attempts[item.id] || attempts[item.id].correct)) return false;
      if (builderState.status === 'BOOKMARKED' && !bookmarks[item.id]) return false;

      if (q) {
        const hay = `${item.id} ${item.chapter} ${item.session} ${item.questionText || ''} ${item.rawOcrText || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (builderState.order === 'SHUFFLE') {
      list = [...list].sort(() => Math.random() - 0.5);
    } else if (builderState.order === 'NEWEST') {
      const rank = { 'JAN 2024': 0, 'APRIL 2024': 1, '2023': 2, '2022': 3 };
      list = [...list].sort((a, b) => (rank[a.session] ?? 9) - (rank[b.session] ?? 9) || a.number - b.number);
    }

    if (builderState.limit !== 'ALL') {
      const lim = parseInt(builderState.limit, 10);
      if (!Number.isNaN(lim) && lim > 0) list = list.slice(0, lim);
    }
    return list;
  }

  function updateMatchCount() {
    const matches = getFilteredQuestions();
    $('matchCount').textContent = `${matches.length} Qs`;
    $('btnStartTest').disabled = matches.length === 0;
  }

  function startNewSession(customQuestions = null, forcedMode = null) {
    const qs = customQuestions || getFilteredQuestions();
    if (!qs.length) return;
    const mode = forcedMode || builderState.mode;
    const minutes = Math.max(5, parseInt($('timerMinutes').value || '60', 10));

    session = {
      mode,
      questions: qs,
      currentIndex: 0,
      states: qs.map(() => ({
        status: 'not-visited',
        response: '',
        draft: '',
        checked: false,
        timeSpent: 0
      })),
      remainingSeconds: minutes * 60,
      elapsedSeconds: 0,
      submitted: false
    };

    openCbtView();
  }

  function resumeSavedSession() {
    const saved = loadJson(STORAGE_SESSION_KEY, null);
    if (!saved || !saved.questionIds) return;
    const qById = new Map(allQuestions.map(q => [q.id, q]));
    const qs = saved.questionIds.map(id => qById.get(id)).filter(Boolean);
    if (!qs.length) return;
    session = {
      mode: saved.mode || 'practice',
      questions: qs,
      currentIndex: Math.min(saved.currentIndex || 0, qs.length - 1),
      states: saved.states || qs.map(() => ({ status: 'not-visited', response: '', draft: '', checked: false, timeSpent: 0 })),
      remainingSeconds: saved.remainingSeconds ?? 3600,
      elapsedSeconds: saved.elapsedSeconds ?? 0,
      submitted: false
    };
    openCbtView();
  }

  function openCbtView() {
    $('builderView').classList.add('hidden');
    $('reviewView').classList.add('hidden');
    $('cbtView').classList.remove('hidden');

    const isPractice = session.mode === 'practice';
    $('cbtModeBadge').textContent = isPractice ? 'PRACTICE MODE' : 'CBT EXAM MODE';
    $('btnCheckAnswer').classList.toggle('hidden', !isPractice);
    $('btnOpenVideo').classList.toggle('hidden', false);

    closeVideoPane();
    goToQuestion(session.currentIndex);
    startTimer();
    saveActiveSession();
  }

  function startTimer() {
    stopTimer();
    lastTickTs = Date.now();
    renderTimerDisplay();
    tickTimerId = setInterval(() => {
      if (!session || session.submitted) return;
      const now = Date.now();
      const dt = Math.max(1, Math.round((now - lastTickTs) / 1000));
      lastTickTs = now;

      session.elapsedSeconds += dt;
      session.states[session.currentIndex].timeSpent += dt;
      $('qTimeSpentBadge').textContent = `${session.states[session.currentIndex].timeSpent}s on Q`;

      if (session.mode === 'cbt') {
        session.remainingSeconds = Math.max(0, session.remainingSeconds - dt);
        renderTimerDisplay();
        if (session.remainingSeconds === 0) {
          finalizeTest();
          return;
        }
      } else {
        renderTimerDisplay();
      }
      if (session.elapsedSeconds % 5 === 0) saveActiveSession();
    }, 1000);
  }

  function stopTimer() {
    if (tickTimerId) {
      clearInterval(tickTimerId);
      tickTimerId = null;
    }
  }

  function renderTimerDisplay() {
    if (!session) return;
    const pill = $('cbtTimer');
    if (session.mode === 'cbt') {
      pill.textContent = `⏱ ${formatDuration(session.remainingSeconds)}`;
      pill.classList.toggle('warning', session.remainingSeconds <= 300);
    } else {
      pill.textContent = `⏱ ${formatDuration(session.elapsedSeconds)}`;
      pill.classList.remove('warning');
    }
  }

  function goToQuestion(idx) {
    if (!session || idx < 0 || idx >= session.questions.length) return;
    session.currentIndex = idx;
    const q = session.questions[idx];
    const st = session.states[idx];
    if (st.status === 'not-visited') {
      st.status = 'not-answered';
    }
    if (!st.draft && st.response) {
      st.draft = st.response;
    }

    $('cbtChapterBadge').textContent = q.chapter;
    $('cbtSessionBadge').textContent = q.session;
    $('cbtTypeBadge').textContent = q.type === 'MCQ' ? 'Single Choice (+4 / -1)' : 'Numerical (+4 / 0)';
    $('qIndexLabel').textContent = `Question ${idx + 1} of ${session.questions.length}`;
    $('qTimeSpentBadge').textContent = `${st.timeSpent}s on Q`;

    const prov = (q.sources || []).map(s => `${s.pdf.split(' ').slice(0, 3).join(' ')} #${s.questionNumber}`).join(' · ');
    $('qProvenance').textContent = `${q.id} | ${prov}`;

    // Question Image
    const imgEl = $('qImage');
    const cardEl = $('qImageCard');
    imgEl.src = q.image;
    cardEl.classList.toggle('dark-invert', !!prefs.darkInvert);

    // Searchable OCR / MathJax Transcript
    $('ocrBody').textContent = q.questionText || q.rawOcrText || '(No text extracted)';
    typesetMath($('ocrBody'));

    // Bookmark button
    const isBm = !!(progress.bookmarks && progress.bookmarks[q.id]);
    const bmBtn = $('btnToggleBookmark');
    bmBtn.textContent = isBm ? '★ Bookmarked' : '☆ Bookmark';
    bmBtn.classList.toggle('active', isBm);

    // Render MCQ vs Numerical
    renderAnswerControls(q, st);

    // Update video pane if open
    if (!$('videoPane').classList.contains('hidden')) {
      loadVideoIntoPane(q);
    }

    $('questionScroll').scrollTop = 0;
    $('btnPrevQ').disabled = idx === 0;

    renderPalette();
    saveActiveSession();
  }

  function renderAnswerControls(q, st) {
    const isPractice = session.mode === 'practice';
    const mcqArea = $('mcqArea');
    const numArea = $('numericalArea');
    const fb = $('practiceFeedback');

    if (q.type === 'MCQ') {
      mcqArea.classList.remove('hidden');
      numArea.classList.add('hidden');
      const btns = mcqArea.querySelectorAll('.option-card');
      btns.forEach(btn => {
        const opt = btn.dataset.opt;
        btn.classList.remove('selected', 'correct', 'wrong');
        if (st.draft === opt) btn.classList.add('selected');
        if (isPractice && st.checked) {
          if (opt === q.correctAnswer) btn.classList.add('correct');
          else if (st.draft === opt && opt !== q.correctAnswer) btn.classList.add('wrong');
        }
      });
    } else {
      mcqArea.classList.add('hidden');
      numArea.classList.remove('hidden');
      $('numInput').value = st.draft || '';
    }

    if (isPractice && st.checked) {
      fb.classList.remove('hidden', 'correct', 'wrong', 'neutral');
      const hasAns = Boolean((st.draft || '').trim());
      const ok = hasAns && isAnswerCorrect(q, st.draft);
      if (!hasAns) {
        fb.classList.add('neutral');
        $('feedbackTitle').textContent = `Answer Revealed: ${q.correctAnswer}`;
        $('feedbackDetail').textContent = 'You checked without entering a response.';
      } else if (ok) {
        fb.classList.add('correct');
        $('feedbackTitle').textContent = `Correct! (+4) · Answer: ${q.correctAnswer}`;
        $('feedbackDetail').textContent = `Time on question: ${st.timeSpent}s`;
      } else {
        fb.classList.add('wrong');
        $('feedbackTitle').textContent = `Incorrect (${q.type === 'MCQ' ? '-1' : '0'}) · Correct Answer: ${q.correctAnswer}`;
        $('feedbackDetail').textContent = `Your answer: ${st.draft} · Time on question: ${st.timeSpent}s`;
      }
    } else {
      fb.classList.add('hidden');
    }
  }

  function commitPracticeAttempt(q, st) {
    const val = (st.draft || '').trim();
    if (!val) return;
    const ok = isAnswerCorrect(q, val);
    progress.attempts[q.id] = {
      answer: val,
      correct: ok,
      timeSpent: st.timeSpent,
      chapter: q.chapter,
      session: q.session,
      updatedAt: Date.now()
    };
    saveProgress();
  }

  function renderPalette() {
    if (!session) return;
    const grid = $('paletteGrid');
    grid.innerHTML = '';
    const counts = {
      'not-visited': 0,
      'not-answered': 0,
      'answered': 0,
      'marked': 0,
      'answered-marked': 0
    };

    session.states.forEach((st, i) => {
      counts[st.status] = (counts[st.status] || 0) + 1;
      const q = session.questions[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pal-btn st-${st.status}` +
        (i === session.currentIndex ? ' current' : '') +
        (progress.bookmarks && progress.bookmarks[q.id] ? ' bookmarked' : '');
      btn.textContent = i + 1;
      btn.title = `${q.chapter} (${q.session})`;
      btn.addEventListener('click', () => goToQuestion(i));
      grid.appendChild(btn);
    });

    $('cntNotVisited').textContent = counts['not-visited'];
    $('cntNotAnswered').textContent = counts['not-answered'];
    $('cntAnswered').textContent = counts['answered'];
    $('cntMarked').textContent = counts['marked'];
    $('cntAnsweredMarked').textContent = counts['answered-marked'];
  }

  // Video Player Controls
  function getEmbedUrl(q) {
    if (!q.videoId) return '';
    const sec = q.startSeconds || 0;
    return `https://www.youtube.com/embed/${encodeURIComponent(q.videoId)}?start=${sec}&autoplay=1&rel=0`;
  }

  function getExternalUrl(q) {
    if (q.youtubeUrl) return q.youtubeUrl;
    if (q.videoId) return `https://www.youtube.com/watch?v=${q.videoId}&t=${q.startSeconds || 0}s`;
    return q.playlistFallbackUrl || 'https://www.youtube.com';
  }

  function loadVideoIntoPane(q) {
    const iframe = $('videoIframe');
    const notice = $('videoFallbackNotice');
    const extBtn = $('btnOpenYouTubeExt');
    const frameWrap = $('videoFrameWrap');
    extBtn.href = getExternalUrl(q);

    if (q.videoId) {
      $('videoTimestampLabel').textContent = `Starts at ${formatDuration(q.startSeconds || 0)}`;
      notice.classList.add('hidden');
      frameWrap.classList.remove('hidden');
      iframe.src = getEmbedUrl(q);
    } else {
      $('videoTimestampLabel').textContent = 'Chapter Playlist Fallback';
      notice.classList.remove('hidden');
      frameWrap.classList.add('hidden');
      iframe.src = '';
    }
  }

  function openVideoPane() {
    if (!session) return;
    const q = session.questions[session.currentIndex];
    $('videoPane').classList.remove('hidden');
    $('cbtMain').classList.add('with-video');
    loadVideoIntoPane(q);
  }

  function closeVideoPane() {
    $('videoPane').classList.add('hidden');
    $('cbtMain').classList.remove('with-video');
    $('videoIframe').src = '';
  }

  function openReviewVideoModal(q) {
    $('modalVideoTitle').textContent = `${q.id} · ${q.chapter} (${q.session})`;
    $('modalVideoSub').textContent = q.videoId
      ? `Starts at ${formatDuration(q.startSeconds || 0)}`
      : 'No direct timestamp — use Open on YouTube for chapter playlist';
    $('modalVideoExt').href = getExternalUrl(q);
    $('modalVideoIframe').src = q.videoId ? getEmbedUrl(q) : '';
    $('reviewVideoModal').classList.remove('hidden');
  }

  function closeReviewVideoModal() {
    $('modalVideoIframe').src = '';
    $('reviewVideoModal').classList.add('hidden');
  }

  // Submit & Scorecard
  function promptSubmitTest() {
    if (!session) return;
    if (session.mode === 'practice') {
      finalizeTest();
      return;
    }
    const counts = { answered: 0, notAnswered: 0, marked: 0, notVisited: 0 };
    session.states.forEach(st => {
      if (st.status === 'answered') counts.answered++;
      else if (st.status === 'answered-marked') { counts.answered++; counts.marked++; }
      else if (st.status === 'marked') counts.marked++;
      else if (st.status === 'not-answered') counts.notAnswered++;
      else counts.notVisited++;
    });
    $('submitSummaryStats').innerHTML = `
      <div class="stat-card"><div class="stat-label">Answered</div><div class="stat-value" style="color:var(--green);">${counts.answered}</div></div>
      <div class="stat-card"><div class="stat-label">Not Answered</div><div class="stat-value" style="color:var(--red);">${counts.notAnswered}</div></div>
      <div class="stat-card"><div class="stat-label">Marked for Review</div><div class="stat-value" style="color:var(--purple);">${counts.marked}</div></div>
      <div class="stat-card"><div class="stat-label">Not Visited</div><div class="stat-value">${counts.notVisited}</div></div>
    `;
    $('submitConfirmModal').classList.remove('hidden');
  }

  function finalizeTest() {
    if (!session) return;
    $('submitConfirmModal').classList.add('hidden');
    stopTimer();
    closeVideoPane();
    session.submitted = true;

    session.questions.forEach((q, idx) => {
      const st = session.states[idx];
      const ans = (st.response || st.draft || '').trim();
      if (st.status === 'answered' || st.status === 'answered-marked' || (session.mode === 'practice' && ans)) {
        st.response = ans;
        if (ans) {
          progress.attempts[q.id] = {
            answer: ans,
            correct: isAnswerCorrect(q, ans),
            timeSpent: st.timeSpent,
            chapter: q.chapter,
            session: q.session,
            updatedAt: Date.now()
          };
        }
      }
    });
    saveProgress();
    saveActiveSession();
    renderReviewScreen();
  }

  function renderReviewScreen() {
    $('cbtView').classList.add('hidden');
    $('builderView').classList.add('hidden');
    $('reviewView').classList.remove('hidden');

    let score = 0;
    const maxScore = session.questions.length * 4;
    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    const byChap = new Map();

    session.questions.forEach((q, idx) => {
      const st = session.states[idx];
      const ans = (st.response || '').trim();
      const ch = byChap.get(q.chapter) || { total: 0, att: 0, cor: 0, inc: 0, time: 0 };
      ch.total++;
      ch.time += st.timeSpent;

      if (!ans) {
        unattempted++;
      } else {
        ch.att++;
        if (isAnswerCorrect(q, ans)) {
          correct++;
          ch.cor++;
          score += 4;
        } else {
          incorrect++;
          ch.inc++;
          if (q.type === 'MCQ') score -= 1;
        }
      }
      byChap.set(q.chapter, ch);
    });

    const attempted = correct + incorrect;
    const acc = attempted ? Math.round((correct / attempted) * 100) : 0;

    $('scoreTotalText').textContent = `${score} / ${maxScore}`;
    $('scoreSubText').textContent = `Accuracy: ${acc}% · Total Time: ${formatDuration(session.elapsedSeconds)} · Mode: ${session.mode.toUpperCase()}`;

    $('reviewMetricCards').innerHTML = `
      <div class="stat-card"><div class="stat-label">Correct (+4)</div><div class="stat-value" style="color:var(--green);">${correct}</div></div>
      <div class="stat-card"><div class="stat-label">Incorrect (-1 / 0)</div><div class="stat-value" style="color:var(--red);">${incorrect}</div></div>
      <div class="stat-card"><div class="stat-label">Unattempted</div><div class="stat-value">${unattempted}</div></div>
      <div class="stat-card"><div class="stat-label">Avg Time / Q</div><div class="stat-value">${Math.round(session.elapsedSeconds / Math.max(1, session.questions.length))}s</div></div>
    `;

    $('btnRetryIncorrect').disabled = incorrect === 0;

    const tbody = $('chapterBreakdownBody');
    tbody.innerHTML = '';
    for (const [chap, stats] of byChap.entries()) {
      const cAcc = stats.att ? `${Math.round((stats.cor / stats.att) * 100)}%` : '—';
      const avgT = `${Math.round(stats.time / stats.total)}s`;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${escapeHtml(chap)}</strong></td>
        <td>${stats.total}</td>
        <td>${stats.att}</td>
        <td style="color:var(--green); font-weight:700;">${stats.cor}</td>
        <td style="color:var(--red); font-weight:700;">${stats.inc}</td>
        <td>${cAcc}</td>
        <td>${avgT}</td>
      `;
      tbody.appendChild(tr);
    }

    renderReviewQuestionList();
  }

  function renderReviewQuestionList() {
    const list = $('reviewQList');
    list.innerHTML = '';

    session.questions.forEach((q, idx) => {
      const st = session.states[idx];
      const ans = (st.response || '').trim();
      const ok = ans ? isAnswerCorrect(q, ans) : false;
      const isBm = !!(progress.bookmarks && progress.bookmarks[q.id]);

      if (reviewFilter === 'INCORRECT' && (!ans || ok)) return;
      if (reviewFilter === 'CORRECT' && (!ans || !ok)) return;
      if (reviewFilter === 'UNATTEMPTED' && ans) return;
      if (reviewFilter === 'BOOKMARKED' && !isBm) return;

      const statusBadge = !ans
        ? '<span class="badge">Unattempted</span>'
        : ok
          ? '<span class="badge badge-green">Correct (+4)</span>'
          : `<span class="badge" style="background:var(--red-soft); color:#fca5a5;">Incorrect (${q.type === 'MCQ' ? '-1' : '0'})</span>`;

      const card = document.createElement('div');
      card.className = 'review-q-card';
      card.innerHTML = `
        <div class="q-header-row" style="margin-bottom:10px;">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <strong>Q.${idx + 1}</strong>
            ${statusBadge}
            <span class="badge badge-blue">${escapeHtml(q.chapter)}</span>
            <span class="badge">${escapeHtml(q.session)}</span>
            <span class="badge">${st.timeSpent}s</span>
          </div>
          <button type="button" class="btn btn-video btn-sm btn-rev-video">▶ Video Solution</button>
        </div>
        <div class="q-image-card ${prefs.darkInvert ? 'dark-invert' : ''}" style="margin-bottom:10px; padding:10px;">
          <img src="${q.image}" alt="${q.id}" loading="lazy" style="max-height:280px;" />
        </div>
        <div style="display:flex; gap:18px; flex-wrap:wrap; font-size:13px;">
          <div>Your Answer: <strong style="font-family:var(--font-mono);">${ans ? escapeHtml(ans) : '—'}</strong></div>
          <div>Correct Answer: <strong style="color:var(--green); font-family:var(--font-mono);">${escapeHtml(q.correctAnswer)}</strong></div>
        </div>
      `;
      card.querySelector('.btn-rev-video').addEventListener('click', () => openReviewVideoModal(q));
      list.appendChild(card);
    });

    if (!list.children.length) {
      list.innerHTML = '<div class="panel" style="color:var(--text-secondary);">No questions match this filter.</div>';
    }
  }

  // Analytics Modal
  function openAnalyticsModal() {
    const container = $('analyticsChapterBars');
    container.innerHTML = '';
    const attempts = progress.attempts || {};
    const statsByChap = new Map();

    for (const q of allQuestions) {
      const s = statsByChap.get(q.chapter) || { total: 0, att: 0, cor: 0 };
      s.total++;
      if (attempts[q.id]) {
        s.att++;
        if (attempts[q.id].correct) s.cor++;
      }
      statsByChap.set(q.chapter, s);
    }

    for (const [chap, s] of statsByChap.entries()) {
      const pct = s.total ? Math.round((s.att / s.total) * 100) : 0;
      const acc = s.att ? `${Math.round((s.cor / s.att) * 100)}% acc` : 'unattempted';
      const row = document.createElement('div');
      row.innerHTML = `
        <div style="display:flex; justify-content:space-between; font-size:12.5px; margin-bottom:4px;">
          <strong>${escapeHtml(chap)}</strong>
          <span style="color:var(--text-secondary); font-family:var(--font-mono);">${s.att}/${s.total} (${s.cor} ✓ · ${acc})</span>
        </div>
        <div class="progress-bar-track"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
      `;
      container.appendChild(row);
    }
    $('analyticsModal').classList.remove('hidden');
  }

  // Event Binding
  function bindEvents() {
    $('btnToggleInvertGlobal').addEventListener('click', () => {
      prefs.darkInvert = !prefs.darkInvert;
      savePrefs();
      applyInvertPref();
      if (!$('reviewView').classList.contains('hidden')) renderReviewQuestionList();
    });

    $('btnSelectAllChapters').addEventListener('click', () => {
      builderState.chapters = new Set(chaptersMeta.map(c => c.name));
      renderChapterGrid();
      updateMatchCount();
    });

    $('btnClearChapters').addEventListener('click', () => {
      builderState.chapters.clear();
      renderChapterGrid();
      updateMatchCount();
    });

    document.querySelectorAll('.preset-row [data-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const list = PRESETS[btn.dataset.preset] || [];
        builderState.chapters = new Set(list);
        renderChapterGrid();
        updateMatchCount();
      });
    });

    $('searchInput').addEventListener('input', (e) => {
      builderState.search = e.target.value;
      updateMatchCount();
    });

    document.querySelectorAll('.mode-card').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-card').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        builderState.mode = btn.dataset.mode;
        $('timerConfigWrap').classList.toggle('hidden', builderState.mode !== 'cbt');
      });
    });

    $('timerConfigWrap').classList.toggle('hidden', builderState.mode !== 'cbt');

    function bindPillGroup(containerId, stateKey, dataAttr) {
      document.querySelectorAll(`#${containerId} .pill`).forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll(`#${containerId} .pill`).forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          builderState[stateKey] = btn.dataset[dataAttr];
          updateMatchCount();
        });
      });
    }

    bindPillGroup('sessionPills', 'session', 'session');
    bindPillGroup('typePills', 'type', 'type');
    bindPillGroup('statusPills', 'status', 'status');

    $('limitSelect').addEventListener('change', (e) => {
      builderState.limit = e.target.value;
      updateMatchCount();
    });
    $('orderSelect').addEventListener('change', (e) => {
      builderState.order = e.target.value;
      updateMatchCount();
    });

    $('btnStartTest').addEventListener('click', () => startNewSession());
    $('btnContinueSession').addEventListener('click', () => resumeSavedSession());

    // MCQ selection
    $('mcqArea').querySelectorAll('.option-card').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!session) return;
        const st = session.states[session.currentIndex];
        st.draft = btn.dataset.opt;
        st.checked = false;
        renderAnswerControls(session.questions[session.currentIndex], st);
      });
    });

    // Numerical input & virtual keypad
    $('numInput').addEventListener('input', (e) => {
      if (!session) return;
      const st = session.states[session.currentIndex];
      st.draft = e.target.value;
      st.checked = false;
    });

    $('numKeypad').querySelectorAll('.num-key').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!session) return;
        const inp = $('numInput');
        const k = btn.dataset.key;
        let v = inp.value || '';
        if (k === 'CLEAR') v = '';
        else if (k === 'BACK') v = v.slice(0, -1);
        else if (k === '-') v = v.startsWith('-') ? v.slice(1) : '-' + v;
        else if (k === '.') { if (!v.includes('.')) v += '.'; }
        else v += k;
        inp.value = v;
        session.states[session.currentIndex].draft = v;
        session.states[session.currentIndex].checked = false;
      });
    });

    // Bottom CBT actions
    $('btnPrevQ').addEventListener('click', () => {
      if (session && session.currentIndex > 0) goToQuestion(session.currentIndex - 1);
    });

    $('btnClearResp').addEventListener('click', () => {
      if (!session) return;
      const st = session.states[session.currentIndex];
      st.draft = '';
      st.response = '';
      st.checked = false;
      st.status = 'not-answered';
      renderAnswerControls(session.questions[session.currentIndex], st);
      renderPalette();
      saveActiveSession();
    });

    $('btnSaveNext').addEventListener('click', () => {
      if (!session) return;
      const q = session.questions[session.currentIndex];
      const st = session.states[session.currentIndex];
      const val = (st.draft || '').trim();
      st.response = val;
      st.status = val ? 'answered' : 'not-answered';
      if (session.mode === 'practice' && val) commitPracticeAttempt(q, st);
      if (session.currentIndex < session.questions.length - 1) {
        goToQuestion(session.currentIndex + 1);
      } else {
        renderPalette();
        saveActiveSession();
      }
    });

    $('btnMarkReview').addEventListener('click', () => {
      if (!session) return;
      const st = session.states[session.currentIndex];
      const val = (st.draft || '').trim();
      st.response = val;
      st.status = val ? 'answered-marked' : 'marked';
      if (session.currentIndex < session.questions.length - 1) {
        goToQuestion(session.currentIndex + 1);
      } else {
        renderPalette();
        saveActiveSession();
      }
    });

    $('btnCheckAnswer').addEventListener('click', () => {
      if (!session || session.mode !== 'practice') return;
      const q = session.questions[session.currentIndex];
      const st = session.states[session.currentIndex];
      const val = (st.draft || '').trim();
      st.response = val;
      st.checked = true;
      if (val) {
        st.status = 'answered';
        commitPracticeAttempt(q, st);
      }
      renderAnswerControls(q, st);
      renderPalette();
      saveActiveSession();
    });

    $('btnToggleBookmark').addEventListener('click', () => {
      if (!session) return;
      const q = session.questions[session.currentIndex];
      progress.bookmarks = progress.bookmarks || {};
      progress.bookmarks[q.id] = !progress.bookmarks[q.id];
      if (!progress.bookmarks[q.id]) delete progress.bookmarks[q.id];
      saveProgress();
      goToQuestion(session.currentIndex);
    });

    // Video pane buttons
    $('btnOpenVideo').addEventListener('click', openVideoPane);
    $('btnFeedbackVideo').addEventListener('click', openVideoPane);
    $('btnCloseVideo').addEventListener('click', closeVideoPane);
    $('btnSeekVideo').addEventListener('click', () => {
      if (!session) return;
      loadVideoIntoPane(session.questions[session.currentIndex]);
    });

    // Submit & exit
    $('btnFinishTest').addEventListener('click', promptSubmitTest);
    $('btnSubmitFromPalette').addEventListener('click', promptSubmitTest);
    $('btnCancelSubmit').addEventListener('click', () => $('submitConfirmModal').classList.add('hidden'));
    $('btnCancelSubmit2').addEventListener('click', () => $('submitConfirmModal').classList.add('hidden'));
    $('btnConfirmSubmit').addEventListener('click', finalizeTest);

    $('btnExitToBuilder').addEventListener('click', () => {
      stopTimer();
      closeVideoPane();
      saveActiveSession();
      $('cbtView').classList.add('hidden');
      $('builderView').classList.remove('hidden');
      renderHeroStats();
      checkSavedSession();
      updateMatchCount();
    });

    // Review screen actions
    $('btnBackToBuilderFromReview').addEventListener('click', () => {
      $('reviewView').classList.add('hidden');
      $('builderView').classList.remove('hidden');
      renderHeroStats();
      checkSavedSession();
      updateMatchCount();
    });

    $('btnRetryIncorrect').addEventListener('click', () => {
      if (!session) return;
      const wrongQs = session.questions.filter((q, idx) => {
        const ans = (session.states[idx].response || '').trim();
        return ans && !isAnswerCorrect(q, ans);
      });
      if (wrongQs.length) startNewSession(wrongQs, 'practice');
    });

    document.querySelectorAll('#reviewFilterPills .pill').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#reviewFilterPills .pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        reviewFilter = btn.dataset.rfilter;
        renderReviewQuestionList();
      });
    });

    // Modals
    $('btnCloseReviewVideo').addEventListener('click', closeReviewVideoModal);
    $('reviewVideoModal').addEventListener('click', (e) => {
      if (e.target === $('reviewVideoModal')) closeReviewVideoModal();
    });

    $('btnOpenAnalytics').addEventListener('click', openAnalyticsModal);
    $('btnCloseAnalytics').addEventListener('click', () => $('analyticsModal').classList.add('hidden'));
    $('analyticsModal').addEventListener('click', (e) => {
      if (e.target === $('analyticsModal')) $('analyticsModal').classList.add('hidden');
    });

    $('btnExportBackup').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jee_pyq_cbt_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    $('inputImportBackup').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (parsed && typeof parsed === 'object') {
          progress = {
            attempts: parsed.attempts || {},
            bookmarks: parsed.bookmarks || {}
          };
          saveProgress();
          renderHeroStats();
          openAnalyticsModal();
          updateMatchCount();
        }
      } catch (err) {
        alert('Invalid backup JSON file.');
      }
      e.target.value = '';
    });

    $('btnResetProgress').addEventListener('click', () => {
      if (!confirm('Reset all local attempt history and bookmarks?')) return;
      progress = { attempts: {}, bookmarks: {} };
      saveProgress();
      localStorage.removeItem(STORAGE_SESSION_KEY);
      renderHeroStats();
      openAnalyticsModal();
      checkSavedSession();
      updateMatchCount();
    });

    // Keyboard shortcuts inside CBT mode
    document.addEventListener('keydown', (e) => {
      if ($('cbtView').classList.contains('hidden')) return;
      if (document.activeElement && document.activeElement.tagName === 'INPUT') {
        if (e.key === 'Enter' && session.mode === 'practice') {
          $('btnCheckAnswer').click();
        }
        return;
      }
      const q = session && session.questions[session.currentIndex];
      if (!q) return;
      if (q.type === 'MCQ') {
        const map = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', 'a': 'A', 'b': 'B', 'c': 'C', 'd': 'D' };
        const opt = map[e.key.toLowerCase()];
        if (opt) {
          const btn = $('mcqArea').querySelector(`[data-opt="${opt}"]`);
          if (btn) btn.click();
        }
      }
      if (e.key === 'ArrowRight') $('btnSaveNext').click();
      else if (e.key === 'ArrowLeft') $('btnPrevQ').click();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
