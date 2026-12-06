/**
 * SSR Bullion — workflow screen motion.
 * Wraps a few app.js actions (without changing what they do) so their result is shown:
 * allocated vault seats cascade into place after auto-allocate / apply recommendation.
 */
(function () {
  'use strict';

  function cascadeAllocated() {
    const M = window.SSRMotion;
    if (!M) return;
    requestAnimationFrame(() => {
      const view = document.getElementById('view-receive');
      if (!view) return;
      M.cascade(view.querySelectorAll('.seat-pill.seat-selected, .tray-seat-tile.has-allocation'), { stagger: 0.008, y: 6 });
    });
  }

  function wrap(name, after) {
    const original = window[name];
    if (typeof original !== 'function' || original.__ssrWrapped) return;
    const wrapped = function () {
      const result = original.apply(this, arguments);
      if (result && typeof result.then === 'function') result.then(after, () => {});
      else after();
      return result;
    };
    wrapped.__ssrWrapped = true;
    window[name] = wrapped;
  }

  function init() {
    wrap('autoAllocateRequiredPieces', cascadeAllocated);
    wrap('applyRecommendation', cascadeAllocated);
    wrap('allocateNeededToCurrentTray', cascadeAllocated);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
