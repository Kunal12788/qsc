/* WhatsApp (MASTER HALLMARK CENTER, super admin only)
   - Sign-in codes: who was sent a code on WhatsApp, and whether Meta reports it as
     sent, delivered, read or failed (the code itself is never kept).
   - Inbox: messages people send to the lab's number; reply within 24 hours of their last one.
   The server checks again that the person is a super admin on the MASTER account. */
(function () {
  'use strict';

  var MASTER = 'MASTER HALLMARK CENTER';
  var tab = 'codes';
  var codes = [];
  var filter = 'ALL';
  var chats = [];
  var openPhone = null;
  var sending = false;
  var timer = null;

  var ROLE_SHORT = { 'MASTER HALLMARK CENTER': 'Master', 'HALLMARK CENTER': 'Hallmark Center', 'ASSAY CENTER PART': 'Assay Center Part' };
  var STATUS = {
    sent: { label: 'Sent', icon: 'check' },
    delivered: { label: 'Delivered', icon: 'done_all' },
    read: { label: 'Read', icon: 'done_all' },
    failed: { label: 'Failed', icon: 'error' },
    sending: { label: 'Sending', icon: 'schedule' }
  };

  function $(id) { return document.getElementById(id); }
  function lab() { return window.LabSupabase || null; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function allowed() {
    var L = lab();
    return Boolean(L && L.getCurrentRole && L.getCurrentRole() === MASTER && L.isEmployeeSuperAdmin && L.isEmployeeSuperAdmin());
  }
  function when(iso, withDate) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d.getTime())) return '';
    var today = new Date().toDateString() === d.toDateString();
    return d.toLocaleString('en-IN', (today && !withDate) ? { hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  }
  function phoneShow(d) {
    d = String(d || '');
    return d.length > 10 ? '+' + d.slice(0, d.length - 10) + ' ' + d.slice(-10, -5) + ' ' + d.slice(-5) : d;
  }
  function say(text, kind) {
    var m = $('wa-msg'); if (!m) return;
    m.textContent = text || '';
    m.className = 'appr-msg' + (kind ? ' is-' + kind : '');
  }
  function statusPill(m) {
    var s = STATUS[m.status] || STATUS.sent;
    return '<span class="wa-st wa-st--' + esc(m.status) + '"><span class="material-symbols-outlined" aria-hidden="true">' + s.icon + '</span>' + s.label + '</span>' +
      (m.status !== 'sent' && m.status_at ? '<small>' + esc(when(m.status_at)) + '</small>' : '') +
      (m.status === 'failed' && m.error ? '<div class="wa-err">' + esc(m.error) + '</div>' : '');
  }
  function setBadge(n) {
    document.querySelectorAll('[data-wa-count]').forEach(function (b) { b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n; });
  }

  // ---- Sign-in codes
  function codeGroup(m) { return m.status === 'failed' ? 'FAILED' : (m.status === 'delivered' || m.status === 'read') ? 'READ' : 'WAITING'; }
  function renderCodes() {
    ['ALL', 'WAITING', 'READ', 'FAILED'].forEach(function (f) {
      var el = $('wa-n-' + f); if (el) el.textContent = String(f === 'ALL' ? codes.length : codes.filter(function (m) { return codeGroup(m) === f; }).length);
    });
    document.querySelectorAll('[data-wa-filter]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-wa-filter') === filter)); });
    var rows = codes.filter(function (m) { return filter === 'ALL' || codeGroup(m) === filter; });
    $('wa-code-rows').innerHTML = rows.map(function (m) {
      return '<tr><td>' + esc(when(m.created_at, true)) + '</td>' +
        '<td><b>' + esc(m.employee_name || '—') + '</b><small>' + esc(m.employee_id || '') + '</small></td>' +
        '<td>' + esc(phoneShow(m.phone)) + '</td>' +
        '<td>' + esc(ROLE_SHORT[m.role] || m.role || '') + '</td>' +
        '<td>' + statusPill(m) + '</td></tr>';
    }).join('');
    $('wa-codes-empty').hidden = rows.length > 0;
    document.querySelector('#wa-codes .wa-table-wrap').hidden = rows.length === 0;
  }

  // ---- Inbox
  function renderChats() {
    var ul = $('wa-chats');
    ul.innerHTML = chats.length ? chats.map(function (c) {
      return '<li><button type="button" data-chat="' + esc(c.phone) + '"' + (c.phone === openPhone ? ' aria-current="true"' : '') + '>' +
        '<b>' + esc(c.name || phoneShow(c.phone)) + '</b><time>' + esc(when(c.lastAt)) + '</time>' +
        '<span class="wa-last">' + (c.lastDirection === 'OUT' ? 'You: ' : '') + esc(c.lastText) + '</span>' +
        (c.unread ? '<span class="appr-count">' + c.unread + '</span>' : '') +
        '</button></li>';
    }).join('') : '<li class="wa-chats-empty">No messages yet. When someone writes to the lab’s WhatsApp number, it shows here.</li>';
    if (!openPhone) {
      $('wa-thread-head').innerHTML = '';
      $('wa-bubbles').innerHTML = '<li class="wa-thread-empty">Pick a conversation.</li>';
      $('wa-reply').hidden = true;
      $('wa-window').textContent = '';
    }
  }
  function bubble(m) {
    if (m.kind === 'CODE') {
      var s = STATUS[m.status] || STATUS.sent;
      return '<li class="wa-b wa-b--code">Sign-in code sent · ' + esc(s.label) + ' · ' + esc(when(m.created_at, true)) + '</li>';
    }
    var out = m.direction === 'OUT';
    var tick = out ? ' · ' + esc((STATUS[m.status] || STATUS.sent).label) : '';
    return '<li class="wa-b ' + (out ? 'wa-b--out' : 'wa-b--in') + '">' + esc(m.body || '') +
      '<small>' + esc(when(m.created_at, true)) + tick + (out && m.sent_by ? ' · ' + esc(m.sent_by) : '') + '</small></li>';
  }
  async function openChat(phone, quiet) {
    openPhone = phone;
    renderChats();
    var L = lab();
    var res = await L.whatsappChat(phone);
    if (!res || !res.success) { say((res && res.error) || 'Could not open the conversation.', 'error'); return; }
    var c = chats.find(function (x) { return x.phone === phone; }) || {};
    $('wa-thread-head').innerHTML = esc(c.name || phoneShow(phone)) + '<small>' + esc(phoneShow(phone)) + (c.employeeId ? ' · Employee ' + esc(c.employeeId) : '') + '</small>';
    var list = $('wa-bubbles');
    list.innerHTML = (res.messages || []).map(bubble).join('');
    list.scrollTop = list.scrollHeight;
    $('wa-reply').hidden = !res.canReply;
    $('wa-window').textContent = res.canReply
      ? 'You can reply until ' + when(res.replyUntil, true) + ' (24 hours after their last message).'
      : 'WhatsApp allows a reply only within 24 hours of their last message. They need to message the number again first.';
    if (c.unread) { c.unread = 0; renderChats(); setBadge(chats.reduce(function (n, x) { return n + (x.unread || 0); }, 0)); }
    if (!quiet) $('wa-reply-text').focus();
  }
  async function sendReply(ev) {
    ev.preventDefault();
    if (sending || !openPhone) return;
    var box = $('wa-reply-text');
    var text = box.value.trim();
    if (!text) return;
    sending = true; $('wa-send').disabled = true;
    var res = await lab().whatsappReply(openPhone, text);
    sending = false; $('wa-send').disabled = false;
    if (!res || !res.success) { say((res && res.error) || 'Not sent.', 'error'); return; }
    box.value = '';
    say('Sent.', 'ok');
    await loadInbox(true);
    openChat(openPhone, true);
  }

  // ---- Loading
  async function loadCodes() {
    var res = await lab().whatsappCodes();
    if (!res || !res.success) { say((res && res.error) || 'Could not read the codes.', 'error'); return; }
    codes = res.codes || [];
    say(res.webhookReady === false ? 'Delivery reports are not set up yet: codes show as "Sent" until the webhook is set up in Meta.' : '');
    renderCodes();
  }
  async function loadInbox(quiet) {
    var res = await lab().whatsappInbox();
    if (!res || !res.success) { if (!quiet) say((res && res.error) || 'Could not read the inbox.', 'error'); return; }
    chats = res.chats || [];
    setBadge(res.unread || 0);
    renderChats();
  }
  async function load() {
    if (!allowed()) return;
    if (tab === 'codes') await loadCodes();
    else { await loadInbox(); if (openPhone) openChat(openPhone, true); }
  }
  async function badge() {
    if (!allowed()) { setBadge(0); return; }
    var L = lab();
    if (!L.whatsappUnread) return;
    var res = await L.whatsappUnread();
    if (res && res.success) setBadge(res.unread || 0);
  }

  function setTab(t) {
    tab = t === 'inbox' ? 'inbox' : 'codes';
    $('wa-tab-codes').setAttribute('aria-selected', String(tab === 'codes'));
    $('wa-tab-inbox').setAttribute('aria-selected', String(tab === 'inbox'));
    $('wa-codes').hidden = tab !== 'codes';
    $('wa-inbox').hidden = tab !== 'inbox';
    say('');
    load();
  }

  function bind() {
    var view = $('view-whatsapp');
    if (!view || view.dataset.bound) return;
    view.dataset.bound = '1';
    view.addEventListener('click', function (e) {
      var t = e.target.closest('[data-wa-tab]'); if (t) { setTab(t.getAttribute('data-wa-tab')); return; }
      var f = e.target.closest('[data-wa-filter]'); if (f) { filter = f.getAttribute('data-wa-filter'); renderCodes(); return; }
      var c = e.target.closest('[data-chat]'); if (c) { openChat(c.getAttribute('data-chat')); return; }
    });
    $('wa-reply').addEventListener('submit', sendReply);
    $('wa-reply-text').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('wa-reply').requestSubmit(); }
    });
  }

  function start() {
    bind();
    var onPage = function () { return /^#\/whatsapp/.test(location.hash); };
    window.addEventListener('hashchange', function () { if (onPage()) load(); });
    if (onPage()) load();
    setTimeout(badge, 3500);
    if (!timer) timer = setInterval(function () {
      if (document.hidden) return;
      if (onPage()) load(); else badge();
    }, 30000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.SSRWhatsApp = { load: load, setTab: setTab };
})();
