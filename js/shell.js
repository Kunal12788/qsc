/**
 * SSR Bullion — app shell behaviour.
 * Breadcrumb, theme switch, tab bar for phones/tablets, rail indicator,
 * avatar initials, command palette keyboard navigation.
 * Business logic stays in app.js; this file only reacts to navigateTo() via SSRShell.onRoute.
 */
(function () {
  'use strict';

  const ROUTES = {
    dashboard: { group: 'Overview', title: 'Dashboard', icon: 'space_dashboard', short: 'Home' },
    assay_center_receive: { group: 'Workflow · Stage 1', title: 'Assay centre receive', icon: 'photo_camera_front', short: 'Assay in' },
    center_image_receive: { group: 'Workflow · Stage 2', title: 'Centre image', icon: 'photo_library', short: 'Image' },
    receive: { group: 'Workflow · Stage 3', title: 'Receive batch', icon: 'move_to_inbox', short: 'Receive' },
    'tag-generation': { group: 'Workflow · Stage 4', title: 'Tag generation', icon: 'sell', short: 'Tags' },
    'bill-generation': { group: 'Workflow · Stage 5', title: 'Bill generation', icon: 'receipt_long', short: 'Bill' },
    delivery: { group: 'Workflow · Stage 6', title: 'Delivery', icon: 'local_shipping', short: 'Delivery' },
    'delivery-assay': { group: 'Workflow · Stage 7', title: 'Delivery (assay centre)', icon: 'verified_user', short: 'Verify' },
    'records-history': { group: 'Ledger', title: 'Records', icon: 'history_edu', short: 'Records' },
    'customer-information': { group: 'Ledger', title: 'Customers', icon: 'storefront', short: 'Customers' },
    settings: { group: 'Ledger', title: 'Settings', icon: 'tune', short: 'Settings' },
    'access-restricted': { group: 'Access', title: 'Not available for this role', icon: 'lock', short: 'Locked' },
    'sign-in': { group: '', title: 'Sign in', icon: 'login', short: 'Sign in' }
  };
  // Tab bar priority: the busiest counter tasks first.
  const TAB_PRIORITY = ['dashboard', 'receive', 'tag-generation', 'bill-generation', 'assay_center_receive', 'center_image_receive', 'delivery', 'delivery-assay', 'records-history', 'settings'];

  const $ = (id) => document.getElementById(id);
  const M = () => window.SSRMotion;
  let currentRoute = 'dashboard';
  let hasRouted = false;

  /* ------------------------------------------------------------ Theme -- */
  function applyTheme(theme, persist) {
    document.documentElement.setAttribute('data-theme', theme);
    if (persist) { try { localStorage.setItem('ssr-theme', theme); } catch (e) { /* storage unavailable */ } }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b0f14' : '#0e1c2f');
    const btn = $('theme-toggle');
    if (btn) btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    window.dispatchEvent(new CustomEvent('ssr:theme', { detail: { theme } }));
  }

  function toggleTheme(evt) {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    const reduced = M() ? M().reduced : true;
    if (!document.startViewTransition || reduced) { applyTheme(next, true); return; }
    // Circular reveal from the toggle button.
    const r = evt && evt.currentTarget ? evt.currentTarget.getBoundingClientRect() : { left: innerWidth - 40, top: 30, width: 0, height: 0 };
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => applyTheme(next, true));
    vt.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 650, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(() => {});
  }

  /* ------------------------------------------------------- Breadcrumb -- */
  function setCrumb(route) {
    const meta = ROUTES[route] || ROUTES.dashboard;
    const g = $('shell-crumb-group');
    const t = $('shell-crumb-title');
    if (g) g.textContent = meta.group;
    if (t) t.textContent = meta.title;
    document.title = `${meta.title} · SSR Bullion`;
  }

  function setDate() {
    const el = $('header-live-date');
    if (!el) return;
    const now = new Date();
    const day = $('header-date-day');
    const weekday = $('header-date-weekday');
    const month = $('header-date-month');
    if (day) day.textContent = String(now.getDate());
    if (weekday) weekday.textContent = now.toLocaleDateString('en-IN', { weekday: 'long' });
    if (month) month.textContent = now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    el.setAttribute('datetime', now.toISOString().slice(0, 10));
    el.setAttribute('aria-label', now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
  }

  /* ----------------------------------------------------------- Avatars -- */
  function initials(name) {
    const parts = String(name || '').replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean);
    if (!parts.length) return '·';
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }
  function syncAvatars() {
    document.querySelectorAll('[data-initials-for]').forEach((av) => {
      const src = $(av.getAttribute('data-initials-for'));
      if (src) av.textContent = initials(src.textContent);
    });
  }

  /* ---------------------------------------------------------- Tab bar -- */
  function isVisibleNav(path) {
    const link = document.querySelector(`#desktop-nav-links [data-path="${path}"]`);
    return link && link.style.display !== 'none' && !link.classList.contains('hidden');
  }

  function buildTabs() {
    const bar = $('bottom-tabs');
    if (!bar) return;
    const visible = TAB_PRIORITY.filter(isVisibleNav);
    const picks = visible.slice(0, 4);
    const signature = picks.join('|');
    if (bar.dataset.sig !== signature) {
      bar.dataset.sig = signature;
      bar.innerHTML = '<span class="shell-tab-indicator" aria-hidden="true"></span>' + picks.map((p) => {
        const m = ROUTES[p];
        return `<a class="shell-tab" href="#/${p}" data-tab="${p}"><span class="material-symbols-outlined" aria-hidden="true">${m.icon}</span><span>${m.short}</span></a>`;
      }).join('') + '<button type="button" class="shell-tab" data-tab="__more" aria-label="All modules"><span class="material-symbols-outlined" aria-hidden="true">menu</span><span>More</span></button>';
      bar.querySelectorAll('a.shell-tab').forEach((a) => {
        a.addEventListener('click', (e) => { e.preventDefault(); if (window.navigateTo) window.navigateTo(a.dataset.tab); });
      });
      bar.querySelector('[data-tab="__more"]').addEventListener('click', () => { if (window.openMobileDrawer) window.openMobileDrawer(); });
    }
    markTabs();
  }

  function markTabs() {
    const bar = $('bottom-tabs');
    if (!bar) return;
    let active = null;
    bar.querySelectorAll('.shell-tab').forEach((t) => {
      const on = t.dataset.tab === currentRoute;
      if (on) { t.setAttribute('aria-current', 'page'); active = t; } else t.removeAttribute('aria-current');
    });
    if (!active) active = bar.querySelector('[data-tab="__more"]');
    if (M() && bar.offsetParent !== null) M().moveTabIndicator(bar.querySelector('.shell-tab-indicator'), active);
  }

  /* ---------------------------------------------------- Rail indicator -- */
  function placeRailIndicator() {
    const nav = $('desktop-nav-links');
    if (!nav || !M()) return;
    M().moveRailIndicator(nav, nav.querySelector('.nav-link[aria-current="page"]'));
  }

  /* ------------------------------------------------- Command palette ---- */
  function initPaletteKeys() {
    const modal = $('global-search-modal');
    const input = $('global-search-input');
    if (!modal || !input) return;
    let idx = -1;
    const items = () => Array.from(modal.querySelectorAll('.search-item'));
    const mark = () => items().forEach((el, i) => {
      el.classList.toggle('is-active', i === idx);
      if (i === idx) el.scrollIntoView({ block: 'nearest' });
    });
    input.addEventListener('input', () => { idx = items().length ? 0 : -1; requestAnimationFrame(mark); });
    input.addEventListener('keydown', (e) => {
      const list = items();
      if (!list.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); idx = (idx + 1) % list.length; mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); idx = (idx - 1 + list.length) % list.length; mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); (list[Math.max(idx, 0)]).click(); }
    });
    modal.addEventListener('mousedown', (e) => { if (e.target === modal) modal.classList.add('hidden'); });
    // Reset highlight each time the palette opens.
    new MutationObserver(() => {
      if (!modal.classList.contains('hidden')) {
        idx = 0;
        requestAnimationFrame(mark);
        if (M() && !M().reduced && window.gsap) {
          window.gsap.fromTo(modal.firstElementChild, { y: -10, scale: 0.98, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.35, ease: 'expo.out' });
        }
      }
    }).observe(modal, { attributes: true, attributeFilter: ['class'] });
  }

  /* ------------------------------------------------- Workflow stepper --- */
  const STAGES = ['assay_center_receive', 'center_image_receive', 'receive', 'tag-generation', 'bill-generation', 'delivery', 'delivery-assay'];
  function renderStepper(route, view) {
    if (!view) return;
    const host = view.querySelector('[data-stage-stepper]');
    if (!host) return;
    host.innerHTML = STAGES.map((path, i) => {
      const m = ROUTES[path];
      const here = path === route;
      const allowed = isVisibleNav(path);
      return (i ? '<span class="stage-step-sep" aria-hidden="true"></span>' : '') +
        `<button type="button" class="stage-step" data-go="${path}"${here ? ' aria-current="step"' : ''}${allowed || here ? '' : ' disabled'} title="Stage ${i + 1}: ${m.title}">` +
        `<span class="stage-step-num">${i + 1}</span><span class="stage-step-label">${m.title}</span></button>`;
    }).join('');
    host.querySelectorAll('[data-go]').forEach((b) => {
      b.addEventListener('click', () => { if (b.dataset.go !== route && window.navigateTo) window.navigateTo(b.dataset.go); });
    });
    const cur = host.querySelector('[aria-current]');
    if (cur && host.scrollWidth > host.clientWidth) host.scrollLeft = cur.offsetLeft - 16;
  }

  /* --------------------------------------------------------- Lifecycle -- */
  function onRoute(route, view) {
    currentRoute = route;
    renderStepper(route, view);
    setCrumb(route);
    buildTabs();
    placeRailIndicator();
    syncAvatars();
    // First screen paints immediately; the entrance plays on later screen changes.
    if (M() && route !== 'sign-in' && hasRouted) M().enterView(view);
    hasRouted = true;
    window.dispatchEvent(new CustomEvent('ssr:route', { detail: { route, view } }));
  }

  // Reveal Material Symbols once the font is ready (stylesheets are parsed by now), 3s fallback.
  function revealIcons() {
    const done = () => document.documentElement.classList.add('icons-ready');
    setTimeout(done, 3500);
    if (!document.fonts || !document.fonts.load) { done(); return; }
    const loadFont = () => document.fonts.load('24px "Material Symbols Outlined"', 'home').then(done, done);
    // The icon stylesheet loads without blocking paint; wait for its @font-face rule first.
    const link = document.querySelector('link[href*="Material+Symbols"]');
    if (link && link.media === 'print') link.addEventListener('load', loadFont, { once: true });
    else loadFont();
  }

  function init() {
    revealIcons();
    setDate();
    setInterval(setDate, 60000); // keeps the date right on screens left open past midnight
    applyTheme(document.documentElement.getAttribute('data-theme') || 'light', false);
    const tbtn = $('theme-toggle');
    if (tbtn) tbtn.addEventListener('click', toggleTheme);

    // Follow the OS theme until the person picks one.
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        let saved = null;
        try { saved = localStorage.getItem('ssr-theme'); } catch (err) { /* ignore */ }
        if (!saved) applyTheme(e.matches ? 'dark' : 'light', false);
      });
    }

    // Remember the collapsed rail between visits.
    const toggle = $('sidebar-toggle-btn');
    try { if (localStorage.getItem('ssr-rail-collapsed') === '1' && innerWidth >= 1024) document.body.classList.add('sidebar-collapsed'); } catch (e) { /* ignore */ }
    if (toggle) toggle.addEventListener('click', () => {
      try { localStorage.setItem('ssr-rail-collapsed', document.body.classList.contains('sidebar-collapsed') ? '1' : '0'); } catch (e) { /* ignore */ }
    });
    const rail = $('app-sidebar');
    if (rail) rail.addEventListener('transitionend', (e) => { if (e.propertyName === 'width') placeRailIndicator(); });

    // Names arrive asynchronously from Supabase; keep avatar initials in step.
    ['sidebar-user-name', 'mobile-drawer-user-name'].forEach((id) => {
      const el = $(id);
      if (el) new MutationObserver(syncAvatars).observe(el, { childList: true, characterData: true, subtree: true });
    });
    // Role switches change which modules are visible.
    const nav = $('desktop-nav-links');
    // Only react to nav links being shown/hidden — never to the indicator's own style changes.
    let navQueued = false;
    if (nav) new MutationObserver((records) => {
      if (navQueued || !records.some((r) => r.target.classList && r.target.classList.contains('nav-link'))) return;
      navQueued = true;
      requestAnimationFrame(() => { navQueued = false; buildTabs(); placeRailIndicator(); });
    }).observe(nav, { attributes: true, subtree: true, attributeFilter: ['style', 'class'] });

    let rz;
    window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { placeRailIndicator(); markTabs(); }, 120); });

    initPaletteKeys();
    syncAvatars();
    buildTabs();
    requestAnimationFrame(placeRailIndicator);
  }

  /* ------------------------------------------------------- App colour -- */
  // Picked in Settings → Company Logo & Branding, saved on this device.
  const ACCENTS = ['orange', 'green'];
  function getAccent() {
    let a = null;
    try { a = localStorage.getItem('ssr_accent'); } catch (e) { /* ignore */ }
    return ACCENTS.includes(a) ? a : 'orange';
  }
  function syncAccentPicker(accent) {
    document.querySelectorAll('input[name="app-accent"]').forEach((r) => { r.checked = r.value === accent; });
  }
  function setAccent(accent) {
    if (!ACCENTS.includes(accent)) accent = 'orange';
    if (accent === 'orange') document.documentElement.removeAttribute('data-accent');
    else document.documentElement.setAttribute('data-accent', accent);
    try { localStorage.setItem('ssr_accent', accent); } catch (e) { /* ignore */ }
    syncAccentPicker(accent);
    window.dispatchEvent(new CustomEvent('ssr:accent', { detail: { accent } }));
  }
  window.setAccent = setAccent;
  document.addEventListener('DOMContentLoaded', () => syncAccentPicker(getAccent()));
  // Another tab (or the sign-in page) changed it: follow along.
  window.addEventListener('storage', (e) => { if (e.key === 'ssr_accent') setAccent(e.newValue); });

  window.SSRShell = { onRoute, applyTheme, toggleTheme, setAccent, getAccent, ROUTES };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
