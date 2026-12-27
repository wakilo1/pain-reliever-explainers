'use strict';
/**
 * Mobile V2 Experience Enhancer (lib/mobile_v2.js).
 * - True edge-to-edge full-screen chalkboard on mobile (iOS + Android)
 * - Theater Fullscreen mode that works even on iOS Safari/Chrome (where requestFullscreen is unavailable)
 * - Native 1:1 responsive MCQ & Simulator layout (2-col scroll in landscape, full-height sheet in portrait)
 * - Touch gestures: swipe left/right on stage for next/prev beat
 */
(function () {
  const root = document.documentElement;
  let theater = false;
  let toastTimer = null;

  function isMobileViewport() {
    const w = window.innerWidth, h = window.innerHeight;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return coarse || Math.min(w, h) <= 560 || w <= 860;
  }

  function showToast(msg) {
    let el = document.getElementById('mToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mToast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2100);
  }

  function updateLayoutClasses() {
    const mob = isMobileViewport();
    const landscape = window.innerWidth > window.innerHeight;
    root.classList.toggle('m-v2-mobile', mob);
    root.classList.toggle('m-landscape', mob && landscape);
    root.classList.toggle('m-portrait', mob && !landscape);

    if (!mob) {
      root.classList.remove('m-theater', 'm-screen-open', 'm-band-open');
      return;
    }

    // Recompute --k for edge-to-edge mobile fit (no wasted vertical bar gap in landscape!)
    const sw = 1600, sh = 900;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const bar = document.getElementById('bar');
    const barH = (bar && !theater) ? Math.max(46, Math.round(bar.getBoundingClientRect().height || 52)) : 0;
    root.style.setProperty('--m-bar-h', barH + 'px');

    let k;
    if (landscape) {
      // Fill 100% of available height (or width if ultra-tall landscape)
      const availH = theater ? vh : Math.max(240, vh - barH);
      k = Math.min(vw / sw, availH / sh);
    } else {
      // Portrait: edge-to-edge full width
      k = vw / sw;
    }
    root.style.setProperty('--k', k.toFixed(5));

    // Sync open card state (.card.screen or .card.band)
    syncQuizState();
  }

  function syncQuizState() {
    if (!root.classList.contains('m-v2-mobile')) return;
    const ui = document.getElementById('ui');
    if (!ui) return;
    const hasScreen = !!ui.querySelector('.card.screen');
    const hasBand = !hasScreen && !!ui.querySelector('.card.band');
    root.classList.toggle('m-screen-open', hasScreen);
    root.classList.toggle('m-band-open', hasBand);

    // Detach #ui & #bar from #frame's CSS transform stacking context when needed
    const frame = document.getElementById('frame');
    if (!frame) return;

    const bar = document.getElementById('bar');
    if (bar && bar.parentElement !== document.body) {
      document.body.appendChild(bar);
    }

    if (hasScreen || (hasBand && root.classList.contains('m-portrait'))) {
      if (ui.parentElement !== document.body) document.body.appendChild(ui);
    } else {
      if (ui.parentElement !== frame) frame.appendChild(ui);
    }
  }

  function toggleMobileFullscreen() {
    const docEl = document.documentElement;
    const canNativeFS = !!(docEl.requestFullscreen || docEl.webkitRequestFullscreen);

    if (canNativeFS && !document.fullscreenElement && !document.webkitFullscreenElement) {
      const req = docEl.requestFullscreen ? docEl.requestFullscreen() : docEl.webkitRequestFullscreen();
      Promise.resolve(req).catch(() => {});
      theater = true;
      root.classList.add('m-theater');
      updateLayoutClasses();
      showToast('Plein écran activé');
      return;
    }

    if (document.fullscreenElement || document.webkitFullscreenElement) {
      const ex = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen?.();
      Promise.resolve(ex).catch(() => {});
      theater = false;
      root.classList.remove('m-theater');
      updateLayoutClasses();
      return;
    }

    // iOS Safari / Chrome fallback: True Theater Mode + scroll-hide URL bar hint
    theater = !theater;
    root.classList.toggle('m-theater', theater);
    try { window.scrollTo(0, 1); } catch (_) {}
    updateLayoutClasses();
    if (theater) {
      showToast('Mode Plein Écran · Touchez « Barre » pour afficher les contrôles');
    }
  }

  function mountControls() {
    const bar = document.getElementById('bar');
    if (!bar || document.getElementById('mFullBtn')) return;

    // Add universal Mobile Fullscreen / Theater button right inside #bar
    const btn = document.createElement('button');
    btn.id = 'mFullBtn';
    btn.type = 'button';
    btn.className = 'icon';
    btn.title = 'Plein écran mobile';
    btn.setAttribute('aria-label', 'Plein écran mobile');
    btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 9V4h5v2H6v3H4zm14-3h-3V4h5v5h-2V6zM6 15v3h3v2H4v-5h2zm12 3v-3h2v5h-5v-2h3z"/></svg>';
    btn.onclick = toggleMobileFullscreen;
    bar.appendChild(btn);

    // Floating wake pill when Theater mode hides the bar
    const wake = document.createElement('button');
    wake.id = 'mWakePill';
    wake.type = 'button';
    wake.textContent = '⌃ Barre';
    wake.onclick = () => {
      theater = false;
      root.classList.remove('m-theater');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      updateLayoutClasses();
    };
    document.body.appendChild(wake);
  }

  function mountSwipeGestures() {
    let sx = 0, sy = 0, st = 0;
    document.addEventListener('touchstart', (e) => {
      if (!root.classList.contains('m-v2-mobile')) return;
      if (root.classList.contains('m-screen-open') || root.classList.contains('m-band-open')) return;
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      st = Date.now();
    }, { passive: true });

    document.addEventListener('touchend', (e) => {
      if (!st || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      const dt = Date.now() - st;
      st = 0;
      if (dt > 500 || Math.abs(dx) < 58 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (typeof P === 'undefined' || typeof BEATS === 'undefined' || typeof start !== 'function') return;
      if (dx < 0 && P.i + 1 < BEATS.length) {
        start(P.i + 1, P.playing);
        showToast(`Étape ${P.i + 1} / ${BEATS.length}`);
      } else if (dx > 0 && P.i > 0) {
        start(P.i - 1, P.playing);
        showToast(`Étape ${P.i + 1} / ${BEATS.length}`);
      }
    }, { passive: true });
  }

  function init() {
    mountControls();
    mountSwipeGestures();

    // Observe #ui for quiz/simulator cards appearing or disappearing
    const ui = document.getElementById('ui');
    if (ui) {
      const obs = new MutationObserver(() => {
        syncQuizState();
        // Re-run layout right after card mounts
        requestAnimationFrame(updateLayoutClasses);
      });
      obs.observe(ui, { childList: true, subtree: true });
    }

    // Run after engine's own fit() on resize/orientationchange
    const onResize = () => {
      setTimeout(updateLayoutClasses, 20);
      setTimeout(updateLayoutClasses, 140);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    document.addEventListener('fullscreenchange', onResize);

    // Initial sync
    setTimeout(updateLayoutClasses, 40);
    setTimeout(updateLayoutClasses, 250);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
