'use strict';
/**
 * PEBC Question Bank Bridge for Papermorph lessons.
 * - Renders real curated bank items from window.PEBC_ITEMS (preserving id + content_hash).
 * - Streams pre-rendered GCS French audio (question stem, per-option rationales, key points).
 * - Never locks options after answering: click any option anytime to inspect & listen.
 * - Supports Auto-read toggle and Court (short) vs Complet (Vrai + Faux full chain) toggle.
 */
(function () {
  const STORE_KEY = 'pebc_lesson_bank_progress_v1';
  const AUTO_KEY  = 'pebc_q_audio_auto_v1';
  const MODE_KEY  = 'pebc_q_explain_mode_v1'; // 'short' | 'full'
  const DEFAULT_AUDIO_BASE = 'https://storage.googleapis.com/pebc-studio-audio/real_exams_fr_v2';

  function loadProgress() {
    try { return JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}'); }
    catch (_) { return {}; }
  }

  function getAutoRead() {
    try {
      const v = window.localStorage.getItem(AUTO_KEY);
      return v === null ? true : v === '1';
    } catch (_) { return true; }
  }
  function setAutoRead(v) {
    try { window.localStorage.setItem(AUTO_KEY, v ? '1' : '0'); } catch (_) {}
  }

  function getExplainMode() {
    try {
      const v = window.localStorage.getItem(MODE_KEY);
      return v === 'full' ? 'full' : 'short';
    } catch (_) { return 'short'; }
  }
  function setExplainMode(m) {
    try { window.localStorage.setItem(MODE_KEY, m === 'full' ? 'full' : 'short'); } catch (_) {}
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

  // Shared single audio channel for bank questions (stops cleanly on navigation/next)
  let activeAudio = null;
  let activeToken = 0;
  let onTrackChange = null;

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
    if (activeAudio) {
      try { activeAudio.pause(); activeAudio.src = ''; } catch (_) {}
      activeAudio = null;
    }
    if (onTrackChange) onTrackChange(null);
  }

  function playQueue(tracks, cb) {
    stopBankAudio();
    const myToken = activeToken;
    onTrackChange = cb || null;
    if (!tracks || !tracks.length) return;

    let idx = 0;
    const playNext = () => {
      if (myToken !== activeToken || idx >= tracks.length) {
        if (myToken === activeToken && onTrackChange) onTrackChange(null);
        return;
      }
      const tr = tracks[idx++];
      if (!tr || !tr.url) { playNext(); return; }
      const a = new Audio(tr.url);
      a.playbackRate = currentPlayerRate();
      a.volume = currentPlayerVolume();
      activeAudio = a;
      if (onTrackChange) onTrackChange(tr.tag);

      const syncRate = setInterval(() => {
        if (myToken !== activeToken || activeAudio !== a) { clearInterval(syncRate); return; }
        const r = currentPlayerRate();
        if (Math.abs(a.playbackRate - r) > 0.01) a.playbackRate = r;
        const vol = currentPlayerVolume();
        if (Math.abs(a.volume - vol) > 0.01) a.volume = vol;
      }, 300);

      a.onended = () => { clearInterval(syncRate); playNext(); };
      a.onerror = () => { clearInterval(syncRate); playNext(); };
      a.play().catch(() => {
        clearInterval(syncRate);
        if (myToken === activeToken && onTrackChange) onTrackChange(null);
      });
    };
    playNext();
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
        let resolved = false;
        let selectedIdx = -1;
        let currentTag = null;
        let mode = getExplainMode(); // 'short' | 'full'
        let auto = getAutoRead();

        // Build audio toolbar buttons (using crisp universal ▶ / ❚❚ symbols — never missing emoji glyphs)
        const btnStem = h('button', 'pebc-chip', '▶ Question');
        const btnAuto = h('button', 'pebc-chip' + (auto ? ' on' : ''), auto ? 'Auto : ON' : 'Auto : OFF');
        const btnMode = h('button', 'pebc-chip' + (mode === 'full' ? ' on' : ''), mode === 'full' ? 'Mode : Complet (Vrai + Faux)' : 'Mode : Court');
        btnStem.type = btnAuto.type = btnMode.type = 'button';

        controlsSlot.replaceChildren();
        if (hasAudio) controlsSlot.append(btnStem, btnAuto);
        controlsSlot.append(btnMode);

        // Option buttons (NEVER disabled after answering so user can freely inspect/listen to any option!)
        const optsWrap = h('div', 'opts pebc-opts');
        const bs = item.options.map((txt, i) => {
          const lbl = item.labels[i] || String.fromCharCode(65 + i);
          const spk = h('span', 'pebc-opt-spk', hasAudio ? '▶' : '');
          const b = h('button', 'opt pebc-opt', [
            kbd(String(i + 1)),
            h('span', 'pebc-opt-txt', lbl + ') ' + txt),
            spk,
          ]);
          b.type = 'button';
          optsWrap.appendChild(b);
          return b;
        });

        // Dedicated explanation & rationale inspector panel (always live, switches cleanly on click!)
        const expWrap = h('div', 'pebc-exp-wrap');
        expWrap.hidden = true;
        body.append(optsWrap, expWrap);

        // Cleanup audio automatically if card is removed from DOM (beat change / next question)
        const obs = new MutationObserver(() => {
          if (!body.isConnected) {
            stopBankAudio();
            obs.disconnect();
          }
        });
        obs.observe(document.body, { childList: true, subtree: true });

        function updateSpeakingUI(tag) {
          currentTag = tag;
          btnStem.textContent = tag === 'stem' ? '❚❚ Question' : '▶ Question';
          btnStem.classList.toggle('playing', tag === 'stem');
          bs.forEach((b, idx) => {
            const on = tag === 'opt-' + idx;
            b.classList.toggle('speaking', on);
            const sp = b.querySelector('.pebc-opt-spk');
            if (sp && hasAudio) sp.textContent = on ? '❚❚' : '▶';
          });
          expWrap.querySelectorAll('[data-audio-tag]').forEach((el) => {
            el.classList.toggle('speaking', el.getAttribute('data-audio-tag') === tag);
          });
        }

        function playStem() {
          const url = stemUrl(item);
          if (!url) return;
          if (currentTag === 'stem') { stopBankAudio(); return; }
          playQueue([{ url, tag: 'stem' }], updateSpeakingUI);
        }

        function playSingleOption(idx) {
          const url = optUrl(item, idx);
          if (!url) return;
          if (currentTag === 'opt-' + idx) { stopBankAudio(); return; }
          playQueue([{ url, tag: 'opt-' + idx }], updateSpeakingUI);
        }

        function playFullChain(startIdx) {
          if (!hasAudio) return;
          if (currentTag && currentTag.startsWith('opt-')) {
            // If clicking a specific option in full mode, start with it or toggle
          }
          // Order: Right option first (why it is true), then each wrong option (why it is false)
          const order = [item.right];
          for (let i = 0; i < item.options.length; i++) {
            if (i !== item.right) order.push(i);
          }
          // If user explicitly clicked a wrong option before resolving, read that one first then the rest
          if (typeof startIdx === 'number' && startIdx !== item.right && !resolved) {
            const idxPos = order.indexOf(startIdx);
            if (idxPos > 0) { order.splice(idxPos, 1); order.unshift(startIdx); }
          }
          const q = order.map((idx) => ({ url: optUrl(item, idx), tag: 'opt-' + idx }));
          playQueue(q, updateSpeakingUI);
        }

        function playKeyPoint() {
          const url = keyPointUrl(item);
          if (!url) return;
          if (currentTag === 'kp') { stopBankAudio(); return; }
          playQueue([{ url, tag: 'kp' }], updateSpeakingUI);
        }

        function renderExplanation(focusIdx) {
          if (focusIdx < 0) { expWrap.hidden = true; return; }
          expWrap.hidden = false;
          expWrap.replaceChildren();

          const isRight = focusIdx === item.right;
          const lbl = item.labels[focusIdx] || String.fromCharCode(65 + focusIdx);

          if (mode === 'short') {
            // Compact short explanation of the clicked option + quick action buttons
            const header = h('div', 'pebc-exp-head', [
              h('span', 'pebc-exp-badge ' + (isRight ? 'ok' : 'no'), (isRight ? '✓ Vrai · ' : '✗ Faux · ') + lbl),
              h('span', 'pebc-exp-hint', 'Cliquez sur une autre option pour comparer'),
            ]);
            const txt = h('p', 'pebc-exp-text', shortTexts[focusIdx] || fullTexts[focusIdx]);
            const actions = h('div', 'pebc-exp-acts');
            if (hasAudio) {
              const bListen = h('button', 'pebc-mini-btn', '▶ Écouter ' + lbl);
              bListen.type = 'button';
              bListen.setAttribute('data-audio-tag', 'opt-' + focusIdx);
              bListen.onclick = () => playSingleOption(focusIdx);
              actions.appendChild(bListen);
            }
            const bExpand = h('button', 'pebc-mini-btn', 'Lire tout (Vrai + Faux)');
            bExpand.type = 'button';
            bExpand.onclick = () => {
              mode = 'full';
              setExplainMode('full');
              btnMode.textContent = 'Mode : Complet (Vrai + Faux)';
              btnMode.classList.add('on');
              renderExplanation(focusIdx);
              if (auto && hasAudio) playFullChain(focusIdx);
            };
            actions.appendChild(bExpand);

            if (hasAudio && item.key_points && item.key_points.length) {
              const bKp = h('button', 'pebc-mini-btn gold', '★ Audio point clé');
              bKp.type = 'button';
              bKp.setAttribute('data-audio-tag', 'kp');
              bKp.onclick = playKeyPoint;
              actions.appendChild(bKp);
            }
            expWrap.append(header, txt, actions);
          } else {
            // FULL mode: Why the right answer is true AND why every wrong option is false
            const header = h('div', 'pebc-exp-head', [
              h('span', 'pebc-exp-badge ok', 'Explication complète · Vrai & Faux'),
            ]);
            const actions = h('div', 'pebc-exp-acts');
            if (hasAudio) {
              const bChain = h('button', 'pebc-mini-btn', '▶ Tout écouter (Vrai + Faux)');
              bChain.type = 'button';
              bChain.onclick = () => playFullChain(item.right);
              actions.appendChild(bChain);

              if (item.key_points && item.key_points.length) {
                const bKp = h('button', 'pebc-mini-btn gold', '★ Audio point clé');
                bKp.type = 'button';
                bKp.setAttribute('data-audio-tag', 'kp');
                bKp.onclick = playKeyPoint;
                actions.appendChild(bKp);
              }
            }
            const bShort = h('button', 'pebc-mini-btn', 'Vue courte');
            bShort.type = 'button';
            bShort.onclick = () => {
              mode = 'short';
              setExplainMode('short');
              btnMode.textContent = 'Mode : Court';
              btnMode.classList.remove('on');
              renderExplanation(focusIdx);
            };
            actions.appendChild(bShort);
            header.appendChild(actions);

            const list = h('div', 'pebc-exp-list');
            // Put right option first, then wrong options in order
            const order = [item.right];
            for (let i = 0; i < item.options.length; i++) {
              if (i !== item.right) order.push(i);
            }
            order.forEach((idx) => {
              const rOk = idx === item.right;
              const oLbl = item.labels[idx] || String.fromCharCode(65 + idx);
              const row = h('button', 'pebc-exp-row ' + (rOk ? 'ok' : 'no') + (idx === focusIdx ? ' focus' : ''), [
                h('span', 'pebc-row-tag', (rOk ? '✓ ' : '✗ ') + oLbl),
                h('span', 'pebc-row-body', fullTexts[idx]),
                h('span', 'pebc-row-spk', hasAudio ? '▶' : ''),
              ]);
              row.type = 'button';
              row.setAttribute('data-audio-tag', 'opt-' + idx);
              row.onclick = () => {
                selectedIdx = idx;
                bs.forEach((b, j) => b.classList.toggle('inspecting', j === idx));
                playSingleOption(idx);
              };
              list.appendChild(row);
            });
            expWrap.append(header, list);
          }
          updateSpeakingUI(currentTag);
        }

        function handleOptionClick(idx) {
          selectedIdx = idx;
          const isRight = idx === item.right;

          if (!recorded) {
            saveRecord(item, idx, isRight);
            recorded = true;
          }

          bs.forEach((b, j) => b.classList.toggle('inspecting', j === idx));

          if (!resolved) {
            if (isRight) {
              bs[idx].classList.add('good');
              onRight?.();
              api.grade(true, '');
              resolved = true;
            } else {
              bs[idx].classList.add('bad');
              api.grade(false, '');
            }
          } else {
            // Already resolved: still highlight whether the inspected option is right or wrong!
            bs[idx].classList.add(isRight ? 'good' : 'bad');
          }

          renderExplanation(idx);

          if (hasAudio) {
            if (mode === 'full' && auto && isRight) {
              playFullChain(idx);
            } else if (auto || resolved) {
              playSingleOption(idx);
            }
          }
        }

        bs.forEach((b, i) => {
          b.onclick = () => handleOptionClick(i);
        });

        btnStem.onclick = playStem;
        btnAuto.onclick = () => {
          auto = !auto;
          setAutoRead(auto);
          btnAuto.textContent = auto ? 'Auto : ON' : 'Auto : OFF';
          btnAuto.classList.toggle('on', auto);
          if (!auto) stopBankAudio();
        };
        btnMode.onclick = () => {
          mode = mode === 'full' ? 'short' : 'full';
          setExplainMode(mode);
          btnMode.textContent = mode === 'full' ? 'Mode : Complet (Vrai + Faux)' : 'Mode : Court';
          btnMode.classList.toggle('on', mode === 'full');
          if (selectedIdx >= 0) {
            renderExplanation(selectedIdx);
            if (mode === 'full' && auto && hasAudio) playFullChain(selectedIdx);
          }
        };

        // Auto-read stem when the card mounts
        if (hasAudio && auto) {
          setTimeout(() => {
            if (body.isConnected && selectedIdx < 0) playStem();
          }, 180);
        }

        return {
          reveal() {
            bs[item.right].classList.add('good');
            selectedIdx = item.right;
            resolved = true;
            onRight?.();
            renderExplanation(item.right);
            if (hasAudio && auto) {
              if (mode === 'full') playFullChain(item.right);
              else playSingleOption(item.right);
            }
            return shortTexts[item.right];
          },
          // Intentionally keep all option buttons UNLOCKED so learner can click any option to view/hear its rationale!
          lock() {
            resolved = true;
          },
          key(e) {
            const idx = +e.key - 1;
            if (idx >= 0 && idx < bs.length) {
              bs[idx].click();
              return true;
            }
            return false;
          },
        };
      },
    };
  };
})();
