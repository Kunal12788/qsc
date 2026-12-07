/* Settings > User Profile & Team Security > Employees (super admin only).
   Add employees, change their name or personal email, switch them off and on,
   and see the latest sign-ins. Talks to /api/admin/employees. */
(function () {
  'use strict';

  var ID_RE = /^[A-Z0-9][A-Z0-9._/-]{1,31}$/;
  var EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  var editing = null;   // employee ID being edited, or null when adding
  var loading = false;
  var cache = [];

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lab() { return window.LabSupabase || null; }
  function isSuperAdmin() {
    var L = lab();
    return Boolean(L && L.getCurrentRole && L.getCurrentRole() === 'SUPER ADMIN');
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
    rows.innerHTML = list.map(function (e) {
      var on = e.active !== false;
      return '<tr class="' + (on ? '' : 'is-off') + '">' +
        '<td>' + esc(e.employee_id) + '</td>' +
        '<td>' + esc(e.full_name) + '</td>' +
        '<td>' + esc(e.personal_email) + '</td>' +
        '<td><span class="emp-status ' + (on ? 'emp-status--on">Active' : 'emp-status--off">Switched off') + '</span></td>' +
        '<td><div class="emp-actions">' +
          '<button type="button" data-act="edit" data-id="' + esc(e.employee_id) + '" aria-label="Edit ' + esc(e.full_name) + '">Edit</button>' +
          '<button type="button" data-act="' + (on ? 'off' : 'on') + '" data-id="' + esc(e.employee_id) + '" aria-label="' +
            (on ? 'Switch off ' : 'Switch on ') + esc(e.full_name) + '">' + (on ? 'Switch off' : 'Switch on') + '</button>' +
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

  async function load() {
    if (!$('emp-admin') || loading) return;
    var allowed = canManage();
    $('emp-form').hidden = !allowed;
    $('emp-locked').hidden = allowed;
    if (!allowed) {
      $('emp-locked').textContent = isSuperAdmin()
        ? 'Employees can be managed once the app is connected to the cloud and you have signed in with your employee ID.'
        : 'Only the super admin can add or change employees.';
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
      renderRecent(res.recent || []);
      if (!cache.length) msg('No employees yet. Add the first one above.', '');
    } finally {
      loading = false;
    }
  }

  function resetForm() {
    editing = null;
    $('emp-new-id').value = ''; $('emp-new-id').readOnly = false;
    $('emp-new-name').value = '';
    $('emp-new-email').value = '';
    $('emp-add').textContent = 'Add employee';
    var cancel = $('emp-cancel');
    if (cancel) cancel.remove();
    ['emp-new-id', 'emp-new-name', 'emp-new-email'].forEach(function (id) { $(id).removeAttribute('aria-invalid'); });
  }

  function startEdit(id) {
    var e = cache.find(function (x) { return x.employee_id === id; });
    if (!e) return;
    editing = id;
    $('emp-new-id').value = e.employee_id; $('emp-new-id').readOnly = true;
    $('emp-new-name').value = e.full_name;
    $('emp-new-email').value = e.personal_email;
    $('emp-add').textContent = 'Save changes';
    if (!$('emp-cancel')) {
      var c = document.createElement('button');
      c.type = 'button'; c.id = 'emp-cancel'; c.className = 'dash-btn'; c.textContent = 'Cancel';
      c.addEventListener('click', function () { resetForm(); msg(''); });
      $('emp-add').insertAdjacentElement('afterend', c);
    }
    msg('Editing ' + e.employee_id + '. The employee ID can’t be changed.', '');
    $('emp-new-name').focus();
  }

  async function submit(ev) {
    ev.preventDefault();
    var id = $('emp-new-id').value.trim().toUpperCase().replace(/\s+/g, '');
    var name = $('emp-new-name').value.trim();
    var email = $('emp-new-email').value.trim();
    var bad = [];
    if (!ID_RE.test(id)) bad.push(['emp-new-id', 'Employee ID must be 2 to 32 letters or numbers.']);
    if (!name) bad.push(['emp-new-name', 'Enter the full name.']);
    if (!EMAIL_RE.test(email)) bad.push(['emp-new-email', 'Enter a valid personal email.']);
    ['emp-new-id', 'emp-new-name', 'emp-new-email'].forEach(function (f) { $(f).removeAttribute('aria-invalid'); });
    if (bad.length) {
      bad.forEach(function (b) { $(b[0]).setAttribute('aria-invalid', 'true'); });
      $(bad[0][0]).focus();
      msg(bad[0][1], 'error');
      return;
    }
    var btn = $('emp-add');
    btn.disabled = true;
    var res = editing
      ? await lab().updateEmployee({ employeeId: id, fullName: name, personalEmail: email })
      : await lab().addEmployee({ employeeId: id, fullName: name, personalEmail: email });
    btn.disabled = false;
    if (!res || !res.success) { msg((res && res.error) || 'Could not save.', 'error'); return; }
    msg(editing ? 'Saved changes for ' + id + '.' : 'Added ' + id + '. They can sign in now.', 'ok');
    resetForm();
    load();
  }

  async function toggle(id, on) {
    var res = await lab().updateEmployee({ employeeId: id, active: on });
    if (!res || !res.success) { msg((res && res.error) || 'Could not save.', 'error'); return; }
    msg(on ? id + ' can sign in again.' : id + ' is switched off and can no longer sign in.', 'ok');
    load();
  }

  function init() {
    if (!$('emp-admin')) return;
    $('emp-form').addEventListener('submit', submit);
    $('emp-rows').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
      if (act === 'edit') startEdit(id);
      else toggle(id, act === 'on');
    });
    var maybeLoad = function () { if (/^#\/settings/.test(location.hash)) load(); };
    window.addEventListener('hashchange', maybeLoad);
    maybeLoad();
  }

  window.SSREmployees = { load: load };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
