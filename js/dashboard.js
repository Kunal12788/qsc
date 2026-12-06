/**
 * SSR Bullion — dashboard presentation.
 * Greeting, the compact 3D bar (lazy-loaded, tablet and up), stage markers on the
 * workflow track, empty state, and a gold pulse when a new batch arrives.
 * Numbers themselves are written by app.js (updateDashboardTelemetry / applyAdminMonitorData).
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const num = (el) => (el ? parseFloat(String(el.dataset.v != null ? el.dataset.v : el.textContent).replace(/[^0-9.\-]/g, '')) || 0 : 0);
  let ingot = null;
  let ingotLoading = false;
  let lastTotal = null;

  function greeting() {
    const h = new Date().getHours();
    const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    const nameEl = $('sidebar-user-name');
    const raw = nameEl ? nameEl.textContent.trim() : '';
    const first = raw && !/^(lab operator|signed-in user)$/i.test(raw) ? raw.replace(/@.*/, '').split(/\s+/)[0] : '';
    const g = $('dash-greeting');
    if (g) g.textContent = first ? `${part}, ${first}` : part;
    const d = $('dash-date');
    if (d) d.textContent = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function markTrack() {
    document.querySelectorAll('.dash-track-list > li').forEach((li) => {
      const n = li.querySelector('.dash-stop-num');
      li.setAttribute('data-has', num(n) > 0 ? 'true' : 'false');
    });
    const sync = $('wf-cnt-sync-fail');
    if (sync) sync.setAttribute('data-bad', num(sync) > 0 ? 'true' : 'false');
  }

  function onTotalChange() {
    const el = $('dash-kpi-total-jobs');
    const hero = $('dash-hero');
    const total = num(el);
    if (hero) hero.setAttribute('data-empty', total > 0 ? 'false' : 'true');
    if (lastTotal !== null && total > lastTotal) {
      if (ingot) ingot.pulse();
      if (window.SSRMotion) window.SSRMotion.flash(el);
    }
    lastTotal = total;
  }

  // The 3D bar is decoration: load it only after the page has painted and the browser is idle.
  function whenIdle() {
    return new Promise((resolve) => {
      const go = () => (window.requestIdleCallback ? requestIdleCallback(() => resolve(), { timeout: 1500 }) : setTimeout(resolve, 300));
      if (document.readyState === 'complete') go();
      else window.addEventListener('load', go, { once: true });
    });
  }

  async function mountIngot() {
    const host = $('dash-ingot');
    if (ingot || ingotLoading || !host || !window.matchMedia('(min-width: 768px)').matches) return;
    ingotLoading = true;
    await whenIdle();
    try {
      const mod = await import('./vendor/ingot-scene.min.js');
      ingot = mod.mountIngot(host, { compact: true });
    } catch (e) {
      ingot = null;
    } finally {
      ingotLoading = false;
    }
  }

  function onRoute(e) {
    if (!e.detail || e.detail.route !== 'dashboard') return;
    greeting();
    markTrack();
    onTotalChange();
    mountIngot();
  }

  function init() {
    window.addEventListener('ssr:route', onRoute);
    const watch = (el, fn) => { if (el) new MutationObserver(fn).observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['data-v'] }); };
    watch($('dash-kpi-total-jobs'), onTotalChange);
    document.querySelectorAll('.dash-stop-num, #wf-cnt-sync-fail').forEach((el) => watch(el, markTrack));
    window.addEventListener('resize', () => { if (document.getElementById('view-dashboard') && !document.getElementById('view-dashboard').classList.contains('hidden')) mountIngot(); });
    greeting();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
