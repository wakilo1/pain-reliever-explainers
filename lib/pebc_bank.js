'use strict';
/**
 * PEBC Question Bank Bridge for Papermorph lessons.
 * - Uses the exact pre-rendered GCS audio structure:
 *     question/qXXX.m4a          (stem)
 *     option/qXXX/<lbl>.m4a      (short explanation audio)
 *     option_full/qXXX/<lbl>.m4a (long explanation audio)
 *     key_point/qXXX.m4a         (PEBC key points audio)
 * - Clean 2-column layout: Left = A/B/C/D options (never locked after answering);
 *   Right = Selected option's Court/Complet explanation + visible PEBC Key Points card.
 * - Persists first-attempt answers to localStorage (pebc_lesson_bank_progress_v1) + postMessage.
 */
(function () {
  const STORE_KEY = 'pebc_lesson_bank_progress_v1';
  const AUTO_KEY  = 'pebc_q_audio_auto_v1';
  const DEPTH_KEY = 'pebc_q_audio_depth_v1'; // 'short' | 'full'
  const DEFAULT_AUDIO_BASE = 'https://storage.googleapis.com/pebc-studio-audio/real_exams_fr_v2';

  function loadProgress() {
    try { return JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}'); }
    catch (_) { return {}; }
  }

  function getAutoPlay() {
    try {
      const v = window.localStorage.getItem(AUTO_KEY);
      return v === null ? true : v === '1';
    } catch (_) { return true; }
  }
  function setAutoPlay(v) {
    try { window.localStorage.setItem(AUTO_KEY, v ? '1' : '0'); } catch (_) {}
  }

  function getDepth() {
    try {
      const v = window.localStorage.getItem(DEPTH_KEY);
      return v === 'full' ? 'full' : 'short';
    } catch (_) { return 'short'; }
  }
  function setDepth(d) {
    try { window.localStorage.setItem(DEPTH_KEY, d === 'full' ? 'full' : 'short'); } catch (_) {}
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

  // Single audio channel synced with Papermorph speed & volume
  let activeAudio = null;
  let activeToken = 0;
  let activeTag = null;
  let onStateChange = null;

  function currentPlayerRate() {
    try {
      if (typeof P !== 'undefined' && P && typeof P.rate === 'number' && P.rate > 0) return P.rate;
    } catch (_) {}
    return 1;
  }

  function currentPlayerVolume() {
    try {
      if (typeof elementVolume === 'function') return elementVolume();
    } catch (_) {}
    return 1;
  }

  function stopBankAudio() {
    activeToken++;
    activeTag = null;
    if (activeAudio) {
      try { activeAudio.pause(); activeAudio.src = ''; } catch (_) {}
      activeAudio = null;
    }
    if (onStateChange) onStateChange(null);
  }

  function playUrl(url, tag, cb, forceRestart) {
    if (!url) return;
    if (!forceRestart && activeTag === tag && activeAudio) {
      stopBankAudio();
      return;
    }
    stopBankAudio();
    const myToken = activeToken;
    activeTag = tag;
    onStateChange = cb || null;
    if (onStateChange) onStateChange(tag);

    const a = new Audio(url);
    a.playbackRate = currentPlayerRate();
    a.volume = currentPlayerVolume();
    activeAudio = a;

    const sync = setInterval(() => {
      if (myToken !== activeToken || activeAudio !== a) { clearInterval(sync); return; }
      const r = currentPlayerRate();
      if (Math.abs(a.playbackRate - r) > 0.01) a.playbackRate = r;
      const v = currentPlayerVolume();
      if (Math.abs(a.volume - v) > 0.01) a.volume = v;
    }, 300);

    const done = () => {
      clearInterval(sync);
      if (myToken === activeToken) {
        activeTag = null;
        activeAudio = null;
        if (onStateChange) onStateChange(null);
      }
    };
    a.onended = done;
    a.onerror = done;
    a.play().catch(done);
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

  /**
   * Build a Papermorph quiz() entry from a real PEBC bank question ID.
   */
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
        h('span', 'qid', '· ' + item.id.replace(/\.docx/i, '')),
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
        let depth = getDepth(); // 'short' | 'full'

        // Header controls: Audio ON/OFF + Replay stem
        const btnAudio = h('button', 'pebc-chip' + (autoPlay ? ' on' : ''), autoPlay ? 'Audio : ON' : 'Muet');
        const btnReplay = h('button', 'pebc-chip', '▶ Question');
        btnAudio.type = btnReplay.type = 'button';

        controlsSlot.replaceChildren();
        if (hasAudio) controlsSlot.append(btnReplay, btnAudio);

        // Clean 2-column workspace: Left = Options (A-D), Right = Selected Option Rationale + Key Points
        const gridWrap = h('div', 'pebc-workspace');
        const leftCol  = h('div', 'pebc-col-opts');
        const rightCol = h('div', 'pebc-col-detail');
        rightCol.hidden = true;

        // Left: Crisp option buttons (NEVER disabled after answering)
        const optBtns = item.options.map((txt, i) => {
          const lbl = item.labels[i] || String.fromCharCode(65 + i);
          const b = h('button', 'opt pebc-tile', [
            h('span', 'pebc-tile-key', lbl),
            h('span', 'pebc-tile-txt', txt),
            h('span', 'pebc-tile-mark', ''),
          ]);
          b.type = 'button';
          leftCol.appendChild(b);
          return b;
        });

        // Right Card 1: Selected Option Explanation (with Court | Complet segmented toggle)
        const ratCard = h('div', 'pebc-detail-card');
        const ratTop = h('div', 'pebc-detail-top');
        const ratVerdict = h('span', 'pebc-verdict', '');
        const segWrap = h('div', 'pebc-seg');
        const btnShort = h('button', 'pebc-seg-btn' + (depth === 'short' ? ' active' : ''), 'Court');
        const btnFull  = h('button', 'pebc-seg-btn' + (depth === 'full' ? ' active' : ''), 'Complet');
        btnShort.type = btnFull.type = 'button';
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

        // Right Card 2: Visible PEBC Key Points + audio button
        const kpCard = h('div', 'pebc-kp-card');
        const hasKp = !!(item.key_points && item.key_points.length);
        let btnKpAudio = null;
        if (hasKp) {
          const kpTop = h('div', 'pebc-detail-top');
          const kpTitle = h('span', 'pebc-kp-label', '★ Points clés à retenir (PEBC)');
          kpTop.appendChild(kpTitle);
          if (hasAudio) {
            btnKpAudio = h('button', 'pebc-play-btn kp', '▶ Écouter');
            btnKpAudio.type = 'button';
            btnKpAudio.onclick = () => playUrl(keyPointUrl(item), 'kp', syncPlayingUI);
            kpTop.appendChild(btnKpAudio);
          }
          const ul = h('ul', 'pebc-kp-ul');
          item.key_points.forEach((kp) => ul.appendChild(h('li', '', kp)));
          kpCard.append(kpTop, ul);
        } else {
          kpCard.hidden = true;
        }

        rightCol.append(ratCard, kpCard);
        gridWrap.append(leftCol, rightCol);
        body.appendChild(gridWrap);

        // Clean up audio automatically when card unmounts
        const obs = new MutationObserver(() => {
          if (!body.isConnected) {
            stopBankAudio();
            obs.disconnect();
          }
        });
        obs.observe(document.body, { childList: true, subtree: true });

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
            rightCol.hidden = true;
            gridWrap.classList.remove('split');
            return;
          }
          rightCol.hidden = false;
          gridWrap.classList.add('split');

          const isRight = selectedIdx === item.right;
          const lbl = item.labels[selectedIdx] || String.fromCharCode(65 + selectedIdx);
          const rightLbl = item.labels[item.right] || String.fromCharCode(65 + item.right);

          // Update left option tile states (all remain clickable!)
          optBtns.forEach((b, i) => {
            const picked = i === selectedIdx;
            const correct = i === item.right;
            b.classList.toggle('active', picked);
            b.classList.toggle('is-right', correct);
            b.classList.toggle('is-wrong', picked && !correct);
            const mkEl = b.querySelector('.pebc-tile-mark');
            if (correct) mkEl.textContent = '✓';
            else if (picked) mkEl.textContent = '✗';
            else mkEl.textContent = '';
          });

          // Update selected option explanation card (ONLY this option!)
          ratCard.classList.toggle('ok', isRight);
          ratCard.classList.toggle('no', !isRight);
          ratVerdict.textContent = isRight
            ? `✓ Option ${lbl} — Pourquoi c’est exact`
            : `✗ Option ${lbl} — Pourquoi c’est faux (Exact : ${rightLbl})`;
          ratText.textContent = depth === 'full' ? fullTexts[selectedIdx] : shortTexts[selectedIdx];

          btnShort.classList.toggle('active', depth === 'short');
          btnFull.classList.toggle('active', depth === 'full');
          syncPlayingUI(activeTag);
        }

        function playSelectedOption(forceRestart) {
          if (!hasAudio || selectedIdx < 0) return;
          playUrl(optUrl(item, selectedIdx, depth), 'opt-' + selectedIdx + '-' + depth, syncPlayingUI, forceRestart);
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
            api.grade(true, '');
          }

          renderDetail();
          if (hasAudio && autoPlay) {
            playSelectedOption(true);
          }
        }

        optBtns.forEach((b, i) => {
          b.onclick = () => handleSelect(i);
        });

        btnShort.onclick = () => {
          if (depth === 'short') return;
          depth = 'short';
          setDepth('short');
          renderDetail();
          if (hasAudio && autoPlay && selectedIdx >= 0) playSelectedOption(true);
        };
        btnFull.onclick = () => {
          if (depth === 'full') return;
          depth = 'full';
          setDepth('full');
          renderDetail();
          if (hasAudio && autoPlay && selectedIdx >= 0) playSelectedOption(true);
        };
        btnRatAudio.onclick = () => playSelectedOption(false);
        btnReplay.onclick = () => playUrl(stemUrl(item), 'stem', syncPlayingUI, false);
        btnAudio.onclick = () => {
          autoPlay = !autoPlay;
          setAutoPlay(autoPlay);
          btnAudio.textContent = autoPlay ? 'Audio : ON' : 'Muet';
          btnAudio.classList.toggle('on', autoPlay);
          if (!autoPlay) stopBankAudio();
        };

        // Auto-read question stem on open
        if (hasAudio && autoPlay) {
          setTimeout(() => {
            if (body.isConnected && !verified) {
              playUrl(stemUrl(item), 'stem', syncPlayingUI, true);
            }
          }, 180);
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
          lock() {}, // Keep options unlocked so user can inspect any option anytime
          key(e) {
            const idx = +e.key - 1;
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
