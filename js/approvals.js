/* Approvals (MASTER HALLMARK CENTER only): everything that waits for a super admin.
   - Entry removals asked at Centre image / Receive batch      (/api/admin/removals)
   - Customer changes and removals asked by admins             (/api/admin/customers)
   Approve or reject one, or select several at once. The server checks again that the
   person is a super admin signed in to the MASTER HALLMARK CENTER account. */
(function () {
  'use strict';

  var MASTER = 'MASTER HALLMARK CENTER';
  var items = [];      // waiting requests, both kinds, oldest first
  var log = [];        // decided requests
  var picked = {};     // key -> true
  var filter = 'ALL';
  var busy = false;
  var timer = null;

  var FIELD_NAMES = {
    name: 'Name', code: 'Code', owner: 'Owner', bis: 'BIS licence', gst: 'GST', pan: 'PAN',
    mobile: 'Mobile', email: 'Email', area: 'Area', region: 'Region', address: 'Address',
    state_code: 'State code', notes: 'Note', since: 'Customer since'
  };
  var KIND = {
    ENTRY: { label: 'Entry removal', icon: 'delete_sweep' },
    EDIT: { label: 'Customer change', icon: 'edit_note' },
    REMOVE: { label: 'Customer removal', icon: 'person_remove' }
  };

  function $(id) { return document.getElementById(id); }
  function lab() { return window.LabSupabase || null; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function when(iso) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d.getTime())) return '';
    return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  }
  function ago(iso) {
    var t = Date.parse(iso || '');
    if (!t) return '';
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60);
    if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
    var d = Math.round(h / 24);
    return d + (d === 1 ? ' day ago' : ' days ago');
  }
  function canApprove() {
    var L = lab();
    return Boolean(L && L.getCurrentRole && L.getCurrentRole() === MASTER && L.isEmployeeSuperAdmin && L.isEmployeeSuperAdmin());
  }
  function say(text, kind) {
    var m = $('appr-msg');
    if (!m) return;
    m.textContent = text || '';
    m.className = 'appr-msg' + (kind ? ' is-' + kind : '');
  }
  function keyOf(it) { return it.kind + ':' + it.id; }

  // ---- shape the two kinds of request the same way
  function fromRemoval(r) {
    return {
      kind: 'ENTRY', id: r.id, title: r.customer_name || 'Entry',
      facts: [
        r.receive_no ? ['Receive no.', r.receive_no] : null,
        r.pcs != null ? ['Pieces', r.pcs] : null,
        r.purity ? ['Purity', r.purity] : null,
        r.metal ? ['Metal', r.metal] : null,
        r.gross_wt != null ? ['Gross', Number(r.gross_wt).toFixed(3) + ' g'] : null,
        r.stage ? ['At', r.stage] : null
      ].filter(Boolean),
      reason: r.reason, by: r.requested_by_name, byId: r.requested_by, role: '', at: r.requested_at,
      status: r.status, decidedBy: r.decided_by_name || r.decided_by, decidedAt: r.decided_at, note: r.decision_note
    };
  }
  function fromCustomer(r) {
    var changes = r.changes || {}, before = r.before || {};
    return {
      kind: r.kind === 'REMOVE' ? 'REMOVE' : 'EDIT', id: r.id, title: r.customer_name || 'Customer',
      diff: r.kind === 'REMOVE' ? [] : Object.keys(changes).map(function (k) { return [FIELD_NAMES[k] || k, before[k], changes[k]]; }),
      reason: r.reason, by: r.requested_by_name, byId: r.requested_by, role: r.requested_role || '', at: r.requested_at,
      status: r.status, decidedBy: r.decided_by_name || r.decided_by, decidedAt: r.decided_at, note: r.decision_note
    };
  }

  // ---- drawing
  function cardHtml(it) {
    var k = KIND[it.kind];
    var key = keyOf(it);
    var body = '';
    if (it.facts && it.facts.length) {
      body += '<div class="appr-facts">' + it.facts.map(function (f) { return '<span>' + esc(f[0]) + ' <b>' + esc(f[1]) + '</b></span>'; }).join('') + '</div>';
    }
    if (it.diff && it.diff.length) {
      body += '<dl class="appr-diff">' + it.diff.map(function (d) {
        var was = d[1] == null || d[1] === '' ? '—' : d[1];
        var now = d[2] == null || d[2] === '' ? '(empty)' : d[2];
        return '<dt>' + esc(d[0]) + '</dt><dd><del>' + esc(was) + '</del> → <ins>' + esc(now) + '</ins></dd>';
      }).join('') + '</dl>';
    }
    if (it.kind === 'REMOVE') body += '<div class="appr-facts"><span>The customer leaves the lists. Their batches and bills stay in Records.</span></div>';
    if (it.reason) body += '<p class="appr-reason">' + esc(it.reason) + '</p>';
    body += '<div class="appr-by">Asked by <b>' + esc(it.by || it.byId || 'an admin') + '</b>' + (it.byId && it.by ? ' (' + esc(it.byId) + ')' : '') +
      (it.role ? ' · ' + esc(it.role) : '') + ' · ' + esc(when(it.at)) + '</div>';
    return '<li class="appr-card' + (picked[key] ? ' is-picked' : '') + '" data-key="' + esc(key) + '">' +
      '<label class="appr-pick"><input type="checkbox" data-pick="' + esc(key) + '"' + (picked[key] ? ' checked' : '') + ' aria-label="Select ' + esc(k.label + ' of ' + it.title) + '"></label>' +
      '<div class="appr-top"><span class="appr-kind appr-kind--' + it.kind + '"><span class="material-symbols-outlined" aria-hidden="true">' + k.icon + '</span>' + esc(k.label) + '</span>' +
      '<span class="appr-who">' + esc(it.title) + '</span><span class="appr-when">' + esc(ago(it.at)) + '</span></div>' +
      '<div class="appr-body">' + body + '</div>' +
      '<div class="appr-acts">' +
      '<button type="button" class="ui-btn appr-btn-approve" data-do="APPROVE" data-key="' + esc(key) + '"><span class="material-symbols-outlined" aria-hidden="true">check</span><span>Approve</span></button>' +
      '<button type="button" class="ui-btn appr-btn-reject" data-do="REJECT" data-key="' + esc(key) + '"><span class="material-symbols-outlined" aria-hidden="true">close</span><span>Reject</span></button>' +
      '</div></li>';
  }

  function shown() { return items.filter(function (it) { return filter === 'ALL' || it.kind === filter; }); }

  function render() {
    var list = $('appr-list');
    if (!list) return;
    ['ALL', 'ENTRY', 'EDIT', 'REMOVE'].forEach(function (f) {
      var n = f === 'ALL' ? items.length : items.filter(function (it) { return it.kind === f; }).length;
      var el = $('appr-n-' + f); if (el) el.textContent = String(n);
    });
    document.querySelectorAll('[data-appr-filter]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-appr-filter') === filter)); });
    var rows = shown();
    list.innerHTML = rows.map(cardHtml).join('');
    $('appr-empty').hidden = rows.length > 0;
    $('appr-bar').hidden = rows.length === 0;
    var nPicked = rows.filter(function (it) { return picked[keyOf(it)]; }).length;
    $('appr-picked').textContent = nPicked ? nPicked + ' selected' : '';
    $('appr-approve-sel').disabled = !nPicked || busy;
    $('appr-reject-sel').disabled = !nPicked || busy;
    var all = $('appr-select-all');
    all.checked = rows.length > 0 && nPicked === rows.length;
    all.indeterminate = nPicked > 0 && nPicked < rows.length;
    $('appr-log-n').textContent = log.length ? '(' + log.length + ')' : '';
    $('appr-log-list').innerHTML = log.slice(0, 100).map(function (it) {
      return '<li><span class="appr-st appr-st--' + esc(it.status) + '">' + (it.status === 'APPROVED' ? 'Approved' : 'Rejected') + '</span>' +
        '<span>' + esc(KIND[it.kind].label) + ' · <b>' + esc(it.title) + '</b></span>' +
        '<span>asked by ' + esc(it.by || it.byId || '') + '</span>' +
        '<span>decided by ' + esc(it.decidedBy || '') + ', ' + esc(when(it.decidedAt)) + '</span>' +
        (it.note ? '<span>“' + esc(it.note) + '”</span>' : '') + '</li>';
    }).join('');
    setBadge(items.length);
  }

  function setBadge(n) {
    document.querySelectorAll('[data-appr-count]').forEach(function (b) {
      b.textContent = n > 99 ? '99+' : String(n);
      b.hidden = !n;
    });
  }

  // ---- loading
  async function load(quiet) {
    if (!canApprove()) { setBadge(0); return; }
    var L = lab();
    if (!quiet) say('Loading…');
    var res = await Promise.all([
      L.listRemovals ? L.listRemovals() : Promise.resolve({ success: true, pending: [], log: [] }),
      L.customerRights ? L.customerRights() : Promise.resolve({ success: true, pending: [], log: [] })
    ]);
    var problems = [];
    var next = [], nextLog = [];
    if (res[0] && res[0].success) {
      (res[0].pending || []).forEach(function (r) { next.push(fromRemoval(r)); });
      (res[0].log || []).forEach(function (r) { nextLog.push(fromRemoval(r)); });
    } else problems.push((res[0] && res[0].error) || 'Entry removals could not be read.');
    if (res[1] && res[1].success) {
      (res[1].pending || []).forEach(function (r) { next.push(fromCustomer(r)); });
      (res[1].log || []).filter(function (r) { return r.decision_note !== 'Done by a super admin'; }).forEach(function (r) { nextLog.push(fromCustomer(r)); });
    } else problems.push((res[1] && res[1].error) || 'Customer requests could not be read.');
    next.sort(function (a, b) { return String(a.at).localeCompare(String(b.at)); });
    nextLog.sort(function (a, b) { return String(b.decidedAt).localeCompare(String(a.decidedAt)); });
    items = next; log = nextLog;
    Object.keys(picked).forEach(function (k) { if (!items.some(function (it) { return keyOf(it) === k; })) delete picked[k]; });
    render();
    say(problems.join(' '), problems.length ? 'error' : '');
  }

  // ---- deciding
  async function decide(action, keys) {
    if (busy || !keys.length) return;
    var chosen = items.filter(function (it) { return keys.indexOf(keyOf(it)) >= 0; });
    if (!chosen.length) return;
    var note = '';
    if (action === 'REJECT') {
      note = window.prompt('Reject ' + chosen.length + (chosen.length === 1 ? ' request' : ' requests') + '?\n\nA note for the admin (optional):', '');
      if (note === null) return;
    } else if (chosen.length > 1 && !window.confirm('Approve ' + chosen.length + ' requests?\n\nEntries are deleted and customer changes are saved. This cannot be undone.')) {
      return;
    } else if (chosen.length === 1 && chosen[0].kind === 'ENTRY' && !window.confirm('Approve removing this entry of ' + chosen[0].title + '?\n\nIt is deleted completely, with its photos. This cannot be undone.')) {
      return;
    }
    busy = true; render();
    say((action === 'APPROVE' ? 'Approving ' : 'Rejecting ') + chosen.length + '…');
    var L = lab(), done = 0, failed = [];
    // Entry removals one by one; customer requests together
    for (var i = 0; i < chosen.length; i++) {
      var it = chosen[i];
      if (it.kind !== 'ENTRY') continue;
      var r = await L.decideRemoval(it.id, action === 'APPROVE', note);
      if (r && r.success) { done++; if (action === 'APPROVE' && r.request && window.dropRemovedEntry) { try { window.dropRemovedEntry(r.request.workflow_id); } catch (e) {} } }
      else failed.push(it.title + ': ' + ((r && r.error) || 'failed'));
    }
    var cust = chosen.filter(function (it) { return it.kind !== 'ENTRY'; });
    if (cust.length) {
      var c = await L.decideCustomerRequests(action, cust.map(function (it) { return it.id; }), note);
      if (c && c.success) {
        done += (c.done || []).length;
        (c.failed || []).forEach(function (f) {
          var it2 = cust.find(function (x) { return x.id === f.id; });
          failed.push((it2 ? it2.title : 'Request') + ': ' + f.error);
        });
      } else failed.push((c && c.error) || 'Customer requests failed.');
    }
    busy = false;
    keys.forEach(function (k) { delete picked[k]; });
    await load(true);
    if (typeof window.ssrCloudSyncNow === 'function') { try { window.ssrCloudSyncNow(false); } catch (e) {} }
    var verb = action === 'APPROVE' ? 'Approved' : 'Rejected';
    if (failed.length) say(verb + ' ' + done + '. Not done: ' + failed.join('; '), 'error');
    else say(verb + ' ' + done + (done === 1 ? ' request.' : ' requests.'), 'ok');
  }

  function bind() {
    var view = $('view-approvals');
    if (!view || view.dataset.bound) return;
    view.dataset.bound = '1';
    view.addEventListener('click', function (e) {
      var f = e.target.closest('[data-appr-filter]');
      if (f) { filter = f.getAttribute('data-appr-filter'); render(); return; }
      var b = e.target.closest('[data-do]');
      if (b && !b.disabled) { decide(b.getAttribute('data-do'), [b.getAttribute('data-key')]); return; }
    });
    view.addEventListener('change', function (e) {
      var p = e.target.closest('[data-pick]');
      if (p) { if (p.checked) picked[p.getAttribute('data-pick')] = true; else delete picked[p.getAttribute('data-pick')]; render(); return; }
      if (e.target.id === 'appr-select-all') {
        var on = e.target.checked;
        shown().forEach(function (it) { if (on) picked[keyOf(it)] = true; else delete picked[keyOf(it)]; });
        render();
      }
    });
    $('appr-approve-sel').addEventListener('click', function () { decide('APPROVE', Object.keys(picked)); });
    $('appr-reject-sel').addEventListener('click', function () { decide('REJECT', Object.keys(picked)); });
  }

  function start() {
    bind();
    var maybe = function () { if (/^#\/approvals/.test(location.hash)) load(); };
    window.addEventListener('hashchange', maybe);
    maybe();
    // The badge in the menu: checked every minute (MASTER super admins only)
    setTimeout(function () { load(true); }, 3000);
    if (!timer) timer = setInterval(function () { if (!document.hidden) load(true); }, 60000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.SSRApprovals = {
    load: function () { return load(false); },
    // For trying the page with sample requests
    _show: function (pending, decided) { bind(); items = pending.map(function (r) { return r.kind === 'ENTRY_RAW' ? fromRemoval(r) : fromCustomer(r); }); log = (decided || []).map(fromCustomer); render(); }
  };
})();
