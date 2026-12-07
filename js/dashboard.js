/**
 * SSR Bullion — dashboard presentation.
 * Greeting, the intake-activity bar chart (real batch dates; the current or hovered
 * bar is highlighted with a tooltip), stage markers on the workflow track, and the
 * empty state. Numbers themselves are written by app.js.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const num = (el) => (el ? parseFloat(String(el.dataset.v != null ? el.dataset.v : el.textContent).replace(/[^0-9.\-]/g, '')) || 0 : 0);
  let lastTotal = null;
  let batches = [];
  let range = 'week';
  let pinned = -1;     // bar chosen by hover / focus; -1 = current period

  /* ------------------------------------------------------------ Greeting -- */
  function greeting() {
    const h = new Date().getHours();
    const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    const nameEl = $('sidebar-user-name');
    const raw = nameEl ? nameEl.textContent.trim() : '';
    const first = raw && !/^(lab operator|signed-in user|not signed in)$/i.test(raw) ? raw.replace(/@.*/, '').split(/[\s._]+/)[0] : '';
    const g = $('dash-greeting');
    if (g) g.textContent = first ? `${part}, ${first.charAt(0).toUpperCase()}${first.slice(1)}` : part;
    const d = $('dash-date');
    if (d) d.textContent = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }) + '.';
  }

  /* --------------------------------------------------------------- Chart -- */
  function parseDate(v) {
    const s = String(v || '');
    let m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/(\d{2})[-\/.](\d{2})[-\/.](\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
    return null;
  }

  function series() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const dates = batches.map(parseDate).filter(Boolean);
    if (range === 'week') {
      return [...Array(7)].map((_, i) => {
        const day = new Date(today); day.setDate(today.getDate() - (6 - i));
        const count = dates.filter((d) => d.getTime() === day.getTime()).length;
        return {
          label: day.toLocaleDateString('en-IN', { weekday: 'short' }),
          full: day.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }),
          value: count
        };
      });
    }
    return [...Array(12)].map((_, i) => {
      const mo = new Date(today.getFullYear(), today.getMonth() - (11 - i), 1);
      const count = dates.filter((d) => d.getFullYear() === mo.getFullYear() && d.getMonth() === mo.getMonth()).length;
      return {
        label: mo.toLocaleDateString('en-IN', { month: 'short' }),
        full: mo.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
        value: count
      };
    });
  }

  function renderChart() {
    const host = $('dash-chart');
    if (!host) return;
    const data = series();
    const max = Math.max(1, ...data.map((d) => d.value));
    const on = pinned >= 0 && pinned < data.length ? pinned : data.length - 1;
    const sub = $('dash-activity-sub');
    const total = data.reduce((a, d) => a + d.value, 0);
    if (sub) sub.textContent = `${total} batch${total === 1 ? '' : 'es'} received ${range === 'week' ? 'in the last 7 days' : 'in the last 12 months'}`;
    host.setAttribute('aria-label', `Batches received per ${range === 'week' ? 'day' : 'month'}`);
    host.innerHTML = data.map((d, i) => {
      const h = d.value ? Math.max(8, Math.round((d.value / max) * 100)) : 4;
      const tip = `${d.value} batch${d.value === 1 ? '' : 'es'}`;
      return `<button type="button" class="dash-bar" data-i="${i}" data-on="${i === on}" data-zero="${d.value === 0}" aria-label="${d.full}: ${tip}">
        <span class="dash-bar-track"><span class="dash-bar-fill" style="height:${h}%"><span class="dash-bar-tip">${tip}</span></span></span>
        <span class="dash-bar-label">${d.label}</span>
      </button>`;
    }).join('');
  }

  function initChart() {
    const host = $('dash-chart');
    if (!host) return;
    const pick = (e) => {
      const b = e.target.closest('.dash-bar');
      if (!b) return;
      pinned = +b.dataset.i;
      host.querySelectorAll('.dash-bar').forEach((x) => { x.dataset.on = String(+x.dataset.i === pinned); });
    };
    host.addEventListener('pointerover', pick);
    host.addEventListener('focusin', pick);
    host.addEventListener('pointerleave', () => { pinned = -1; renderChart(); });
    document.querySelectorAll('.dash-seg [data-range]').forEach((btn) => {
      btn.addEventListener('click', () => {
        range = btn.dataset.range;
        pinned = -1;
        document.querySelectorAll('.dash-seg [data-range]').forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
        renderChart();
      });
    });
    renderChart();
  }

  /* ------------------------------------------------------- Track + state -- */
  function markTrack() {
    document.querySelectorAll('.dash-track-list > li').forEach((li) => {
      li.setAttribute('data-has', num(li.querySelector('.dash-stop-num')) > 0 ? 'true' : 'false');
    });
    const sync = $('wf-cnt-sync-fail');
    if (sync) sync.setAttribute('data-bad', num(sync) > 0 ? 'true' : 'false');
  }

  function onTotalChange() {
    const el = $('dash-kpi-total-jobs');
    const hero = $('dash-hero');
    const total = num(el);
    if (hero) hero.setAttribute('data-empty', total > 0 ? 'false' : 'true');
    if (lastTotal !== null && total > lastTotal && window.SSRMotion) window.SSRMotion.flash(el);
    lastTotal = total;
  }

  function onRoute(e) {
    if (!e.detail || e.detail.route !== 'dashboard') return;
    greeting();
    markTrack();
    onTotalChange();
    renderChart();
  }

  function init() {
    window.addEventListener('ssr:route', onRoute);
    const watch = (el, fn) => { if (el) new MutationObserver(fn).observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['data-v'] }); };
    watch($('dash-kpi-total-jobs'), onTotalChange);
    document.querySelectorAll('.dash-stop-num, #wf-cnt-sync-fail').forEach((el) => watch(el, markTrack));
    const nameEl = $('sidebar-user-name');
    if (nameEl) watch(nameEl, greeting);
    greeting();
    initChart();
  }

  // app.js passes the batch list whenever the dashboard figures are recalculated.
  window.SSRDashboard = {
    setBatches(list) {
      batches = Array.isArray(list) ? list : [];
      renderChart();
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
