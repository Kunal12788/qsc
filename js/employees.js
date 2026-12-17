/* Settings > User Profile & Team Security > Employees (super admin only).
   The super admin chooses each employee ID, and can add, edit (including the ID),
   suspend, allow again and remove employees, and see the latest sign-ins.
   Talks to /api/admin/employees. */
(function () {
  'use strict';

  var EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  // Same rule as the server: 10 digits get India's 91; +, spaces and dashes are ignored
  function normPhone(v) {
    var d = String(v || '').replace(/[^\d+]/g, '');
    if (d.charAt(0) === '+') d = d.slice(1);
    else if (d.indexOf('00') === 0) d = d.slice(2);
    else if (d.length === 11 && d.charAt(0) === '0') d = '91' + d.slice(1);
    else if (d.length === 10) d = '91' + d;
    d = d.replace(/\D/g, '');
    return /^[1-9]\d{9,14}$/.test(d) ? d : '';
  }
  function showPhone(d) {
    d = String(d || '');
    if (!d) return '';
    return d.length > 10 ? '+' + d.slice(0, d.length - 10) + ' ' + d.slice(-10, -5) + ' ' + d.slice(-5) : d;
  }
  var editing = null;   // employee ID being edited, or null when adding
  var loading = false;
  var cache = [];

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function normId(v) { return String(v || '').trim().toUpperCase().replace(/\s+/g, ''); }
  function validId(v) { return /^[A-Z0-9_./-]{1,32}$/.test(v) && /[A-Z0-9]/.test(v); }
  function lab() { return window.LabSupabase || null; }
  function myId() { var L = lab(); return (L && L.getEmployeeId && L.getEmployeeId()) || ''; }
  // Employees, working hours, sign-in codes and erase all data: only in the MASTER HALLMARK
  // CENTER account, signed in with a super admin employee ID (the server checks it too)
  function isSuperAdmin() {
    var L = lab();
    return Boolean(L && L.getCurrentRole && L.getCurrentRole() === 'MASTER HALLMARK CENTER' &&
      L.isEmployeeSuperAdmin && L.isEmployeeSuperAdmin());
  }
  function canManage() {
    var L = lab();
    return Boolean(isSuperAdmin() && L.isConfigured && L.isConfigured() && L.getStaffSession && L.getStaffSession());
  }

  function msg(text, kind) {
    var m = $('emp-msg');
    if (!m) return;
    m.textContent = text || '';
    m.className = 'emp-msg' + (kind ? ' is-' + kind : '');
  }

  function fmtTime(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function renderRows(list) {
    var rows = $('emp-rows');
    if (!rows) return;
    var me = myId();
    rows.innerHTML = list.map(function (e) {
      var on = e.active !== false;
      var self = me && e.employee_id === me;
      var name = esc(e.full_name);
      var id = esc(e.employee_id);
      return '<tr class="' + (on ? '' : 'is-off') + '">' +
        '<td>' + id + (self ? ' <span class="emp-you">You</span>' : '') + '</td>' +
        '<td>' + name + '</td>' +
        '<td>' + (e.whatsapp_number ? esc(showPhone(e.whatsapp_number)) : '<span class="emp-none">Email only</span>') + '</td>' +
        '<td>' + esc(e.personal_email) + '</td>' +
        '<td>' + (e.is_super_admin ? '<span class="emp-boss">Super admin</span>' : (e.is_admin ? '<span class="emp-boss emp-boss--admin">Admin</span>' : '<span class="emp-none">Employee</span>')) + '</td>' +
        '<td><span class="emp-status ' + (on ? 'emp-status--on">Active' : 'emp-status--off">Suspended') + '</span></td>' +
        '<td><div class="emp-actions">' +
          '<button type="button" data-act="edit" data-id="' + id + '" aria-label="Edit ' + name + '">Edit</button>' +
          (self ? '' :
            '<button type="button" data-act="' + (on ? 'off' : 'on') + '" data-id="' + id + '" aria-label="' +
              (on ? 'Suspend ' : 'Allow sign-in for ') + name + '">' + (on ? 'Suspend' : 'Allow sign-in') + '</button>' +
            '<button type="button" data-act="remove" data-id="' + id + '" aria-label="Remove ' + name + '">Remove</button>') +
        '</div></td>' +
      '</tr>';
    }).join('');
    $('emp-table-wrap').hidden = list.length === 0;
    var active = list.filter(function (e) { return e.active !== false; }).length;
    $('emp-count').textContent = list.length ? active + ' active of ' + list.length : '';
  }

  function renderRecent(list) {
    var ol = $('emp-recent');
    if (!ol) return;
    ol.innerHTML = (list || []).slice(0, 10).map(function (r) {
      return '<li><span><b>' + esc(r.employee_id) + '</b> ' + esc(r.employee_name || '') + ' on ' + esc(r.role) + '</span>' +
        '<time datetime="' + esc(r.signed_in_at) + '">' + esc(fmtTime(r.signed_in_at)) + '</time></li>';
    }).join('');
    $('emp-recent-wrap').hidden = !list || list.length === 0;
  }

  // Working hours switch (open = staff may sign in)
  function renderLabHours(closed) {
    var sw = $('lab-hours-switch'), st = $('lab-hours-state');
    if (!sw || !st) return;
    sw.setAttribute('aria-checked', closed ? 'false' : 'true');
    st.textContent = closed ? 'Closed' : 'Open';
    st.className = 'lab-hours__state ' + (closed ? 'is-closed' : 'is-open');
  }
  async function loadLabHours() {
    var erase = $('erase-all');
    if (erase) erase.hidden = !canManage();
    var box = $('lab-hours');
    if (!box) return;
    box.hidden = !canManage();
    if (box.hidden) return;
    var res = await lab().getLabHours();
    if (res && res.success) renderLabHours(res.closed);
    else msg((res && res.error) || 'Could not read working hours.', 'error');
  }
  async function toggleLabHours() {
    var sw = $('lab-hours-switch');
    var closeNow = sw.getAttribute('aria-checked') === 'true';
    if (closeNow && !window.confirm('Close working hours?\n\nEveryone except the Hallmark Center account will be refused at sign-in, and staff who are signed in will be signed out within a minute.')) return;
    sw.disabled = true;
    var res = await lab().setLabHours(closeNow);
    sw.disabled = false;
    if (!res || !res.success) { msg((res && res.error) || 'Could not change working hours.', 'error'); return; }
    renderLabHours(res.closed);
    msg(res.closed ? 'Working hours closed. Only you can sign in now.' : 'Working hours open. Staff can sign in.', 'ok');
  }

  // Sign-in codes: WhatsApp or Email for each role (super admin only)
  var ROLE_NAMES = {
    'MASTER HALLMARK CENTER': 'MASTER HALLMARK CENTER', 'HALLMARK CENTER': 'HALLMARK CENTER', 'ASSAY CENTER PART': 'ASSAY CENTER PART'
  };
  var codeCh = null; // last answer from the server
  function codeChMsg(text, kind) {
    var m = $('code-ch-msg');
    if (!m) return;
    m.textContent = text || '';
    m.className = 'code-ch__msg' + (kind ? ' is-' + kind : '');
  }
  function renderCodeChannels() {
    var list = $('code-ch-list'), ready = $('code-ch-ready');
    if (!list || !codeCh) return;
    ready.innerHTML = 'WhatsApp: ' + (codeCh.whatsappReady ? 'ready' : '<span class="is-off">not set up on the server</span>') +
      ' · Email: ' + (codeCh.emailReady ? 'ready' : '<span class="is-off">not set up on the server</span>');
    list.innerHTML = (codeCh.roles || []).map(function (role) {
      var ch = (codeCh.channels && codeCh.channels[role]) || codeCh.defaultChannel || 'WHATSAPP';
      var name = ROLE_NAMES[role] || role;
      var opt = function (value, label) {
        return '<button type="button" class="code-ch__opt" role="radio" data-role="' + esc(role) + '" data-ch="' + value + '" aria-checked="' + (ch === value) + '"' +
          ' tabindex="' + (ch === value ? '0' : '-1') + '">' + label + '</button>';
      };
      return '<li class="code-ch__row"><span class="code-ch__role" id="code-ch-' + esc(role.replace(/[^A-Z]/g, '')) + '">' + esc(name) + '</span>' +
        '<span class="code-ch__seg" role="radiogroup" aria-labelledby="code-ch-' + esc(role.replace(/[^A-Z]/g, '')) + '">' +
        opt('WHATSAPP', 'WhatsApp') + opt('EMAIL', 'Email') + '</span></li>';
    }).join('');
  }
  async function loadCodeChannels() {
    var box = $('code-channels');
    if (!box) return;
    box.hidden = !canManage() || !lab().getCodeChannels;
    if (box.hidden) return;
    var res = await lab().getCodeChannels();
    if (!res || !res.success) {
      if (res && res.status === 403) { box.hidden = true; return; } // not a super admin employee ID
      $('code-ch-list').innerHTML = '';
      codeChMsg((res && res.error) || 'Could not read the sign-in code settings.', 'error');
      return;
    }
    codeCh = res;
    codeChMsg('');
    renderCodeChannels();
  }
  async function chooseCodeChannel(btn) {
    var role = btn.getAttribute('data-role'), ch = btn.getAttribute('data-ch');
    if (!codeCh || btn.getAttribute('aria-checked') === 'true') return;
    var name = ROLE_NAMES[role] || role, label = ch === 'EMAIL' ? 'email' : 'WhatsApp';
    if (role === 'MASTER HALLMARK CENTER' && !window.confirm('Send the MASTER HALLMARK CENTER sign-in codes by ' + label + '?\n\nMake sure your own employee ID has ' + (ch === 'EMAIL' ? 'an email' : 'a WhatsApp number') + ' saved, or you may not get your code.')) return;
    Array.prototype.forEach.call(document.querySelectorAll('#code-ch-list .code-ch__opt'), function (b) { b.disabled = true; });
    var res = await lab().setCodeChannel(role, ch);
    if (res && res.success) {
      codeCh = res;
      renderCodeChannels();
      codeChMsg(name + ': sign-in codes now go by ' + label + '.', 'ok');
      var again = document.querySelector('#code-ch-list .code-ch__opt[data-role="' + role + '"][data-ch="' + ch + '"]');
      if (again) again.focus();
    } else {
      renderCodeChannels();
      codeChMsg((res && res.error) || 'Could not save. Try again.', 'error');
    }
  }

  async function load() {
    if (!$('emp-admin') || loading) return;
    loadLabHours();
    loadCodeChannels();
    var allowed = canManage();
    // Only the MASTER HALLMARK CENTER account (super admin) sees the employee list
    $('emp-admin').hidden = !isSuperAdmin();
    $('emp-form').hidden = !allowed;
    $('emp-locked').hidden = allowed;
    if (!allowed) {
      $('emp-locked').textContent = 'Employees can be managed once the app is connected to the cloud and you have signed in with your employee ID.';
      $('emp-table-wrap').hidden = true;
      $('emp-recent-wrap').hidden = true;
      $('emp-count').textContent = '';
      return;
    }
    loading = true;
    try {
      var res = await lab().listEmployees();
      if (!res || !res.success) { msg((res && res.error) || 'Could not load employees.', 'error'); return; }
      cache = res.employees || [];
      renderRows(cache);
      if (res.whatsapp === false) msg('WhatsApp is not set up on the server yet, so codes still go by email. Numbers saved here are used once it is.', '');
      renderRecent(res.recent || []);
      if (!cache.length) msg('No employees yet. Add the first one above.', '');
    } finally {
      loading = false;
    }
  }

  function resetForm() {
    editing = null;
    $('emp-new-id').value = '';
    $('emp-new-name').value = '';
    $('emp-new-email').value = '';
    $('emp-new-whatsapp').value = '';
    $('emp-new-boss').checked = false;
    $('emp-new-boss').disabled = false;
    if ($('emp-new-admin')) $('emp-new-admin').checked = false;
    $('emp-add').textContent = 'Add employee';
    var cancel = $('emp-cancel');
    if (cancel) cancel.remove();
    ['emp-new-id', 'emp-new-name', 'emp-new-email', 'emp-new-whatsapp'].forEach(function (id) { $(id).removeAttribute('aria-invalid'); });
  }

  function startEdit(id) {
    var e = cache.find(function (x) { return x.employee_id === id; });
    if (!e) return;
    editing = id;
    $('emp-new-id').value = e.employee_id;
    $('emp-new-name').value = e.full_name;
    $('emp-new-email').value = e.personal_email;
    $('emp-new-whatsapp').value = showPhone(e.whatsapp_number);
    $('emp-new-boss').checked = e.is_super_admin === true;
    if ($('emp-new-admin')) $('emp-new-admin').checked = e.is_admin === true;
    // You can't take super admin away from yourself (you'd be locked out during maintenance)
    $('emp-new-boss').disabled = id === myId() && e.is_super_admin === true;
    $('emp-add').textContent = 'Save changes';
    if (!$('emp-cancel')) {
      var c = document.createElement('button');
      c.type = 'button'; c.id = 'emp-cancel'; c.className = 'dash-btn'; c.textContent = 'Cancel';
      c.addEventListener('click', function () { resetForm(); msg(''); });
      $('emp-add').insertAdjacentElement('afterend', c);
    }
    msg(id === myId()
      ? 'Editing your own details. Your employee ID can’t be changed while you’re signed in with it.'
      : 'Editing ' + e.employee_id + '. You can change the ID, name, WhatsApp number or personal email.', '');
    $('emp-form').scrollIntoView({ block: 'nearest' });
    $('emp-new-id').focus();
  }

  async function submit(ev) {
    ev.preventDefault();
    var id = normId($('emp-new-id').value);
    var name = $('emp-new-name').value.trim();
    var email = $('emp-new-email').value.trim();
    var phoneTyped = $('emp-new-whatsapp').value.trim();
    var phone = normPhone(phoneTyped);
    var bad = [];
    if (!validId(id)) bad.push(['emp-new-id', 'Employee ID can be up to 32 letters or numbers, and - _ . /']);
    if (!name) bad.push(['emp-new-name', 'Enter the full name.']);
    if (phoneTyped && !phone) bad.push(['emp-new-whatsapp', 'Enter a valid WhatsApp number, for example 98300 12345. For a number outside India, start with + and the country code.']);
    if (!EMAIL_RE.test(email)) bad.push(['emp-new-email', 'Enter a valid personal email.']);
    ['emp-new-id', 'emp-new-name', 'emp-new-email', 'emp-new-whatsapp'].forEach(function (f) { $(f).removeAttribute('aria-invalid'); });
    if (bad.length) {
      bad.forEach(function (b) { $(b[0]).setAttribute('aria-invalid', 'true'); });
      $(bad[0][0]).focus();
      msg(bad[0][1], 'error');
      return;
    }
    var btn = $('emp-add');
    btn.disabled = true;
    var res;
    if (editing) {
      var change = { employeeId: editing, fullName: name, personalEmail: email, whatsappNumber: phone || null };
      var wasBoss = !!(cache.find(function (x) { return x.employee_id === editing; }) || {}).is_super_admin;
      if ($('emp-new-boss').checked !== wasBoss) change.superAdmin = $('emp-new-boss').checked;
      var wasAdmin = !!(cache.find(function (x) { return x.employee_id === editing; }) || {}).is_admin;
      if ($('emp-new-admin') && $('emp-new-admin').checked !== wasAdmin) change.admin = $('emp-new-admin').checked;
      if (id !== editing) change.newEmployeeId = id;
      res = await lab().updateEmployee(change);
    } else {
      var add = { employeeId: id, fullName: name, personalEmail: email, whatsappNumber: phone || null };
      if ($('emp-new-boss').checked) add.superAdmin = true;
      if ($('emp-new-admin') && $('emp-new-admin').checked) add.admin = true;
      res = await lab().addEmployee(add);
    }
    btn.disabled = false;
    if (!res || !res.success) { msg((res && res.error) || 'Could not save.', 'error'); return; }
    if (editing && id !== editing) msg('Changed ' + editing + ' to ' + id + '. They now sign in with ' + id + '.', 'ok');
    else msg(editing ? 'Saved changes for ' + id + '.' : 'Added ' + id + '. They can sign in now.', 'ok');
    resetForm();
    load();
  }

  async function setActive(id, on) {
    var res = await lab().updateEmployee({ employeeId: id, active: on });
    if (!res || !res.success) { msg((res && res.error) || 'Could not save.', 'error'); return; }
    msg(on ? id + ' can sign in again.' : id + ' is suspended. They’re signed out and can’t sign in until you allow it again.', 'ok');
    load();
  }

  async function remove(id) {
    var e = cache.find(function (x) { return x.employee_id === id; });
    var who = e ? e.full_name + ' (' + id + ')' : id;
    if (!window.confirm('Remove ' + who + '?\n\nThey’ll be signed out and can’t sign in again. Their past sign-ins stay in the record. To stop them only for a while, use Suspend instead.')) return;
    var res = await lab().removeEmployee(id);
    if (!res || !res.success) { msg((res && res.error) || 'Could not remove.', 'error'); return; }
    if (editing === id) resetForm();
    msg('Removed ' + id + '.', 'ok');
    load();
  }

  function init() {
    if (!$('emp-admin')) return;
    $('emp-form').addEventListener('submit', submit);
    if ($('lab-hours-switch')) $('lab-hours-switch').addEventListener('click', toggleLabHours);
    if ($('code-ch-list')) {
      $('code-ch-list').addEventListener('click', function (e) {
        var b = e.target.closest('.code-ch__opt');
        if (b && !b.disabled) chooseCodeChannel(b);
      });
      // Arrow keys move between WhatsApp and Email (radio group)
      $('code-ch-list').addEventListener('keydown', function (e) {
        var b = e.target.closest('.code-ch__opt');
        if (!b || ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) < 0) return;
        e.preventDefault();
        var other = b.parentNode.querySelector('.code-ch__opt:not([data-ch="' + b.getAttribute('data-ch') + '"])');
        if (other && !other.disabled) chooseCodeChannel(other);
      });
    }
    $('emp-rows').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
      if (act === 'edit') startEdit(id);
      else if (act === 'remove') remove(id);
      else setActive(id, act === 'on');
    });
    var maybeLoad = function () { if (/^#\/settings/.test(location.hash)) load(); };
    window.addEventListener('hashchange', maybeLoad);
    maybeLoad();
  }

  // ── Erase all data (super admin) ─────────────────────────────────────────────
  var ERASE_WORDS = 'ERASE ALL DATA';
  var erasing = false;
  function eraseSay(text) { var el = $('erase-status'); if (el) el.textContent = text || ''; }
  function eraseAllCheck() {
    var btn = $('btn-erase-all');
    if (!btn) return;
    var words = String(($('erase-confirm') || {}).value || '').trim() === ERASE_WORDS;
    var id = String(($('erase-employee') || {}).value || '').trim();
    btn.disabled = erasing || !(words && id);
  }
  async function eraseAllData() {
    if (erasing || !canManage()) return;
    var words = String(($('erase-confirm') || {}).value || '').trim();
    var id = String(($('erase-employee') || {}).value || '').trim();
    if (words !== ERASE_WORDS || !id) { eraseSay('Type ERASE ALL DATA and your employee ID.'); return; }
    if (!window.confirm('Erase ALL data and ALL photos?\n\nEvery batch, sheet, tag, bill and delivery, and every photo in every Supabase project, will be deleted for good. This cannot be undone.')) return;
    erasing = true; eraseAllCheck();
    var removedPhotos = 0;
    try {
      for (var round = 1; round <= 30; round++) {
        eraseSay(round === 1 ? 'Erasing… do not close this page.' : 'Erasing photos… (' + removedPhotos + ' removed so far)');
        var res = await lab().eraseAllData(words, id, round > 1);
        if (!res || res.success === false) { eraseSay('Not erased: ' + ((res && res.error) || 'no answer')); return; }
        var photos = (res.report && res.report.photos) || {};
        Object.keys(photos).forEach(function (k) { removedPhotos += Number(photos[k].removed) || 0; });
        if (res.problems && res.problems.length) { eraseSay('Partly erased. Problems: ' + res.problems.join('; ') + '. Press Erase again to retry.'); return; }
        if (!res.more) break;
      }
      // This device's saved copy of the old batches goes too, then a clean start
      try {
        Object.keys(localStorage).forEach(function (k) { if (k.indexOf('ssr_live_cloud_cache_') === 0) localStorage.removeItem(k); });
      } catch (e) {}
      try { if (lab().clearSavedHistory) await lab().clearSavedHistory(); } catch (e) {}
      eraseSay('All data erased (' + removedPhotos + ' photos). Reloading…');
      setTimeout(function () { location.reload(); }, 1500);
    } finally {
      erasing = false; eraseAllCheck();
    }
  }
  window.eraseAllData = eraseAllData;
  window.eraseAllCheck = eraseAllCheck;

  window.SSREmployees = { load: load };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
