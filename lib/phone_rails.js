'use strict';
/**
 * Phone Landscape Side Thumb Rails (lib/phone_rails.js)
 * Only activates on landscape phones where 19.5:9 screens leave dead space beside the 16:9 stage.
 */
(function () {
  const root = document.documentElement;
  let railsBuilt = false;
  let btnPlay, btnSpeed, btnCC, btnVol, stepPill;

  function isPhoneLandscape() {
    const w = window.innerWidth, h = window.innerHeight;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const wideEnough = (w / Math.max(1, h)) >= 1.85;
    return w > h && h <= 560 && (coarse || w <= 960) && wideEnough;
  }

  function mkBtn(html, label, cls, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pr-btn' + (cls ? ' ' + cls : '');
    b.setAttribute('aria-label', label);
    b.title = label;
    b.innerHTML = html;
    b.onclick = onClick;
    return b;
  }

  function buildRails() {
    if (railsBuilt) return;
    railsBuilt = true;

    const left = document.createElement('div');
    left.id = 'prLeft';
    left.className = 'pr-rail';

    const right = document.createElement('div');
    right.id = 'prRight';
    right.className = 'pr-rail';

    const ICON_PLAY  = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
    const ICON_PAUSE = '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';
    const ICON_PREV  = '<svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/></svg>';
    const ICON_NEXT  = '<svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg>';
    const ICON_REP   = '<svg viewBox="0 0 24 24"><path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/></svg>';
    const ICON_VOL   = '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/></svg>';
    const ICON_MUTE  = '<svg viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>';

    // LEFT THUMB RAIL: Play/Pause, Prev, Replay, Step counter
    btnPlay = mkBtn(ICON_PLAY, 'Lecture / Pause', 'primary', () => {
      document.getElementById('bPlay')?.click();
      setTimeout(syncState, 30);
    });
    const btnPrev = mkBtn(ICON_PREV, 'Étape précédente', '', () => {
      document.getElementById('bBack')?.click();
      setTimeout(syncState, 30);
    });
    const btnRep = mkBtn(ICON_REP, 'Rejouer l’étape', '', () => {
      document.getElementById('bRestart')?.click();
      setTimeout(syncState, 30);
    });
    stepPill = document.createElement('div');
    stepPill.className = 'pr-step-pill';
    stepPill.textContent = '1 / 1';
    left.append(btnPlay, btnPrev, btnRep, stepPill);

    // RIGHT THUMB RAIL: Next, Speed, CC, Mute/Volume
    const btnNext = mkBtn(ICON_NEXT, 'Étape suivante', '', () => {
      if (typeof P !== 'undefined' && typeof BEATS !== 'undefined' && typeof start === 'function') {
        if (P.i + 1 < BEATS.length) start(P.i + 1, P.playing);
      }
      setTimeout(syncState, 30);
    });
    btnSpeed = mkBtn('1×', 'Vitesse', '', () => {
      document.getElementById('bSpeed')?.click();
      setTimeout(syncState, 30);
    });
    btnCC = mkBtn('CC', 'Sous-titres', '', () => {
      document.getElementById('bCC')?.click();
      setTimeout(syncState, 30);
    });
    btnVol = mkBtn(ICON_VOL, 'Audio / Muet', '', () => {
      const volBtn = document.querySelector('#bar .vol button, #bar [id*="Vol"], #bar [aria-label*="Mute"], #bar [aria-label*="Muet"]');
      if (volBtn) volBtn.click();
      setTimeout(syncState, 30);
    });
    right.append(btnNext, btnSpeed, btnCC, btnVol);

    document.body.append(left, right);

    btnPlay._icons = [ICON_PLAY, ICON_PAUSE];
    btnVol._icons = [ICON_VOL, ICON_MUTE];
  }

  function syncState() {
    if (!railsBuilt) return;
    const frame = document.getElementById('frame');
    const playing = frame?.classList.contains('is-playing');
    btnPlay.innerHTML = playing ? btnPlay._icons[1] : btnPlay._icons[0];

    const bSpeed = document.getElementById('bSpeed');
    if (bSpeed) btnSpeed.textContent = bSpeed.textContent || '1×';

    const bCC = document.getElementById('bCC');
    if (bCC) btnCC.classList.toggle('active', bCC.getAttribute('aria-pressed') === 'true');

    const muted = document.querySelector('#bar .vol.muted, #bar .muted') !== null;
    btnVol.innerHTML = muted ? btnVol._icons[1] : btnVol._icons[0];
    btnVol.classList.toggle('muted', muted);

    if (typeof P !== 'undefined' && typeof BEATS !== 'undefined') {
      stepPill.textContent = `${P.i + 1} / ${BEATS.length}`;
    }
  }

  function applyLayout() {
    const on = isPhoneLandscape();
    root.classList.toggle('pr-on', on);
    const frame = document.getElementById('frame');
    const bar = document.getElementById('bar');
    if (!frame || !bar) return;

    if (!on) {
      if (bar.parentElement !== frame) frame.appendChild(bar);
      return;
    }

    buildRails();
    if (bar.parentElement !== document.body) document.body.appendChild(bar);

    // Reserve clean side margin for the thumb rails while maximizing 16:9 height
    const vw = window.innerWidth, vh = window.innerHeight;
    const railReserve = vw <= 780 ? 124 : 144; // ~62-72px each side
    const k = Math.min((vw - railReserve) / 1600, (vh - 16) / 900);
    root.style.setProperty('--k', k.toFixed(5));
    syncState();
  }

  function init() {
    const onResize = () => {
      setTimeout(applyLayout, 25);
      setTimeout(applyLayout, 150);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    setInterval(() => { if (root.classList.contains('pr-on')) syncState(); }, 450);
    setTimeout(applyLayout, 50);
    setTimeout(applyLayout, 260);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
