/* =========================================================
   FLAGSHIP LIQUID GLASS FX ENGINE
   - Studio-specific ambient wallpaper backdrop + drifting sparks
   - Tactile click spark burst on primary buttons/pins/cards
   - Subtle Apple-style glassy Web Audio micro-haptic ticks
   ========================================================= */
(() => {
  'use strict';

  const path = (location.pathname || '/').replace(/\\/g, '/').toLowerCase();
  let studio = 'hub';
  if (path.includes('/qrp/')) studio = 'qrp';
  else if (path.includes('/adv/')) studio = 'adv';

  document.body.setAttribute('data-fx-studio', studio);

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Mount unique blurred ambient wallpaper backdrop for QRP & ADV
  if (studio === 'qrp' || studio === 'adv') {
    const bg = document.createElement('div');
    bg.className = 'fx-bg-layer';
    bg.setAttribute('aria-hidden', 'true');
    bg.style.backgroundImage = studio === 'qrp'
      ? `url('covers/cover_07.jpg?v=2')`
      : `url('bg_quizrr.jpg')`;
    const tint = document.createElement('div');
    tint.className = 'fx-bg-tint';
    tint.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(tint, document.body.firstChild);
    document.body.insertBefore(bg, document.body.firstChild);
  }

  // 2. Drifting micro-sparks canvas (unique color palette per studio!)
  const PALETTES = {
    hub: ['rgba(196,181,253,0.75)', 'rgba(103,232,249,0.75)', 'rgba(253,164,175,0.7)', 'rgba(255,255,255,0.6)'],
    qrp: ['rgba(230,0,35,0.72)', 'rgba(255,92,114,0.72)', 'rgba(253,224,71,0.55)', 'rgba(255,255,255,0.45)'],
    adv: ['rgba(0,132,214,0.75)', 'rgba(185,200,248,0.78)', 'rgba(56,189,248,0.68)', 'rgba(255,255,255,0.45)']
  };
  const colors = PALETTES[studio] || PALETTES.hub;

  if (!reduced && studio !== 'hub') { // Hub already has its own starlight canvas
    const cv = document.createElement('canvas');
    cv.className = 'fx-flagship-canvas';
    cv.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(cv, document.body.firstChild.nextSibling.nextSibling);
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
      const parts = Array.from({ length: 28 }, (_, i) => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.8 + Math.random() * 1.9,
        vy: 0.22 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        c: colors[i % colors.length]
      }));
      const loop = () => {
        ctx.clearRect(0, 0, W, H);
        for (const p of parts) {
          p.phase += 0.022;
          p.x += Math.sin(p.phase) * 0.35;
          p.y -= p.vy;
          if (p.y < -8) { p.y = H + 8; p.x = Math.random() * W; }
          ctx.fillStyle = p.c;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
  }

  // 3. Subtle glassy Web Audio micro-haptic tick (zero deps, respects audio unlock)
  let actx = null;
  function glassTick(freq = 780) {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t = actx.currentTime;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 1.28, t + 0.045);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.032, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + 0.075);
    } catch {}
  }

  // 4. Tactile radial spark burst
  function sparkBurst(x, y) {
    if (reduced) return;
    for (let i = 0; i < 10; i++) {
      const s = document.createElement('span');
      s.className = 'fx-spark';
      const a = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.4;
      const d = 26 + Math.random() * 44;
      s.style.left = `${x}px`;
      s.style.top = `${y}px`;
      s.style.background = colors[i % colors.length];
      s.style.setProperty('--tx', `${Math.cos(a) * d}px`);
      s.style.setProperty('--ty', `${Math.sin(a) * d}px`);
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 600);
    }
  }

  document.addEventListener('click', (e) => {
    const hit = e.target.closest('.cta-white, .cta-glass, .pf-save-btn, .pm-check-btn, .pf-sets-btn, #btnDoableGauntlet, .btn-check, #btnCheckAns, .pf-pill, .nav-tab, .h-dot');
    if (!hit) return;
    glassTick(studio === 'qrp' ? 840 : (studio === 'adv' ? 680 : 760));
    if (hit.matches('.cta-white, .pf-save-btn, .pm-check-btn, #btnDoableGauntlet, .btn-check, #btnCheckAns')) {
      sparkBurst(e.clientX, e.clientY);
    }
  }, { passive: true });
})();
