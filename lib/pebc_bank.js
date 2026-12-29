'use strict';
(function () {
  const STORE_KEY = 'pebc_lesson_bank_progress_v1';
  const AUTO_KEY  = 'pebc_q_audio_auto_v1';
  const DEPTH_KEY = 'pebc_q_audio_depth_v1';
  const DEFAULT_AUDIO_BASE = 'https://storage.googleapis.com/pebc-studio-audio/real_exams_fr_v2';

  function loadProgress() {
    try { return JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}'); }
    catch (_) { return {}; }
  }
  function getAutoPlay() {
    try { const v = window.localStorage.getItem(AUTO_KEY); return v === null ? true : v === '1'; }
    catch (_) { return true; }
  }
  function setAutoPlay(v) {
    try { window.localStorage.setItem(AUTO_KEY, v ? '1' : '0'); } catch (_) {}
  }
  function getDepth() {
    try { return window.localStorage.getItem(DEPTH_KEY) === 'full' ? 'full' : 'short'; }
    catch (_) { return 'short'; }
  }
  function setDepth(d) {
    try { window.localStorage.setItem(DEPTH_KEY, d === 'full' ? 'full' : 'short'); } catch (_) {}
  }

  function formatExamBadge(rawId) {
    const clean = String(rawId || '').replace(/\.docx/i, '');
    const m = clean.match(/^\d+_([A-Za-zÀ-ÿ]+)\s+(\d{4})#(\d+)$/);
    if (!m) return clean;
    const months = {
      novembre: 'Nov.', mai: 'Mai', mars: 'Mars', juin: 'Juin',
      octobre: 'Oct.', avril: 'Avr.', janvier: 'Janv.', fevrier: 'Févr.', février: 'Févr.'
    };
    const mo = months[m[1].toLowerCase()] || m[1];
    return `${mo} ${m[2]} · Q${m[3]}`;
  }

  function saveRecord(item, selectedIdx, isCorrect) {
    const map = loadProgress();
    if (!map[item.id]) {
      const rec = {
        questionId: item.id,
        contentHash: item.content_hash,
        chapterId: item.chapter_id,
        selectedLabel: item.labels[selectedIdx] || String.fromCharCode(65 + selectedIdx),
        isCorrect: !!isCorrect,
        answeredAt: Date.now(),
        source: 'lesson',
      };
      map[item.id] = rec;
      try { window.localStorage.setItem(STORE_KEY, JSON.stringify(map)); } catch (_) {}
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'pebc:question-answered', record: rec }, '*');
        }
      } catch (_) {}
    }
  }

  let activeToken = 0;
  let activeTag = null;
  let onStateChange = null;
  let onBlockedCb = null;
  let syncTimer = null;

  function getSharedAudio() {
    if (window.__pebcAudio?.el) return window.__pebcAudio.el;
    if (!window.__fallbackBankAudio) {
      const a = new Audio();
      a.crossOrigin = 'anonymous';
      a.playsInline = true;
      window.__fallbackBankAudio = a;
    }
    return window.__fallbackBankAudio;
  }
  function currentPlayerRate() {
    try { if (typeof P !== 'undefined' && P && typeof P.rate === 'number' && P.rate > 0) return P.rate; } catch (_) {}
    return 1;
  }
  function currentPlayerVolume() {
    try { if (window.__pebcAudio?.getVolume) return window.__pebcAudio.getVolume(); } catch (_) {}
    return 1;
  }

  function stopBankAudio() {
    activeToken++;
    activeTag = null;
    if (syncTimer) { clearInterval(syncTimer); syncTimer = null; }
    const a = getSharedAudio();
    try { a.pause(); a.onended = null; a.onerror = null; } catch (_) {}
    if (onStateChange) onStateChange(null);
  }

  function playUrl(url, tag, cb, forceRestart, blockedCb) {
    if (!url) return;
    if (!forceRestart && activeTag === tag) {
      stopBankAudio();
      return;
    }
    stopBankAudio();
    const myToken = activeToken;
    activeTag = tag;
    onStateChange = cb || null;
    onBlockedCb = blockedCb || null;
    if (onBlockedCb) onBlockedCb(false);
    if (onStateChange) onStateChange(tag);

    window.__pebcAudio?.resume?.();
    const a = getSharedAudio();
    a.muted = false;
    a.src = url;
    a.playbackRate = currentPlayerRate();
    a.volume = currentPlayerVolume();

    syncTimer = setInterval(() => {
      if (myToken !== activeToken) { clearInterval(syncTimer); syncTimer = null; return; }
      const r = currentPlayerRate();
      if (Math.abs(a.playbackRate - r) > 0.01) a.playbackRate = r;
      const v = currentPlayerVolume();
      if (Math.abs(a.volume - v) > 0.01) a.volume = v;
    }, 250);

    const done = () => {
      if (syncTimer) { clearInterval(syncTimer); syncTimer = null; }
      if (myToken === activeToken) {
        activeTag = null;
        if (onStateChange) onStateChange(null);
      }
    };
    a.onended = done;
    a.onerror = done;

    const attempt = a.play();
    if (attempt && typeof attempt.catch === 'function') {
      attempt.catch((err) => {
        if (myToken !== activeToken) return;
        if (err && err.name === 'AbortError') {
          a.addEventListener('canplay', () => {
            if (myToken === activeToken) a.play().catch(() => { done(); if (onBlockedCb) onBlockedCb(true); });
          }, { once: true });
        } else {
          done();
          if (onBlockedCb) onBlockedCb(true);
        }
      });
    }
  }

  function stemUrl(item) {
    if (!item.chapter_id || !item.audio_key) return null;
    return `${item.audio_base || DEFAULT_AUDIO_BASE}/${item.chapter_id}/question/${item.audio_key}.m4a`;
  }
  function optUrl(item, idx, depth) {
    if (!item.chapter_id || !item.audio_key) return null;
    const lbl = (item.audio_labels && item.audio_labels[idx]) ||
                (item.labels && item.labels[idx] && item.labels[idx].toLowerCase()) ||
                String.fromCharCode(97 + idx);
    const folder = depth === 'full' ? 'option_full' : 'option';
    return `${item.audio_base || DEFAULT_AUDIO_BASE}/${item.chapter_id}/${folder}/${item.audio_key}/${lbl}.m4a`;
  }
  function keyPointUrl(item) {
    if (!item.chapter_id || !item.audio_key) return null;
    return `${item.audio_base || DEFAULT_AUDIO_BASE}/${item.chapter_id}/key_point/${item.audio_key}.m4a`;
  }

  window.pebcStopAudio = stopBankAudio;

  window.pebcBankStats = function () {
    const items = window.PEBC_ITEMS || {};
    const ids = Object.keys(items);
    const map = loadProgress();
    let answered = 0, correct = 0;
    for (const id of ids) {
      if (map[id]) {
        answered++;
        if (map[id].isCorrect) correct++;
      }
    }
    return { total: ids.length, answered, correct, map };
  };

  window.pebcMcq = function (qid, onRight) {
    const items = window.PEBC_ITEMS || {};
    const item = items[qid];
    if (!item) throw new Error('Unknown PEBC bank item: ' + qid);

    const hasAudio = !!(item.chapter_id && item.audio_key);
    const fullTexts = item.full || item.options.map((_, i) => (i === item.right ? item.yes : (item.no[i] || '')));
    const shortTexts = item.short || fullTexts;

    const metaRow = h('div', 'pebc-meta-row', [
      h('div', 'pebc-meta', [
        h('span', '', '★ Annales BEPC'),
        h('span', 'qid', '· ' + formatExamBadge(item.id)),
      ]),
    ]);
    const controlsSlot = h('div', 'pebc-audio-bar');
    metaRow.appendChild(controlsSlot);

    const stemEl = h('div', 'pebc-stem', item.stem);

    return {
      id: 'bank-' + item.content_hash.slice(0, 10),
      prompt: [metaRow, stemEl],
      build(body, api) {
        stopBankAudio();
        let recorded = false;
        let verified = false;
        let selectedIdx = -1;
        let autoPlay = getAutoPlay();
        let depth = getDepth();

        const btnRecover = h('button', 'audio-recover', '▶ Lancer l’audio');
        btnRecover.type = 'button';
        btnRecover.hidden = true;
        const btnAudio = h('button', 'pebc-chip' + (autoPlay ? ' on' : ''), autoPlay ? 'Audio : ON' : 'Muet');
        const btnReplay = h('button', 'pebc-chip', '▶ Question');
        btnAudio.type = btnReplay.type = 'button';
        btnAudio.setAttribute('aria-pressed', String(autoPlay));

        controlsSlot.replaceChildren();
        if (hasAudio) controlsSlot.append(btnRecover, btnReplay, btnAudio);

        const gridWrap = h('div', 'pebc-workspace split');
        const leftCol  = h('div', 'pebc-col-opts');
        const rightCol = h('div', 'pebc-col-detail');

        const optBtns = item.options.map((txt, i) => {
          const lbl = item.labels[i] || String.fromCharCode(65 + i);
          const b = h('button', 'opt pebc-tile', [
            h('span', 'pebc-tile-key', lbl),
            h('span', 'pebc-tile-txt', txt),
            h('span', 'pebc-tile-mark', ''),
          ]);
          b.type = 'button';
          b.setAttribute('aria-pressed', 'false');
          leftCol.appendChild(b);
          return b;
        });

        const placeholder = h('div', 'pebc-placeholder', [
          h('strong', '', 'Réflexe clinique BEPC'),
          document.createTextNode('Choisissez une option (A–D ou touches 1–4) pour afficher l’explication détaillée, le mode Court / Complet et les points clés à retenir.'),
        ]);

        const ratCard = h('div', 'pebc-detail-card');
        ratCard.setAttribute('aria-live', 'polite');
        ratCard.setAttribute('aria-atomic', 'true');
        ratCard.hidden = true;

        const ratTop = h('div', 'pebc-detail-top');
        const ratVerdict = h('span', 'pebc-verdict', '');
        const segWrap = h('div', 'pebc-seg');
        segWrap.setAttribute('role', 'group');
        segWrap.setAttribute('aria-label', 'Niveau de détail de l’explication');
        const btnShort = h('button', 'pebc-seg-btn' + (depth === 'short' ? ' active' : ''), 'Court');
        const btnFull  = h('button', 'pebc-seg-btn' + (depth === 'full' ? ' active' : ''), 'Complet');
        btnShort.type = btnFull.type = 'button';
        btnShort.setAttribute('aria-pressed', String(depth === 'short'));
        btnFull.setAttribute('aria-pressed', String(depth === 'full'));
        segWrap.append(btnShort, btnFull);
        ratTop.append(ratVerdict, segWrap);

        const ratText = h('p', 'pebc-detail-text', '');
        const ratFoot = h('div', 'pebc-detail-foot');
        const btnRatAudio = h('button', 'pebc-play-btn', '▶ Écouter');
        btnRatAudio.type = 'button';
        const ratHint = h('span', 'pebc-foot-hint', 'Cliquez A–D à gauche pour comparer');
        if (hasAudio) ratFoot.appendChild(btnRatAudio);
        ratFoot.appendChild(ratHint);
        ratCard.append(ratTop, ratText, ratFoot);

        const kpCard = h('div', 'pebc-kp-card');
        kpCard.hidden = true;
        const hasKp = !!(item.key_points && item.key_points.length);
        let btnKpAudio = null;
        if (hasKp) {
          const kpTop = h('div', 'pebc-detail-top');
          const kpTitle = h('span', 'pebc-kp-label', '★ Points clés à retenir (PEBC)');
          kpTop.appendChild(kpTitle);
          if (hasAudio) {
            btnKpAudio = h('button', 'pebc-play-btn kp', '▶ Écouter');
            btnKpAudio.type = 'button';
            btnKpAudio.onclick = () => playUrl(keyPointUrl(item), 'kp', syncPlayingUI, false, setBlocked);
            kpTop.appendChild(btnKpAudio);
          }
          const ul = h('ul', 'pebc-kp-ul');
          item.key_points.forEach((kp) => ul.appendChild(h('li', '', kp)));
          kpCard.append(kpTop, ul);
        }

        rightCol.append(placeholder, ratCard, kpCard);
        gridWrap.append(leftCol, rightCol);
        body.appendChild(gridWrap);

        const obs = new MutationObserver(() => {
          if (!body.isConnected) {
            stopBankAudio();
            obs.disconnect();
          }
        });
        obs.observe(document.body, { childList: true, subtree: true });

        function setBlocked(isBlocked) { btnRecover.hidden = !isBlocked; }
        btnRecover.onclick = () => {
          btnRecover.hidden = true;
          if (verified && selectedIdx >= 0) playSelectedOption(true);
          else playUrl(stemUrl(item), 'stem', syncPlayingUI, true, setBlocked);
        };

        function syncPlayingUI(tag) {
          btnReplay.textContent = tag === 'stem' ? '❚❚ Question' : '▶ Question';
          btnReplay.classList.toggle('playing', tag === 'stem');

          const isOptPlaying = tag === ('opt-' + selectedIdx + '-' + depth);
          btnRatAudio.textContent = isOptPlaying ? '❚❚ Pause' : (depth === 'full' ? '▶ Écouter (Complet)' : '▶ Écouter (Court)');
          btnRatAudio.classList.toggle('playing', isOptPlaying);
          ratCard.classList.toggle('speaking', isOptPlaying);

          if (btnKpAudio) {
            const onKp = tag === 'kp';
            btnKpAudio.textContent = onKp ? '❚❚ Pause' : '▶ Écouter';
            btnKpAudio.classList.toggle('playing', onKp);
            kpCard.classList.toggle('speaking', onKp);
          }
        }

        function renderDetail() {
          if (!verified || selectedIdx < 0) {
            placeholder.hidden = false;
            ratCard.hidden = true;
            kpCard.hidden = true;
            return;
          }
          placeholder.hidden = true;
          ratCard.hidden = false;
          if (hasKp) kpCard.hidden = false;

          const isRight = selectedIdx === item.right;
          const lbl = item.labels[selectedIdx] || String.fromCharCode(65 + selectedIdx);
          const rightLbl = item.labels[item.right] || String.fromCharCode(65 + item.right);

          optBtns.forEach((b, i) => {
            const picked = i === selectedIdx;
            const correct = i === item.right;
            b.setAttribute('aria-pressed', String(picked));
            b.classList.toggle('active', picked);
            b.classList.toggle('is-right', correct);
            b.classList.toggle('is-wrong', picked && !correct);
            const mkEl = b.querySelector('.pebc-tile-mark');
            if (correct) mkEl.textContent = '✓';
            else if (picked) mkEl.textContent = '✗';
            else mkEl.textContent = '';
          });

          ratCard.classList.toggle('ok', isRight);
          ratCard.classList.toggle('no', !isRight);
          ratVerdict.textContent = isRight
            ? `✓ Option ${lbl} — Pourquoi c’est exact`
            : `✗ Option ${lbl} — Pourquoi c’est faux (Exact : ${rightLbl})`;
          ratText.textContent = depth === 'full' ? fullTexts[selectedIdx] : shortTexts[selectedIdx];

          btnShort.classList.toggle('active', depth === 'short');
          btnFull.classList.toggle('active', depth === 'full');
          btnShort.setAttribute('aria-pressed', String(depth === 'short'));
          btnFull.setAttribute('aria-pressed', String(depth === 'full'));
          syncPlayingUI(activeTag);
        }

        function playSelectedOption(forceRestart) {
          if (!hasAudio || selectedIdx < 0) return;
          playUrl(optUrl(item, selectedIdx, depth), 'opt-' + selectedIdx + '-' + depth, syncPlayingUI, forceRestart, setBlocked);
        }

        function handleSelect(idx) {
          selectedIdx = idx;
          const isRight = idx === item.right;

          if (!recorded) {
            saveRecord(item, idx, isRight);
            recorded = true;
          }

          if (!verified) {
            verified = true;
            if (isRight) onRight?.();
            api.grade(isRight, '');
          }

          renderDetail();
          if (hasAudio && autoPlay) playSelectedOption(true);
        }

        optBtns.forEach((b, i) => { b.onclick = () => handleSelect(i); });

        btnShort.onclick = () => {
          if (depth === 'short') return;
          depth = 'short'; setDepth('short'); renderDetail();
          if (hasAudio && autoPlay && selectedIdx >= 0) playSelectedOption(true);
        };
        btnFull.onclick = () => {
          if (depth === 'full') return;
          depth = 'full'; setDepth('full'); renderDetail();
          if (hasAudio && autoPlay && selectedIdx >= 0) playSelectedOption(true);
        };
        btnRatAudio.onclick = () => playSelectedOption(false);
        btnReplay.onclick = () => playUrl(stemUrl(item), 'stem', syncPlayingUI, false, setBlocked);
        btnAudio.onclick = () => {
          autoPlay = !autoPlay;
          setAutoPlay(autoPlay);
          btnAudio.textContent = autoPlay ? 'Audio : ON' : 'Muet';
          btnAudio.classList.toggle('on', autoPlay);
          btnAudio.setAttribute('aria-pressed', String(autoPlay));
          if (!autoPlay) stopBankAudio();
        };

        if (hasAudio && autoPlay) {
          setTimeout(() => {
            if (body.isConnected && !verified) {
              playUrl(stemUrl(item), 'stem', syncPlayingUI, true, setBlocked);
            }
          }, 160);
        }

        return {
          reveal() {
            selectedIdx = item.right;
            verified = true;
            onRight?.();
            renderDetail();
            if (hasAudio && autoPlay) playSelectedOption(true);
            return '';
          },
          lock() {},
          key(e) {
            const k = (e.key || '').toLowerCase();
            let idx = -1;
            if (/^[1-9]$/.test(k)) idx = +k - 1;
            else if (/^[a-d]$/.test(k)) idx = k.charCodeAt(0) - 97;
            if (idx >= 0 && idx < optBtns.length) {
              handleSelect(idx);
              return true;
            }
            return false;
          },
        };
      },
    };
  };
})();
