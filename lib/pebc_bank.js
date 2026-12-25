'use strict';
/**
 * PEBC Question Bank Bridge for Papermorph lessons.
 * - Renders real curated bank items from window.PEBC_ITEMS (preserving id + content_hash).
 * - Persists first-attempt answers to localStorage in pebc-app compatible shape
 *   and notifies parent window via postMessage for future pebc-app integration.
 */
(function () {
  const STORE_KEY = 'pebc_lesson_bank_progress_v1';

  function loadProgress() {
    try {
      return JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}');
    } catch (_) {
      return {};
    }
  }

  function saveRecord(item, selectedIdx, isCorrect) {
    const map = loadProgress();
    // Preserve first attempt for honest exam-bank statistics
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
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(map));
      } catch (_) {}
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'pebc:question-answered', record: rec }, '*');
        }
      } catch (_) {}
    }
  }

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
   * Usage: quiz(SCREEN, [pebcMcq('10_Mai 2016.docx#67')], done, 'Question BEPC')
   */
  window.pebcMcq = function (qid, onRight) {
    const items = window.PEBC_ITEMS || {};
    const item = items[qid];
    if (!item) throw new Error('Unknown PEBC bank item: ' + qid);

    const metaBadge = h('div', 'pebc-meta', [
      h('span', '', '★ Annales BEPC'),
      h('span', 'qid', '· ' + item.id.replace(/\.docx/i, '')),
    ]);
    const stemEl = h('div', 'pebc-stem', item.stem);

    const opts = item.options.map((txt, i) => [
      (item.labels[i] || String.fromCharCode(65 + i)) + ') ' + txt,
    ]);

    const baseChoice = choice(opts, item.right, item.yes, item.no, onRight);

    return {
      id: 'bank-' + item.content_hash.slice(0, 10),
      prompt: [metaBadge, stemEl],
      build(body, api) {
        let recorded = false;
        const wrappedApi = Object.assign({}, api, {
          grade(ok, msg, extra) {
            if (!recorded) {
              // Detect which option button was just clicked
              const btns = Array.from(body.querySelectorAll('button'));
              const clickedIdx = btns.findIndex(
                (b) => b.classList.contains('ok') || b.classList.contains('no') || b.disabled
              );
              saveRecord(item, clickedIdx >= 0 ? clickedIdx : (ok ? item.right : 0), ok);
              recorded = true;
            }
            return api.grade(ok, msg, extra);
          },
        });
        return baseChoice(body, wrappedApi);
      },
    };
  };
})();
