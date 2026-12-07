/* Page guard: no right-click or long-press menu, no developer-tools or view-source shortcuts.
   Loaded first on every page. This raises the bar for casual users; it cannot stop someone
   who opens developer tools from the browser's own menu, so real security stays on the server. */
(function () {
  'use strict';
  if (window.__ssrGuard) return;
  window.__ssrGuard = true;

  function block(e) {
    e.preventDefault();
    e.stopPropagation();
    return false;
  }

  // Right-click menu, and the long-press menu on phones and tablets.
  document.addEventListener('contextmenu', block, true);

  // Dragging images or links out of the page (another way to save them).
  document.addEventListener('dragstart', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'IMG' || t.tagName === 'A' || t.tagName === 'svg')) block(e);
  }, true);

  // Keyboard shortcuts for developer tools, view source, save and print.
  document.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    var mod = e.ctrlKey || e.metaKey;
    if (k === 'f12' || e.keyCode === 123) return block(e);
    // Ctrl+Shift+I / J / C / K (Chrome, Edge, Firefox), Cmd+Option+I / J / C / U (Mac)
    if (mod && (e.shiftKey || e.altKey) && ['i', 'j', 'c', 'k', 'u', 'e', 'm'].indexOf(k) !== -1) return block(e);
    // View source, save page, print
    if (mod && !e.shiftKey && ['u', 's', 'p'].indexOf(k) !== -1) return block(e);
  }, true);

  // Stop the long-press text-selection and "copy / share" callouts on phones,
  // while keeping typing, selecting and pasting inside form fields.
  var css = document.createElement('style');
  css.textContent =
    'html, body { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }' +
    'input, textarea, select, [contenteditable], [contenteditable] * { -webkit-touch-callout: default; -webkit-user-select: text; user-select: text; }' +
    'img, svg, a { -webkit-user-drag: none; }';
  (document.head || document.documentElement).appendChild(css);
})();
