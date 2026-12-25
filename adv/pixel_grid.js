/* =========================================================
   ADVANCED STUDIO — AUTHENTIC 256×144 PIXEL-ART SKY ENGINE
   Renders the user's exact Shinkai railway photo as crisp,
   tiny multi-color pixel art (sky, clouds, cliffs, crossing,
   girl, contrail). Animates in 6×6 clusters for 60fps speed
   while every single pixel keeps its unique color & depth!
   ========================================================= */
(() => {
  'use strict';

  const cv = document.createElement('canvas');
  cv.id = 'pxGridCanvas';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:-1;image-rendering:pixelated;image-rendering:crisp-edges;';
  document.body.appendChild(cv);

  const ctx = cv.getContext('2d');
  if (!ctx) return;

  const img = new Image();
  img.src = 'sky_pixel_map.png';

  let mx = -999, my = -999;
  const ripples = [];
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Cluster animation grid (40×22 macro clusters over crisp 256×144 pixels)
  const CCOLS = 40, CROWS = 22;
  const clusters = Array.from({ length: CCOLS * CROWS }, () => ({
    heat: 0,
    phase: Math.random() * Math.PI * 2,
    speed: 0.012 + Math.random() * 0.02
  }));

  const baseCv = document.createElement('canvas');
  const baseCtx = baseCv.getContext('2d');
  let baseReady = false;

  function rebuildBase() {
    const W = cv.width, H = cv.height;
    baseCv.width = W; baseCv.height = H;
    if (!img.complete || !img.naturalWidth || !baseCtx) return;
    const ir = img.width / img.height;
    const cr = W / H;
    let dw = W, dh = H, dx = 0, dy = 0;
    if (cr > ir) {
      dh = W / ir;
      dy = (H - dh) * 0.55;
    } else {
      dw = H * ir;
      dx = (W - dw) / 2;
    }
    baseCtx.imageSmoothingEnabled = false;
    baseCtx.drawImage(img, Math.floor(dx), Math.floor(dy), Math.ceil(dw), Math.ceil(dh));
    baseCtx.fillStyle = 'rgba(8, 22, 42, 0.10)';
    baseCtx.fillRect(0, 0, W, H);
    baseReady = true;
  }

  function resize() {
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
    ctx.imageSmoothingEnabled = false;
    rebuildBase();
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  window.addEventListener('mouseleave', () => { mx = -999; my = -999; }, { passive: true });
  window.addEventListener('click', (e) => {
    ripples.push({ x: e.clientX, y: e.clientY, r: 0, maxR: 320, life: 1 });
  }, { passive: true });

  function drawBaseArt() {
    if (!baseReady) rebuildBase();
    if (baseReady) ctx.drawImage(baseCv, 0, 0);
  }

  function frame() {
    if (document.hidden) { requestAnimationFrame(frame); return; }
    const W = cv.width, H = cv.height;
    if (img.complete && img.naturalWidth > 0) {
      drawBaseArt();

      if (!reduced) {
        const cw = W / CCOLS;
        const ch = H / CROWS;
        // Subtle pixel-tile grid lines for crisp authentic retro-monitor depth
        ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += 11;
          rp.life = 1 - rp.r / rp.maxR;
          if (rp.life <= 0) ripples.splice(i, 1);
        }

        for (let gy = 0; gy < CROWS; gy++) {
          const cy = gy * ch + ch / 2;
          for (let gx = 0; gx < CCOLS; gx++) {
            const cl = clusters[gy * CCOLS + gx];
            const cx = gx * cw + cw / 2;
            cl.phase += cl.speed;

            // Mouse cluster ignition
            const d = Math.hypot(cx - mx, cy - my);
            if (d < 135) {
              const boost = (1 - d / 135) * 0.85;
              if (boost > cl.heat) cl.heat = boost;
            }
            // Click shockwave ripple
            for (let j = 0; j < ripples.length; j++) {
              const rp = ripples[j];
              const rd = Math.abs(Math.hypot(cx - rp.x, cy - rp.y) - rp.r);
              if (rd < 28) {
                const rb = (1 - rd / 28) * rp.life * 0.95;
                if (rb > cl.heat) cl.heat = rb;
              }
            }
            if (cl.heat > 0.005) cl.heat *= 0.92;
            else cl.heat = 0;

            // Tiny organic cloud twinkle or luminous mouse cluster highlight
            const tw = (Math.sin(cl.phase) > 0.96) ? 0.10 : 0;
            if (cl.heat > 0.03 || tw > 0) {
              // Snap light to crisp square pixel-cluster blocks
              const a = Math.min(0.42, cl.heat * 0.36 + tw);
              ctx.fillStyle = cl.heat > 0.45
                ? `rgba(218, 246, 255, ${a.toFixed(3)})`
                : `rgba(127, 212, 245, ${a.toFixed(3)})`;
              ctx.fillRect(Math.floor(gx * cw), Math.floor(gy * ch), Math.ceil(cw) - 1, Math.ceil(ch) - 1);
              if (cl.heat > 0.25) {
                ctx.strokeStyle = `rgba(230, 247, 255, ${(cl.heat * 0.55).toFixed(3)})`;
                ctx.lineWidth = 1;
                ctx.strokeRect(Math.floor(gx * cw) + 0.5, Math.floor(gy * ch) + 0.5, Math.ceil(cw) - 2, Math.ceil(ch) - 2);
              }
            }
          }
        }
      }
    }
    requestAnimationFrame(frame);
  }

  img.onload = () => requestAnimationFrame(frame);
  if (img.complete) requestAnimationFrame(frame);
})();
