/* Session watch: after 19 minutes without use, a dialog counts down the last minute;
   at 20 minutes the user is signed out. (The connection popup lives in net-status.js.) */
(function () {
  'use strict';
  if (window.__ssrSessionWatch) return;
  window.__ssrSessionWatch = true;

  var IDLE_LIMIT_MS = 20 * 60 * 1000;  // sign out after 20 minutes without use
  var WARN_AT_MS = 19 * 60 * 1000;     // start the countdown at 19 minutes

  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (html != null) n.innerHTML = html;
    return n;
  }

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
      '<p id="idle-text">This page hasn\'t been used for 19 minutes. For security, you\'ll be signed out in ' +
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
      window.location.replace('signin.html');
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

  // Working hours: every minute, staff (not the super admin) check whether the lab was
  // closed; if so they are signed out with that reason.
  // Maintenance (after "Erase all data"): staff are signed out within seconds; the super
  // admin stays and sees a window with the time left.
  function checkLabHours() {
    var L = window.LabSupabase;
    if (!L || !L.getLabStatus || signingOut || document.hidden) return;
    if (!(L.getStaffSession && L.getStaffSession())) return;
    // Super admin by employee ID, not by the role email
    var boss = L.isEmployeeSuperAdmin ? L.isEmployeeSuperAdmin() : (L.getCurrentRole && L.getCurrentRole() === 'SUPER ADMIN');
    L.getLabStatus().then(function (s) {
      if (!s || signingOut) return;
      if (boss) { if (s.maintenance && s.secondsLeft > 0) showMaintenance(s.until, s.secondsLeft); return; }
      if (s.maintenance || s.closed) {
        signingOut = true;
        try { sessionStorage.setItem('ssr_signout_reason', s.maintenance ? 'maintenance' : 'closed'); } catch (e) {}
        if (typeof window.signOut === 'function') window.signOut(); else window.location.replace('signin.html');
      }
    });
  }

  var maintShownFor = '';
  function showMaintenance(until, secondsLeft) {
    if (!until || maintShownFor === until || document.getElementById('maint-dialog')) return;
    maintShownFor = until;
    var endAt = Date.now() + secondsLeft * 1000;
    var box = el('div', { id: 'maint-dialog', 'class': 'idle-backdrop' },
      '<div class="idle-card" role="alertdialog" aria-modal="true" aria-labelledby="maint-title" aria-describedby="maint-text">' +
        '<div class="idle-ring" aria-hidden="true"><svg viewBox="0 0 64 64"><circle class="idle-ring-track" cx="32" cy="32" r="28"/>' +
        '<circle class="idle-ring-bar" id="maint-ring" cx="32" cy="32" r="28"/></svg><span id="maint-min">5</span></div>' +
        '<h2 id="maint-title">Scheduled maintenance</h2>' +
        '<p id="maint-text">All data was erased. Staff are signed out and can sign in again in ' +
          '<strong id="maint-time">5:00</strong>. You can keep working.</p>' +
        '<div class="idle-actions"><button type="button" class="dash-btn dash-btn--primary" id="maint-ok">OK</button></div>' +
      '</div>');
    document.body.appendChild(box);
    var total = 5 * 60;
    var timer = null;
    function close() { if (timer) clearInterval(timer); if (box.parentNode) box.parentNode.removeChild(box); }
    function tick() {
      var n = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      var t = document.getElementById('maint-time'), m = document.getElementById('maint-min'), r = document.getElementById('maint-ring');
      if (t) t.textContent = Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
      if (m) m.textContent = String(Math.ceil(n / 60));
      if (r) r.style.strokeDashoffset = String(RING * (1 - n / total));
      if (!n) close();
    }
    timer = setInterval(tick, 1000);
    tick();
    document.getElementById('maint-ok').addEventListener('click', close);
    try { document.getElementById('maint-ok').focus(); } catch (e) {}
  }

  function start() {
    setInterval(checkLabHours, 10000);
    setTimeout(checkLabHours, 1500);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) checkLabHours(); });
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
