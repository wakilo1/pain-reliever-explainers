'use strict';
/**
 * PEBC Question Bank Bridge for Papermorph lessons.
 * Mirrors pebc-app's LegacyExamPlayer.tsx UX:
 * - Auto-reads question stem (question/qXXX.m4a) when Audio is ON.
 * - Options NEVER lock after answering: click any option anytime to see its inline
 *   rationale ("Pourquoi c'est exact / faux") and hear its audio (option/qXXX/<label>.m4a).
 * - Compact "Vue concise / Toutes les explications" toggle (just like LegacyExamPlayer).
 * - Shows "Points clés à retenir (PEBC)" with text + "▶ Écouter les points clés" (key_point/qXXX.m4a).
 * - Persists first-attempt answers to localStorage (pebc_lesson_bank_progress_v1) + postMessage.
 */
(function () {
  const STORE_KEY = 'pebc_lesson_bank_progress_v1';
  const AUTO_KEY  = 'pebc_q_audio_auto_v1';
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

  // Single clean audio player synced with Papermorph speed & volume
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

  function playUrl(url, tag, cb) {
    if (!url) return;
    if (activeTag === tag && activeAudio) {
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
  function optUrl(item, idx) {
    if (!item.chapter_id || !item.audio_key) return null;
    const lbl = (item.audio_labels && item.audio_labels[idx]) ||
                (item.labels && item.labels[idx] && item.labels[idx].toLowerCase()) ||
                String.fromCharCode(97 + idx);
    return `${item.audio_base || DEFAULT_AUDIO_BASE}/${item.chapter_id}/option/${item.audio_key}/${lbl}.m4a`;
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
        let showAllRationales = false;
        let autoPlay = getAutoPlay();

        // Clean header controls matching LegacyExamPlayer.tsx
        const btnAudio = h('button', 'pebc-chip' + (autoPlay ? ' on' : ''), autoPlay ? 'Audio : ON' : 'Muet');
        const btnReplay = h('button', 'pebc-chip', '▶ Réécouter');
        const btnToggleAll = h('button', 'pebc-chip', 'Toutes les explications');
        btnAudio.type = btnReplay.type = btnToggleAll.type = 'button';
        btnToggleAll.hidden = true;

        controlsSlot.replaceChildren();
        if (hasAudio) controlsSlot.append(btnAudio, btnReplay);
        controlsSlot.append(btnToggleAll);

        // Vertical option cards with inline rationale directly underneath each option (LegacyExamPlayer style)
        const listWrap = h('div', 'pebc-list');
        const cards = item.options.map((txt, i) => {
          const lbl = item.labels[i] || String.fromCharCode(65 + i);
          const isCorrect = i === item.right;

          const cardEl = h('div', 'pebc-opt-card');
          const btn = h('button', 'opt pebc-opt-btn', [
            h('span', 'pebc-opt-letter', lbl),
            h('span', 'pebc-opt-txt', txt),
            h('span', 'pebc-opt-state', ''),
          ]);
          btn.type = 'button';

          // Inline rationale row directly inside this option's card
          const ratEl = h('div', 'pebc-inline-rat');
          ratEl.hidden = true;
          const ratPrefix = h('strong', '', isCorrect ? 'Pourquoi c’est exact : ' : 'Pourquoi c’est faux : ');
          const ratText = h('span', '', fullTexts[i]);
          const ratBody = h('div', 'pebc-inline-rat-body', [ratPrefix, ratText]);
          ratEl.appendChild(ratBody);

          let ratAudioBtn = null;
          if (hasAudio) {
            ratAudioBtn = h('button', 'pebc-mini-btn', '▶ Écouter');
            ratAudioBtn.type = 'button';
            ratAudioBtn.onclick = (ev) => {
              ev.stopPropagation();
              playUrl(optUrl(item, i), 'opt-' + i, syncPlayingUI);
            };
            ratEl.appendChild(ratAudioBtn);
          }

          cardEl.append(btn, ratEl);
          listWrap.appendChild(cardEl);
          return { cardEl, btn, ratEl, ratAudioBtn, isCorrect, lbl, idx: i };
        });

        // PEBC Key Points box (shown once answered, with text + "▶ Écouter les points clés")
        const kpWrap = h('div', 'pebc-kp-box');
        kpWrap.hidden = true;
        let kpAudioBtn = null;
        if (item.key_points && item.key_points.length) {
          const kpHead = h('div', 'pebc-kp-head', [
            h('span', 'pebc-kp-title', '★ Points clés à retenir (PEBC)'),
          ]);
          if (hasAudio) {
            kpAudioBtn = h('button', 'pebc-mini-btn gold', '▶ Écouter les points clés');
            kpAudioBtn.type = 'button';
            kpAudioBtn.onclick = () => playUrl(keyPointUrl(item), 'kp', syncPlayingUI);
            kpHead.appendChild(kpAudioBtn);
          }
          const ul = h('ul', 'pebc-kp-list');
          item.key_points.forEach((kp) => ul.appendChild(h('li', '', kp)));
          kpWrap.append(kpHead, ul);
        }

        body.append(listWrap, kpWrap);

        // Stop audio automatically when card unmounts (Next question / beat switch)
        const obs = new MutationObserver(() => {
          if (!body.isConnected) {
            stopBankAudio();
            obs.disconnect();
          }
        });
        obs.observe(document.body, { childList: true, subtree: true });

        function syncPlayingUI(tag) {
          btnReplay.textContent = tag === 'stem' ? '❚❚ Lecture...' : '▶ Réécouter';
          btnReplay.classList.toggle('playing', tag === 'stem');
          cards.forEach((c) => {
            const on = tag === 'opt-' + c.idx;
            c.cardEl.classList.toggle('speaking', on);
            if (c.ratAudioBtn) {
              c.ratAudioBtn.textContent = on ? '❚❚ Lecture...' : '▶ Écouter';
              c.ratAudioBtn.classList.toggle('speaking', on);
            }
          });
          if (kpAudioBtn) {
            const on = tag === 'kp';
            kpAudioBtn.textContent = on ? '❚❚ Lecture...' : '▶ Écouter les points clés';
            kpAudioBtn.classList.toggle('speaking', on);
          }
        }

        function refreshUI() {
          cards.forEach((c) => {
            const isPicked = c.idx === selectedIdx;
            c.cardEl.classList.toggle('picked', isPicked);
            c.cardEl.classList.toggle('verified', verified);
            c.cardEl.classList.toggle('right', verified && c.isCorrect);
            c.cardEl.classList.toggle('wrong', verified && isPicked && !c.isCorrect);

            const st = c.btn.querySelector('.pebc-opt-state');
            if (verified && c.isCorrect) st.textContent = '✓';
            else if (verified && isPicked && !c.isCorrect) st.textContent = '✗';
            else st.textContent = '';

            // Exact LegacyExamPlayer rule: show inline rationale for picked option + correct option (or all if toggled)
            c.ratEl.hidden = !(verified && (showAllRationales || isPicked || c.isCorrect));
          });

          btnToggleAll.hidden = !verified;
          btnToggleAll.textContent = showAllRationales ? 'Vue concise' : 'Toutes les explications';
          btnToggleAll.classList.toggle('on', showAllRationales);

          if (item.key_points && item.key_points.length) {
            kpWrap.hidden = !verified;
          }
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
            // Always unlock Next/Continuer cleanly on answer (just like LegacyExamPlayer)
            api.grade(true, '');
          }

          refreshUI();

          // Auto-play THIS clicked option's audio (always on click once verified, or when Audio is ON)
          if (hasAudio && autoPlay) {
            playUrl(optUrl(item, idx), 'opt-' + idx, syncPlayingUI);
          }
        }

        cards.forEach((c) => {
          c.btn.onclick = () => handleSelect(c.idx);
        });

        btnReplay.onclick = () => playUrl(stemUrl(item), 'stem', syncPlayingUI);
        btnAudio.onclick = () => {
          autoPlay = !autoPlay;
          setAutoPlay(autoPlay);
          btnAudio.textContent = autoPlay ? 'Audio : ON' : 'Muet';
          btnAudio.classList.toggle('on', autoPlay);
          if (!autoPlay) stopBankAudio();
        };
        btnToggleAll.onclick = () => {
          showAllRationales = !showAllRationales;
          refreshUI();
        };

        // Auto-read question stem on open
        if (hasAudio && autoPlay) {
          setTimeout(() => {
            if (body.isConnected && !verified) {
              playUrl(stemUrl(item), 'stem', syncPlayingUI);
            }
          }, 180);
        }

        return {
          reveal() {
            selectedIdx = item.right;
            verified = true;
            onRight?.();
            refreshUI();
            if (hasAudio && autoPlay) playUrl(optUrl(item, item.right), 'opt-' + item.right, syncPlayingUI);
            return '';
          },
          // Never disable options so user can click any other option to view & hear its rationale
          lock() {},
          key(e) {
            const idx = +e.key - 1;
            if (idx >= 0 && idx < cards.length) {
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
