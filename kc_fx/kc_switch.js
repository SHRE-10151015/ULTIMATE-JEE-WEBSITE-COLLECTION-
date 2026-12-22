/* =========================================================
   KING CRIMSON — Zero-Text Time-Skip Engine
   Shared across Neha PYQ (/), HWT Maths (/hwt/), CHEMGRAM (/chem/)
   ========================================================= */
(() => {
  'use strict';

  const FLAG = 'kc_time_skip_pending';
  const FRAMES = ['kc_1.jpg', 'kc_2.jpg', 'kc_3.jpg', 'kc_4.jpg'];

  // Detect base URL path to /kc_fx/ cleanly regardless of depth (/, /hwt/, /chem/)
  const scriptEl = document.currentScript || document.querySelector('script[src*="kc_switch.js"]');
  const BASE = scriptEl ? scriptEl.src.replace(/kc_switch\.js(?:\?.*)?$/, '') : 'kc_fx/';

  function pickFrame() {
    try {
      const last = Number(sessionStorage.getItem('kc_last_idx') || -1);
      const next = (last + 1 + Math.floor(Math.random() * (FRAMES.length - 1))) % FRAMES.length;
      sessionStorage.setItem('kc_last_idx', String(next));
      return BASE + FRAMES[next];
    } catch {
      return BASE + FRAMES[0];
    }
  }

  // Synthesized King Crimson time-erase bass drop (no external audio files!)
  function playTimeSkipSfx() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const t = ctx.currentTime;

      // Sub-bass "BWOOOOM" pitch dive
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(160, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 0.62);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, t);
      lp.frequency.exponentialRampToValueAtTime(180, t + 0.62);
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(0.22, t + 0.04);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.66);
      sub.connect(lp); lp.connect(sg); sg.connect(ctx.destination);
      sub.start(t); sub.stop(t + 0.7);

      // Sharp metallic tear / reverse-whoosh burst
      const len = Math.floor(ctx.sampleRate * 0.32);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(i / len, 2.2);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, t);
      bp.frequency.exponentialRampToValueAtTime(2800, t + 0.3);
      bp.Q.value = 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.14, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.33);
      noise.connect(bp); bp.connect(ng); ng.connect(ctx.destination);
      noise.start(t);

      // Clock-snap click
      const click = ctx.createOscillator();
      const cg = ctx.createGain();
      click.type = 'square';
      click.frequency.setValueAtTime(980, t + 0.28);
      click.frequency.exponentialRampToValueAtTime(190, t + 0.34);
      cg.gain.setValueAtTime(0.06, t + 0.28);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      click.connect(cg); cg.connect(ctx.destination);
      click.start(t + 0.28); click.stop(t + 0.36);
    } catch {}
  }

  function buildOverlay(frameUrl, arrive = false) {
    const ov = document.createElement('div');
    ov.className = 'kc-overlay' + (arrive ? ' kc-arrive' : '');
    ov.innerHTML =
      `<div class="kc-frame" style="background-image:url('${frameUrl}')"></div>` +
      [0, 1, 2, 3, 4].map((i) => `<div class="kc-slice s${i}" style="background-image:url('${frameUrl}');background-position:center ${i * 22}%"></div>`).join('') +
      `<div class="kc-vignette"></div>` +
      (arrive ? '' : `<div class="kc-ring"></div>`);
    document.body.appendChild(ov);
    return ov;
  }

  // Trigger time-skip to target URL
  window.KC_SKIP = function (targetUrl) {
    if (!targetUrl) return;
    const frameUrl = pickFrame();
    try {
      sessionStorage.setItem(FLAG, frameUrl);
    } catch {}
    playTimeSkipSfx();
    document.body.classList.add('kc-skipping');
    buildOverlay(frameUrl, false);
    setTimeout(() => { window.location.href = targetUrl; }, 640);
  };

  // Preload one frame silently on idle so the first skip hits with zero delay!
  const preload = () => {
    FRAMES.forEach((f) => { const im = new Image(); im.src = BASE + f; });
  };
  if ('requestIdleCallback' in window) requestIdleCallback(preload, { timeout: 2000 });
  else setTimeout(preload, 1200);

  // Arrival reverse fracture snap on destination page
  try {
    const pendingFrame = sessionStorage.getItem(FLAG);
    if (pendingFrame) {
      sessionStorage.removeItem(FLAG);
      const ov = buildOverlay(pendingFrame, true);
      setTimeout(() => ov.remove(), 660);
    }
  } catch {}
})();
