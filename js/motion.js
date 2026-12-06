/**
 * SSR Bullion — motion layer (GSAP).
 * One library, a few deliberate moments:
 *   - view entrance when a screen opens
 *   - the gold rail / tab indicator gliding to the active item
 *   - numbers counting up when data arrives
 *   - toasts springing in
 *   - the hallmark stamp when work is committed (save, tag, verify)
 * Everything collapses to instant or a plain fade under prefers-reduced-motion.
 */
(function () {
  'use strict';

  const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const hasGsap = () => typeof window.gsap !== 'undefined';
  const reduced = () => mq.matches || !hasGsap();

  if (hasGsap() && window.Flip) window.gsap.registerPlugin(window.Flip);
  // Animations must finish on time even when frames are slow, so content is never left hidden.
  if (hasGsap()) window.gsap.ticker.lagSmoothing(0);
  if (hasGsap() && window.CustomEase) {
    window.gsap.registerPlugin(window.CustomEase);
    window.CustomEase.create('ssrPress', 'M0,0 C0.5,0 0.72,0.86 1,1');
  }

  let viewTween = null;

  /** Entrance for a screen: its top-level blocks rise into place in sequence. */
  function enterView(view) {
    if (!view) return;
    const blocks = Array.from(view.children).filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!blocks.length) return;
    if (viewTween) viewTween.progress(1).kill();
    if (reduced()) {
      if (hasGsap()) window.gsap.set(blocks, { clearProps: 'opacity,transform,visibility' });
      return;
    }
    viewTween = window.gsap.fromTo(
      blocks.slice(0, 10),
      { autoAlpha: 0, y: 14 },
      {
        autoAlpha: 1, y: 0, duration: 0.6, ease: 'expo.out', stagger: 0.05,
        clearProps: 'opacity,transform,visibility'
      }
    );
    countUpWithin(view);
  }

  /** Glide an indicator bar to sit beside `target` inside `container` (vertical rail). */
  function moveRailIndicator(container, target) {
    if (!container) return;
    const bar = container.querySelector('.rail-indicator');
    if (!bar) return;
    if (!target || target.offsetParent === null) {
      if (hasGsap()) window.gsap.to(bar, { opacity: 0, duration: 0.2 });
      else bar.style.opacity = '0';
      return;
    }
    container.classList.add('has-indicator');
    const y = target.offsetTop + 8;
    const h = Math.max(target.offsetHeight - 16, 12);
    if (reduced()) {
      if (hasGsap()) window.gsap.set(bar, { y, height: h, opacity: 1 });
      else Object.assign(bar.style, { transform: `translateY(${y}px)`, height: h + 'px', opacity: '1' });
      return;
    }
    const first = !bar.dataset.placed;
    bar.dataset.placed = '1';
    window.gsap.to(bar, {
      y, height: h, opacity: 1,
      duration: first ? 0 : 0.55,
      ease: 'expo.out',
      overwrite: true
    });
  }

  /** Same idea along the bottom tab bar (horizontal). */
  function moveTabIndicator(bar, target) {
    if (!bar) return;
    if (!target) { bar.style.opacity = '0'; return; }
    const x = target.offsetLeft + target.offsetWidth / 2 - bar.offsetWidth / 2;
    if (reduced()) { Object.assign(bar.style, { transform: `translateX(${x}px)`, opacity: '1' }); return; }
    const first = !bar.dataset.placed;
    bar.dataset.placed = '1';
    window.gsap.to(bar, { x, opacity: 1, duration: first ? 0 : 0.5, ease: 'expo.out', overwrite: true });
  }

  /** Count a number up to its value. Keeps the element's formatting (decimals, grouping). */
  function countUp(el, to, opts) {
    if (!el) return;
    const o = Object.assign({ duration: 1.1, decimals: null, prefix: '', suffix: '' }, opts || {});
    const target = typeof to === 'number' ? to : parseFloat(String(el.textContent).replace(/[^0-9.\-]/g, ''));
    if (!isFinite(target)) return;
    const decimals = o.decimals != null ? o.decimals : ((String(to != null ? to : el.textContent).split('.')[1] || '').replace(/[^0-9]/g, '').length);
    const fmt = (v) => o.prefix + v.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + o.suffix;
    if (reduced() || target === 0) { el.textContent = fmt(target); return; }
    const state = { v: 0 };
    window.gsap.to(state, {
      v: target, duration: o.duration, ease: 'expo.out',
      onUpdate: () => { el.textContent = fmt(state.v); },
      onComplete: () => { el.textContent = fmt(target); }
    });
  }

  function countUpWithin(root) {
    root.querySelectorAll('[data-count-up]').forEach((el) => countUp(el));
  }

  /** Toast entrance / exit. */
  function toastIn(el) {
    if (reduced()) { el.style.opacity = '1'; return; }
    window.gsap.fromTo(el, { y: 18, scale: 0.96, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.55, ease: 'back.out(1.7)' });
  }
  function toastOut(el, done) {
    if (reduced()) { done(); return; }
    window.gsap.to(el, { y: 8, autoAlpha: 0, duration: 0.25, ease: 'power2.in', onComplete: done });
  }

  /**
   * The hallmark stamp — the app's signature moment.
   * SSRMotion.stamp({ title: 'Batch saved', sub: 'REC-10948', mark: '916' })
   */
  function stamp(opts) {
    const o = Object.assign({ title: 'Saved', sub: '', mark: 'BIS' }, opts || {});
    const layer = document.createElement('div');
    layer.className = 'ssr-stamp-layer';
    layer.setAttribute('role', 'status');
    layer.setAttribute('aria-live', 'polite');
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    layer.innerHTML = `
      <div class="ssr-stamp">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <defs>
            <linearGradient id="stampGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#f7dea5"/><stop offset=".5" stop-color="#e2b65a"/><stop offset="1" stop-color="#8a6417"/>
            </linearGradient>
            <clipPath id="stampClip"><circle cx="50" cy="50" r="44"/></clipPath>
          </defs>
          <circle class="stamp-ring" cx="50" cy="50" r="44" fill="none" stroke="url(#stampGold)" stroke-width="3"/>
          <circle cx="50" cy="50" r="37" fill="none" stroke="url(#stampGold)" stroke-width="1" opacity=".6"/>
          <path class="stamp-tri" d="M50 24 L68 55 H32 Z" fill="none" stroke="url(#stampGold)" stroke-width="3.2" stroke-linejoin="round"/>
          <text x="50" y="74" text-anchor="middle" font-family="Geist Mono, monospace" font-weight="600" font-size="12" fill="url(#stampGold)" letter-spacing="1">${esc(o.mark)}</text>
          <g clip-path="url(#stampClip)"><rect class="stamp-sheen" x="-60" y="0" width="30" height="100" fill="#fff" opacity=".55" transform="skewX(-20)"/></g>
        </svg>
        <div class="ssr-stamp-title">${esc(o.title)}</div>
        ${o.sub ? `<div class="ssr-stamp-sub">${esc(o.sub)}</div>` : ''}
      </div>`;
    document.body.appendChild(layer);
    const card = layer.querySelector('.ssr-stamp');
    const remove = () => layer.remove();

    if (reduced()) {
      card.style.opacity = '0';
      card.style.transition = 'opacity .2s';
      requestAnimationFrame(() => { card.style.opacity = '1'; });
      setTimeout(() => { card.style.opacity = '0'; setTimeout(remove, 220); }, 1300);
      return;
    }

    const g = window.gsap;
    const ring = layer.querySelector('.stamp-ring');
    const tri = layer.querySelector('.stamp-tri');
    const ringLen = 2 * Math.PI * 44;
    g.set(ring, { strokeDasharray: ringLen, strokeDashoffset: ringLen });
    g.set(tri, { strokeDasharray: 110, strokeDashoffset: 110 });

    g.timeline({ onComplete: remove })
      // The press: comes down from above, hits, and squashes slightly.
      .fromTo(card, { autoAlpha: 0, scale: 1.45, rotate: -9, y: -18, filter: 'blur(6px)' },
        { autoAlpha: 1, scale: 1, rotate: -3, y: 0, filter: 'blur(0px)', duration: 0.3, ease: 'ssrPress' })
      .to(card, { scaleX: 1.04, scaleY: 0.96, duration: 0.07, ease: 'power2.out' })
      .to(card, { scaleX: 1, scaleY: 1, rotate: 0, duration: 0.6, ease: 'elastic.out(1, 0.45)' })
      // The impression: ring and triangle ink in, then a single gold sheen.
      .to(ring, { strokeDashoffset: 0, duration: 0.55, ease: 'power3.out' }, '-=0.62')
      .to(tri, { strokeDashoffset: 0, duration: 0.45, ease: 'power3.out' }, '-=0.45')
      .fromTo(layer.querySelector('.stamp-sheen'), { x: 0 }, { x: 190, duration: 0.7, ease: 'power2.inOut' }, '-=0.2')
      .to(card, { autoAlpha: 0, y: 10, scale: 0.98, duration: 0.3, ease: 'power2.in' }, '+=0.75');
  }

  /** Brief highlight to show what changed after an action (e.g. a row that was just added). */
  function flash(el) {
    if (!el || reduced()) return;
    window.gsap.fromTo(el, { backgroundColor: 'rgba(226, 182, 90, 0.28)' }, { backgroundColor: 'rgba(226, 182, 90, 0)', duration: 1.4, ease: 'power2.out', clearProps: 'backgroundColor' });
  }

  /** Stagger a set of freshly rendered items (vault seats, queue rows). */
  function cascade(items, opts) {
    const list = Array.from(items || []);
    if (!list.length || reduced()) return;
    const o = Object.assign({ y: 8, stagger: 0.012, duration: 0.45 }, opts || {});
    window.gsap.fromTo(list, { autoAlpha: 0, y: o.y, scale: 0.96 }, {
      autoAlpha: 1, y: 0, scale: 1, duration: o.duration, ease: 'expo.out',
      stagger: { each: o.stagger, from: o.from || 'start' }, clearProps: 'opacity,transform,visibility'
    });
  }

  window.SSRMotion = {
    get reduced() { return reduced(); },
    enterView, moveRailIndicator, moveTabIndicator, countUp, countUpWithin,
    toastIn, toastOut, stamp, flash, cascade
  };
})();
