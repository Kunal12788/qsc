/* Connection popup, shared by the app and the sign-in page.
   The moment the device goes offline a large popup covers the page, so nobody keeps
   working on changes that can't be saved. When the connection returns it turns green,
   reloads the latest data (window.ssrResync, set by the app) and closes by itself. */
(function () {
  'use strict';
  if (window.__ssrNetStatus) return;
  window.__ssrNetStatus = true;

  var BACK_ONLINE_MS = 2500;

  var ICON_OFF =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.8a15 15 0 0 1 4.2-2.6M9.6 5.2A15 15 0 0 1 22 8.8M5 12.4a10 10 0 0 1 4.3-2.3M14.8 10.3A10 10 0 0 1 19 12.4M8.5 15.9a5 5 0 0 1 7 0M12 20h.01M3 3l18 18"/></svg>';
  var ICON_ON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.8a15 15 0 0 1 20 0M5 12.4a10 10 0 0 1 14 0M8.5 15.9a5 5 0 0 1 7 0M12 20h.01"/></svg>';

  var css =
    '.net-pop{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:1.25rem;' +
      'background:rgb(15 23 42 / .55);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);' +
      'font-family:inherit;animation:netFade .2s ease-out}' +
    '.net-pop[hidden]{display:none}' +
    '.net-card{width:min(30rem,100%);padding:2.25rem 2rem 2rem;border-radius:1.75rem;background:#fff;color:#16181d;' +
      'text-align:center;box-shadow:0 40px 80px -24px rgb(15 23 42 / .55);animation:netPop .28s cubic-bezier(.2,.9,.3,1.2)}' +
    '.net-badge{width:6rem;height:6rem;margin:0 auto 1.25rem;border-radius:50%;display:grid;place-items:center;position:relative}' +
    '.net-badge svg{width:3rem;height:3rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '.net-pop--off .net-badge{background:#fde8e8;color:#c42626}' +
    '.net-pop--off .net-badge::after{content:"";position:absolute;inset:-.5rem;border-radius:50%;border:3px solid #c42626;opacity:0;animation:netPulse 1.8s ease-out infinite}' +
    '.net-pop--on .net-badge{background:#e3f4ea;color:#16804a}' +
    '.net-card h2{margin:0 0 .625rem;font-size:1.75rem;line-height:1.2;font-weight:700;letter-spacing:-.01em}' +
    '.net-card p{margin:0 auto;max-width:24rem;font-size:1.0625rem;line-height:1.55;color:#484a52}' +
    '.net-wait{display:inline-flex;align-items:center;gap:.625rem;margin-top:1.5rem;padding:.625rem 1.125rem;border-radius:999px;' +
      'background:#f1f2f4;font-size:.9375rem;font-weight:600;color:#30333a}' +
    '.net-pop--on .net-wait{background:#e3f4ea;color:#12663b}' +
    '.net-spin{width:1rem;height:1rem;border-radius:50%;border:2.5px solid #c9ccd3;border-top-color:#c42626;animation:netSpin .8s linear infinite}' +
    '.net-pop--on .net-spin{display:none}' +
    '@keyframes netFade{from{opacity:0}to{opacity:1}}' +
    '@keyframes netPop{from{opacity:0;transform:scale(.92) translateY(.75rem)}to{opacity:1;transform:none}}' +
    '@keyframes netPulse{0%{transform:scale(.85);opacity:.6}100%{transform:scale(1.25);opacity:0}}' +
    '@keyframes netSpin{to{transform:rotate(360deg)}}' +
    '@media (max-width:480px){.net-card{padding:1.75rem 1.25rem 1.5rem}.net-card h2{font-size:1.5rem}.net-card p{font-size:1rem}}' +
    '@media (prefers-reduced-motion:reduce){.net-pop,.net-card,.net-badge::after,.net-spin{animation:none!important}}';

  var pop, timer = null, lastFocus = null;

  function build() {
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    pop = document.createElement('div');
    pop.id = 'net-status';
    pop.className = 'net-pop';
    pop.hidden = true;
    pop.innerHTML =
      '<div class="net-card" role="alertdialog" aria-modal="true" aria-labelledby="net-title" aria-describedby="net-text" tabindex="-1">' +
        '<div class="net-badge" id="net-icon"></div>' +
        '<h2 id="net-title"></h2>' +
        '<p id="net-text"></p>' +
        '<div class="net-wait" role="status" aria-live="polite"><span class="net-spin" aria-hidden="true"></span><span id="net-wait"></span></div>' +
      '</div>';
    document.body.appendChild(pop);
    // Keep keyboard focus inside the popup while it's open.
    document.addEventListener('focusin', function (e) {
      if (!pop.hidden && !pop.contains(e.target)) pop.querySelector('.net-card').focus();
    });
  }

  function set(state) {
    pop.className = 'net-pop net-pop--' + state;
    var off = state === 'off';
    document.getElementById('net-icon').innerHTML = off ? ICON_OFF : ICON_ON;
    document.getElementById('net-title').textContent = off ? 'No internet connection' : 'Back online';
    document.getElementById('net-text').textContent = off
      ? 'This device has lost its connection. Nothing can be saved or loaded until it’s back. Keep this page open; it will reconnect by itself.'
      : 'The connection is back. Loading the latest data so you can carry on.';
    document.getElementById('net-wait').textContent = off ? 'Waiting for the connection…' : 'Connected';
  }

  function showOffline() {
    clearTimeout(timer);
    if (pop.hidden) lastFocus = document.activeElement;
    set('off');
    pop.hidden = false;
    document.documentElement.classList.add('is-offline');
    pop.querySelector('.net-card').focus();
  }

  function showOnline() {
    if (pop.hidden) return; // was never offline on this page
    clearTimeout(timer);
    set('on');
    document.documentElement.classList.remove('is-offline');
    try {
      if (typeof window.ssrResync === 'function') Promise.resolve(window.ssrResync()).catch(function () {});
    } catch (e) { /* the next sync will catch up */ }
    timer = setTimeout(function () {
      pop.hidden = true;
      if (lastFocus && typeof lastFocus.focus === 'function') { try { lastFocus.focus(); } catch (e) {} }
    }, BACK_ONLINE_MS);
  }

  function start() {
    build();
    window.addEventListener('offline', showOffline);
    window.addEventListener('online', showOnline);
    if (navigator.onLine === false) showOffline();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
