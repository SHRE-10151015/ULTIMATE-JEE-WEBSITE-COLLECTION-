/* =========================================================
   JEE SUITE NAV — Universal Studio Switcher Overlay
   Works identically from /, /maths.html, /hwt/, /chem/, /qrp/, /adv/
   ========================================================= */
(() => {
  'use strict';

  const path = (location.pathname || '/').replace(/\\/g, '/').toLowerCase();
  const inSub = /\/(hwt|chem|qrp|adv)\//.test(path);
  const root = inSub ? '../' : '';

  let curId = 'hub';
  if (path.includes('/hwt/')) curId = 'hwt';
  else if (path.includes('/chem/')) curId = 'chem';
  else if (path.includes('/qrp/')) curId = 'qrp';
  else if (path.includes('/adv/')) curId = 'adv';
  else if (path.includes('maths.html')) curId = 'maths';

  // Don't float the dock on the Hub itself (Hub already displays all 5 studios front-and-center)
  const showFloatingBtn = curId !== 'hub';

  const STUDIOS = [
    { id: 'hub',   key: '0', name: 'JEE COMMAND HUB',         sub: 'Overview · Live stats · All 5 studios', href: root + 'index.html',     count: '5,590 Qs', color: '#e4e4e7' },
    { id: 'maths', key: '1', name: 'MATHS TOP PYQ',           sub: '2022–2024 · Neha Mam video solutions',  href: root + 'maths.html',     count: '643 Qs',   color: '#8b5cf6' },
    { id: 'hwt',   key: '2', name: 'HIGH WEIGHTAGE NON-PYQs', sub: '20 Maths Tests · Written solutions',    href: root + 'hwt/index.html', count: '500 Qs',   color: '#e0431d' },
    { id: 'chem',  key: '3', name: 'CHEMGRAM',                sub: 'HWT + PYQs · FSRS For You engine',      href: root + 'chem/index.html',count: '1,732 Qs', color: '#ff3040' },
    { id: 'qrp',   key: '4', name: 'QRP STUDIO',              sub: 'Pinterest Masonry · 36 Ranker Sets',    href: root + 'qrp/index.html', count: '2,340 Qs', color: '#e60023' },
    { id: 'adv',   key: '5', name: 'ADVANCED STUDIO',         sub: 'Pixel RPG · Papers 1–6 & Doable',       href: root + 'adv/index.html', count: '375 Qs',   color: '#22c55e' }
  ];

  function go(href) {
    if (typeof window.KC_SKIP === 'function') window.KC_SKIP(href);
    else location.href = href;
  }

  function mount() {
    if (showFloatingBtn) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sn-dock-btn';
      btn.id = 'snDockBtn';
      btn.title = 'Switch Studio (Alt+S or `)';
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg><span>Studios</span><span class="sn-dock-key">Alt+S</span>`;
      btn.onclick = () => openNav();
      document.body.appendChild(btn);
    }

    const bd = document.createElement('div');
    bd.className = 'sn-backdrop hidden';
    bd.id = 'snBackdrop';
    bd.innerHTML = `
      <div class="sn-panel" role="dialog" aria-label="Switch JEE Studio">
        <div class="sn-head">
          <span>SWITCH STUDIO</span>
          <button type="button" class="sn-close" id="snCloseBtn">Esc</button>
        </div>
        <div class="sn-list">
          ${STUDIOS.map((s) => `
            <a class="sn-item ${s.id === curId ? 'active' : ''}" href="${s.href}" data-sn-href="${s.href}" style="--sn-c:${s.color}">
              <div class="sn-left">
                <span class="sn-dot"></span>
                <div>
                  <div class="sn-name">${s.name}</div>
                  <div class="sn-sub">${s.sub}</div>
                </div>
              </div>
              <div class="sn-right">
                <span>${s.count}</span>
                ${s.id === curId ? '<span class="sn-here">HERE</span>' : `<span class="sn-idx">${s.key}</span>`}
              </div>
            </a>`).join('')}
        </div>
        <div class="sn-foot">
          <span>Press 0–5 to jump instantly</span>
          <span>Progress stays synced locally</span>
        </div>
      </div>`;
    document.body.appendChild(bd);

    bd.addEventListener('click', (e) => {
      if (e.target === bd || e.target.id === 'snCloseBtn') { closeNav(); return; }
      const item = e.target.closest('[data-sn-href]');
      if (item) {
        e.preventDefault();
        const href = item.getAttribute('data-sn-href');
        closeNav();
        if (item.classList.contains('active')) return;
        go(href);
      }
    });
  }

  function isOpen() {
    const bd = document.getElementById('snBackdrop');
    return bd && !bd.classList.contains('hidden');
  }
  function openNav() {
    const bd = document.getElementById('snBackdrop');
    if (bd) bd.classList.remove('hidden');
  }
  function closeNav() {
    const bd = document.getElementById('snBackdrop');
    if (bd) bd.classList.add('hidden');
  }

  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if ((e.altKey && e.key.toLowerCase() === 's') || (!typing && !e.ctrlKey && !e.metaKey && e.key === '`')) {
      e.preventDefault();
      if (isOpen()) closeNav(); else openNav();
      return;
    }
    if (!isOpen()) return;
    if (e.key === 'Escape') { closeNav(); return; }
    const hit = STUDIOS.find((s) => s.key === e.key);
    if (hit) {
      e.preventDefault();
      closeNav();
      if (hit.id !== curId) go(hit.href);
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
