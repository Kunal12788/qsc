/* Confirming a step's work with the employee's emailed code.
   The final confirm of every step (Assay centre receive ... Delivery (assay centre)) is refused
   by the server until the 6-digit code emailed to the employee on it is typed. When that
   happens, supabase-client.js calls SSRActionCode.ask(): this window emails the code, asks for
   it, and gives it back so the confirm is sent again with it. Cancel = not confirmed. */
(function () {
  'use strict';

  var box = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lab() { return window.LabSupabase || null; }

  function build() {
    if (box) return box;
    box = document.createElement('div');
    box.className = 'ac-back';
    box.hidden = true;
    box.innerHTML =
      '<div class="ac-card" role="dialog" aria-modal="true" aria-labelledby="ac-title" aria-describedby="ac-sub">' +
      '  <h2 class="ac-title" id="ac-title">Confirm with your code</h2>' +
      '  <p class="ac-sub" id="ac-sub"></p>' +
      '  <p class="ac-who" id="ac-who"></p>' +
      '  <label class="ac-label" for="ac-code">6-digit code from the email</label>' +
      '  <input class="ac-code" id="ac-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" placeholder="••••••">' +
      '  <p class="ac-msg" id="ac-msg" role="status" aria-live="polite"></p>' +
      '  <div class="ac-acts">' +
      '    <button type="button" class="ac-btn ac-btn--ghost" id="ac-cancel">Cancel</button>' +
      '    <button type="button" class="ac-btn ac-btn--ghost" id="ac-resend">Send a new code</button>' +
      '    <button type="button" class="ac-btn ac-btn--go" id="ac-ok">Confirm</button>' +
      '  </div>' +
      '</div>';
    document.body.appendChild(box);
    return box;
  }
  function $(id) { return document.getElementById(id); }
  function say(text, kind) { var m = $('ac-msg'); m.textContent = text || ''; m.className = 'ac-msg' + (kind ? ' is-' + kind : ''); }

  // Emails a code -> { challenge, sentTo, label, employeeName } or { error }
  async function sendCode(info) {
    var L = lab();
    if (!L || typeof L.requestActionCode !== 'function') return { error: 'Not connected to the cloud.' };
    var r = await L.requestActionCode(info.employeeId, info.action, info.ref);
    if (!r || !r.success || !r.challenge) return { error: (r && r.error) || 'The code could not be sent. Try again.' };
    return r;
  }

  // info: the server's answer (action, label, employeeId, ref, code, error)
  // state: the last answer given (to type again after a wrong code), or null
  // -> Promise<{ code, challenge } | null>
  function ask(info, state) {
    build();
    return new Promise(function (resolve) {
      var challenge = state && state.challenge;
      var sentTo = state && state.sentTo;
      var label = info.label || 'this step';
      var done = false;
      var input = $('ac-code');
      var okBtn = $('ac-ok'), resendBtn = $('ac-resend'), cancelBtn = $('ac-cancel');

      function finish(value) {
        if (done) return;
        done = true;
        box.hidden = true;
        document.removeEventListener('keydown', onKey, true);
        okBtn.onclick = resendBtn.onclick = cancelBtn.onclick = null;
        input.oninput = null;
        resolve(value);
      }
      async function submit() {
        var code = input.value.replace(/\D/g, '');
        if (code.length !== 6) { say('Type all 6 digits.', 'bad'); input.focus(); return; }
        if (!challenge) { say('Send a code first.', 'bad'); return; }
        // Checked with the server first: a wrong code never lets the work go on
        var L = lab();
        if (L && typeof L.checkActionCode === 'function') {
          okBtn.disabled = resendBtn.disabled = true;
          say('Checking the code…');
          var r = await L.checkActionCode(info.employeeId, info.action, info.ref, code, challenge);
          okBtn.disabled = resendBtn.disabled = false;
          if (!r || !r.success || !r.ok) {
            var why = (r && r.data && r.data.code) || (r && r.code) || '';
            var left = r && r.data && r.data.triesLeft;
            if (why === 'ACTION_CODE_EXPIRED' || why === 'ACTION_CODE_INVALID') { say(((r && r.error) || 'The code has expired.') + ' Press "Send a new code".', 'bad'); }
            else say(((r && r.error) || 'That code is not right.') + (left != null ? ' ' + left + ' tries left.' : ''), 'bad');
            input.select();
            return;
          }
        }
        finish({ code: code, challenge: challenge, sentTo: sentTo });
      }
      async function newCode() {
        okBtn.disabled = resendBtn.disabled = true;
        say('Sending the code…');
        var r = await sendCode(info);
        okBtn.disabled = resendBtn.disabled = false;
        if (r.error) { say(r.error, 'bad'); return; }
        challenge = r.challenge; sentTo = r.sentTo;
        $('ac-sub').textContent = 'We emailed a 6-digit code to ' + (sentTo || 'the employee') + '. It works for 10 minutes.';
        if (r.employeeName) $('ac-who').innerHTML = 'Employee <b>' + esc(info.employeeId) + '</b> · ' + esc(r.employeeName);
        say('Code sent. Check the email.', 'ok');
        input.value = '';
        input.focus();
      }
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); finish(null); }
        else if (e.key === 'Enter' && document.activeElement === input) { e.preventDefault(); submit(); }
      }

      $('ac-title').textContent = 'Confirm ' + label;
      $('ac-who').innerHTML = 'Employee <b>' + esc(info.employeeId || '') + '</b>';
      $('ac-sub').textContent = sentTo ? 'We emailed a 6-digit code to ' + sentTo + '.' : '';
      input.value = '';
      okBtn.onclick = submit;
      resendBtn.onclick = newCode;
      cancelBtn.onclick = function () { finish(null); };
      input.oninput = function () { input.value = input.value.replace(/\D/g, '').slice(0, 6); if (input.value.length === 6) say(''); };
      document.addEventListener('keydown', onKey, true);
      box.hidden = false;
      setTimeout(function () { input.focus(); }, 30);

      var c = String(info.code || '');
      if (c === 'ACTION_CODE_WRONG' && challenge) {
        say((info.error || 'That code is not right.') + (info.triesLeft != null ? ' ' + info.triesLeft + ' tries left.' : ''), 'bad');
      } else {
        // First time, or the code expired / was for something else: email a new one
        if (c !== 'ACTION_CODE_REQUIRED' && info.error) say(info.error, 'bad');
        challenge = null;
        newCode();
      }
    });
  }

  window.SSRActionCode = { ask: ask };
})();
