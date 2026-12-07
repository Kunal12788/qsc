/* Session watch
   1. Connection: shows a banner the moment the device goes offline, and when it comes back
      reloads the latest data so work carries on.
   2. Inactivity: after 4 minutes without use, a dialog counts down the last minute;
      at 5 minutes the user is signed out. */
(function () {
  'use strict';
  if (window.__ssrSessionWatch) return;
  window.__ssrSessionWatch = true;

  var IDLE_LIMIT_MS = 5 * 60 * 1000;   // sign out after 5 minutes without use
  var WARN_AT_MS = 4 * 60 * 1000;      // start the countdown at 4 minutes
  var BACK_ONLINE_MS = 3500;           // how long "Back online" stays up

  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (html != null) n.innerHTML = html;
    return n;
  }

  // ---------------------------------------------------------------- connection
  var net = el('div', { id: 'net-status', 'class': 'net-status', role: 'status', 'aria-live': 'assertive', hidden: '' });
  var netTimer = null;

  function showOffline() {
    clearTimeout(netTimer);
    net.className = 'net-status net-status--offline';
    net.innerHTML =
      '<span class="material-symbols-outlined" aria-hidden="true">wifi_off</span>' +
      '<span><strong>No internet connection.</strong> Changes can\'t be saved until you\'re back online. ' +
      'Keep this page open; it will reconnect by itself.</span>';
    net.hidden = false;
    document.body.classList.add('is-offline');
  }

  function showOnline() {
    clearTimeout(netTimer);
    net.className = 'net-status net-status--online';
    net.innerHTML =
      '<span class="material-symbols-outlined" aria-hidden="true">wifi</span>' +
      '<span><strong>Back online.</strong> Loading the latest data.</span>';
    net.hidden = false;
    document.body.classList.remove('is-offline');
    try {
      if (typeof window.ssrResync === 'function') {
        Promise.resolve(window.ssrResync()).catch(function () {});
      }
    } catch (e) { /* the next sync will catch up */ }
    netTimer = setTimeout(function () { net.hidden = true; }, BACK_ONLINE_MS);
  }

  window.addEventListener('offline', showOffline);
  window.addEventListener('online', showOnline);

  // ---------------------------------------------------------------- inactivity
  var lastActive = Date.now();
  var warning = false;
  var signingOut = false;
  var lastFocus = null;

  var dlg = el('div', { id: 'idle-dialog', 'class': 'idle-backdrop', hidden: '' },
    '<div class="idle-card" role="alertdialog" aria-modal="true" aria-labelledby="idle-title" aria-describedby="idle-text">' +
      '<div class="idle-ring" aria-hidden="true">' +
        '<svg viewBox="0 0 64 64"><circle class="idle-ring-track" cx="32" cy="32" r="28"/>' +
        '<circle class="idle-ring-bar" id="idle-ring-bar" cx="32" cy="32" r="28"/></svg>' +
        '<span id="idle-count">60</span>' +
      '</div>' +
      '<h2 id="idle-title">Are you still there?</h2>' +
      '<p id="idle-text">This page hasn\'t been used for 4 minutes. For security, you\'ll be signed out in ' +
        '<strong id="idle-time">1:00</strong>. Anything you haven\'t saved will be lost.</p>' +
      '<div class="idle-actions">' +
        '<button type="button" class="dash-btn" id="idle-out">Sign out now</button>' +
        '<button type="button" class="dash-btn dash-btn--primary" id="idle-stay">Stay signed in</button>' +
      '</div>' +
    '</div>');

  var RING = 2 * Math.PI * 28;

  function onActivity() {
    if (warning || signingOut) return; // while the dialog is up, only its buttons count
    lastActive = Date.now();
  }

  function openWarning() {
    warning = true;
    lastFocus = document.activeElement;
    dlg.hidden = false;
    document.body.classList.add('idle-open');
    var stay = document.getElementById('idle-stay');
    if (stay) stay.focus();
    renderCountdown();
  }

  function closeWarning() {
    warning = false;
    dlg.hidden = true;
    document.body.classList.remove('idle-open');
    lastActive = Date.now();
    if (lastFocus && typeof lastFocus.focus === 'function') { try { lastFocus.focus(); } catch (e) {} }
  }

  function renderCountdown() {
    var left = Math.max(0, Math.ceil((IDLE_LIMIT_MS - (Date.now() - lastActive)) / 1000));
    var count = document.getElementById('idle-count');
    var time = document.getElementById('idle-time');
    var bar = document.getElementById('idle-ring-bar');
    if (count) count.textContent = String(left);
    if (time) time.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    if (bar) bar.style.strokeDashoffset = String(RING * (1 - left / 60));
  }

  function signOutForInactivity() {
    if (signingOut) return;
    signingOut = true;
    try { sessionStorage.setItem('ssr_signout_reason', 'idle'); } catch (e) {}
    if (typeof window.signOut === 'function') {
      window.signOut();
    } else {
      window.location.href = 'signin.html';
    }
  }

  function tick() {
    if (signingOut) return;
    var idle = Date.now() - lastActive;
    if (idle >= IDLE_LIMIT_MS) { signOutForInactivity(); return; }
    if (idle >= WARN_AT_MS) {
      if (!warning) openWarning(); else renderCountdown();
    }
  }

  function trapFocus(e) {
    if (!warning || e.key !== 'Tab') return;
    var a = document.getElementById('idle-out'), b = document.getElementById('idle-stay');
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); }
    else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
    else if (document.activeElement !== a && document.activeElement !== b) { e.preventDefault(); b.focus(); }
  }

  function start() {
    document.body.appendChild(net);
    document.body.appendChild(dlg);
    document.getElementById('idle-stay').addEventListener('click', closeWarning);
    document.getElementById('idle-out').addEventListener('click', signOutForInactivity);
    document.addEventListener('keydown', function (e) {
      trapFocus(e);
      if (warning && e.key === 'Escape') { e.preventDefault(); closeWarning(); }
    }, true);

    ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll', 'input'].forEach(function (t) {
      window.addEventListener(t, onActivity, { capture: true, passive: true });
    });
    // Timers slow down in background tabs, so time is measured from timestamps and rechecked on return.
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
    setInterval(tick, 1000);

    if (navigator.onLine === false) showOffline();
  }

  // Exposed for testing.
  window.SSRSessionWatch = {
    IDLE_LIMIT_MS: IDLE_LIMIT_MS,
    WARN_AT_MS: WARN_AT_MS,
    _setLastActive: function (t) { lastActive = t; tick(); },
    _tick: tick
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
