/**
 * SSR Bullion — 3D gold bar on a touchstone.
 * Bundled by `npm run build:3d` into js/vendor/ingot-scene.min.js (tree-shaken Three.js).
 *
 *   const scene = mountIngot(container, { compact: false });
 *   scene.celebrate();   // spin + lift (successful sign-in)
 *   scene.shake();       // short shake (rejected sign-in)
 *   scene.pulse();       // gold glow (dashboard: new batch arrived)
 *   scene.dispose();
 *
 * Theme follows <html data-theme>. Pauses offscreen / in hidden tabs.
 * Honours prefers-reduced-motion (static, no idle motion). Returns null without WebGL.
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, CanvasTexture,
  MeshPhysicalMaterial, MeshBasicMaterial, Color, PMREMGenerator, DirectionalLight,
  SRGBColorSpace, LinearSRGBColorSpace, NeutralToneMapping, Euler, MathUtils, Vector2
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const BAR = { w: 1.8, h: 0.36, d: 0.86 };

const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

function canvasTex(w, h, draw, colorSpace) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = colorSpace || LinearSRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Engraving for the top face: frosted lettering (rough + recessed) on a polished field. */
function engravingTexture() {
  return canvasTex(2048, 1024, (g, W, H) => {
    g.scale(2, 2); W /= 2; H /= 2;
    g.filter = 'blur(0.6px)';
    g.fillStyle = 'rgb(40,40,40)';           // polished field: low roughness, high surface
    g.fillRect(0, 0, W, H);
    const ink = 'rgb(150,150,150)';          // frosted lettering: rougher, recessed (negative bump)
    g.fillStyle = ink; g.strokeStyle = ink;
    g.textAlign = 'center'; g.textBaseline = 'middle';

    // Frame
    g.lineWidth = 8;
    g.strokeRect(70, 52, W - 140, H - 104);

    // BIS-style triangle mark
    g.lineWidth = 9; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(205, 160); g.lineTo(265, 262); g.lineTo(145, 262); g.closePath(); g.stroke();
    g.beginPath(); g.arc(205, 232, 11, 0, Math.PI * 2); g.fill();

    g.font = '600 46px Geist, "Segoe UI", sans-serif';
    g.fillText('SSR BULLION', W / 2 + 70, 140);
    g.font = '700 128px Geist, "Segoe UI", sans-serif';
    g.fillText('999.9', W / 2 + 70, 250);
    g.font = '600 40px Geist, "Segoe UI", sans-serif';
    g.fillText('FINE GOLD', W / 2 + 70, 344);
    g.font = '500 30px "Geist Mono", Consolas, monospace';
    g.fillText('ASSAYER  ·  HUID A7K2Q9', W / 2, 408);
  });
}

/** The touchstone streak: gold rubbed across the stone. */
function streakTexture() {
  return canvasTex(512, 128, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) {
      const x = 30 + Math.random() * (W - 60);
      const y = H / 2 + (Math.random() - 0.5) * 34 * Math.sin((x / W) * Math.PI);
      g.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.6})`;
      g.fillRect(x, y, 2 + Math.random() * 16, 1 + Math.random() * 3);
    }
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createLinearGradient(0, 0, W, 0);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.15, 'rgba(0,0,0,1)');
    fade.addColorStop(0.8, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade; g.fillRect(0, 0, W, H);
  }, SRGBColorSpace);
}

function shadowTexture() {
  return canvasTex(256, 256, (g, W, H) => {
    const r = g.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, W / 2);
    r.addColorStop(0, 'rgba(0,0,0,0.55)');
    r.addColorStop(0.55, 'rgba(0,0,0,0.18)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, W, H);
  }, SRGBColorSpace);
}

/** Cast-bar silhouette: a rounded box whose top tapers in, like a real poured ingot. */
function ingotGeometry() {
  const geo = new RoundedBoxGeometry(BAR.w, BAR.h, BAR.d, 5, 0.045);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + BAR.h / 2) / BAR.h;         // 0 at base, 1 at top
    p.setX(i, p.getX(i) * (1 - 0.13 * t));
    p.setZ(i, p.getZ(i) * (1 - 0.2 * t));
  }
  p.needsUpdate = true;
  return geo;
}

const PALETTES = {
  dark: { stone: 0x14181e, stoneRough: 0.62, stoneCoat: 0.35, streak: 1.0, exposure: 1.0 },
  light: { stone: 0xe6e9ef, stoneRough: 0.32, stoneCoat: 0.6, streak: 0.9, exposure: 1.05 }
};

export function mountIngot(container, opts = {}) {
  const compact = !!opts.compact;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }
  if (!renderer.getContext()) return null;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environment = envTex;
  scene.environmentRotation = new Euler(0, 0, 0);

  const camera = new PerspectiveCamera(compact ? 26 : 28, 1, 0.1, 50);

  // --- Materials
  const gold = new MeshPhysicalMaterial({
    color: new Color().setRGB(1.0, 0.66, 0.22, LinearSRGBColorSpace),
    metalness: 1, roughness: 0.14, envMapIntensity: 1.55,
    emissive: new Color(0xffb84d), emissiveIntensity: 0
  });
  const engraving = engravingTexture();
  const goldTop = gold.clone();
  goldTop.roughnessMap = engraving;
  goldTop.bumpMap = engraving;
  goldTop.bumpScale = -2.2;

  // RoundedBoxGeometry keeps BoxGeometry's face groups: +y (top) is group 2.
  const bar = new Mesh(ingotGeometry(), [gold, gold, goldTop, gold, gold, gold]);

  const stoneMat = new MeshPhysicalMaterial({ color: PALETTES.dark.stone, roughness: 0.62, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.45 });
  const stone = new Mesh(new RoundedBoxGeometry(compact ? 2.6 : 3.3, 0.22, compact ? 1.5 : 1.95, 4, 0.07), stoneMat);
  stone.position.y = -BAR.h / 2 - 0.11;

  const streakMat = new MeshPhysicalMaterial({
    map: streakTexture(), transparent: true, depthWrite: false,
    color: new Color().setRGB(1.0, 0.74, 0.32, LinearSRGBColorSpace), metalness: 1, roughness: 0.45
  });
  const streak = new Mesh(new PlaneGeometry(1.25, 0.3), streakMat);
  streak.rotation.x = -Math.PI / 2;
  streak.rotation.z = 0.12;
  streak.position.set(compact ? 0.55 : 0.75, -BAR.h / 2 + 0.002, compact ? 0.5 : 0.68);
  if (compact) streak.visible = false;

  const shadow = new Mesh(new PlaneGeometry(2.6, 1.6), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -BAR.h / 2 + 0.003;

  const key = new DirectionalLight(0xffe2b0, 2.6);
  key.position.set(2.5, 4, 3);
  const rim = new DirectionalLight(0xbcd2ff, 0.6);
  rim.position.set(-3, 2, -3);

  const barPivot = new Group();
  barPivot.add(bar);
  const rig = new Group();
  rig.add(stone, streak, shadow, barPivot);
  scene.add(rig, key, rim);

  // --- Theme
  function setTheme(theme) {
    const p = PALETTES[theme === 'light' ? 'light' : 'dark'];
    stoneMat.color.set(p.stone);
    stoneMat.roughness = p.stoneRough;
    stoneMat.clearcoat = p.stoneCoat;
    streakMat.opacity = p.streak;
    renderer.toneMappingExposure = p.exposure;
    requestRender();
  }
  const themeObs = new MutationObserver(() => setTheme(document.documentElement.getAttribute('data-theme')));
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // --- Size
  function resize() {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the bar framed on narrow (portrait) stages by pulling the camera back.
    const cs = getComputedStyle(container);
    const fit = parseFloat(cs.getPropertyValue('--ingot-dist')) || (compact ? 4.1 : 6.4);
    const lookY = parseFloat(cs.getPropertyValue('--ingot-look-y')) || 0;
    const dist = camera.aspect < 1 ? fit / Math.max(camera.aspect, 0.55) * 0.82 : fit;
    camera.position.set(0, dist * 0.42, dist);
    camera.lookAt(0, lookY, 0);
    camera.updateProjectionMatrix();
    requestRender();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // --- Pointer: the studio light sweeps with the cursor; the stone tilts slightly.
  const pointer = new Vector2(0, 0);
  const pointerSmooth = new Vector2(0, 0);
  const onPointer = (e) => {
    const r = container.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    requestRender();
  };
  if (!reduced) window.addEventListener('pointermove', onPointer, { passive: true });

  // --- Timeline state
  const start = performance.now();
  let celebrateAt = -1, shakeAt = -1, pulseAt = -1;

  function frame(now) {
    const t = (now - start) / 1000;

    // Intro: the bar is lowered onto the stone.
    const intro = reduced ? 1 : Math.min(t / 1.6, 1);
    const drop = 1 - easeOutBack(Math.min(intro * 1.05, 1));
    barPivot.position.y = drop * 1.4;
    barPivot.rotation.y = (reduced ? 0 : -0.9 * (1 - easeOutExpo(intro))) + 0.0;

    // Idle: a slow, quiet turn.
    const idle = reduced ? 0 : Math.sin(t * 0.35) * 0.32;
    pointerSmooth.lerp(pointer, reduced ? 1 : 0.06);
    rig.rotation.y = -0.45 + idle + pointerSmooth.x * 0.18;
    rig.rotation.x = pointerSmooth.y * 0.06;
    scene.environmentRotation.y = pointerSmooth.x * 1.2 + t * (reduced ? 0 : 0.05);
    key.position.x = 2.5 + pointerSmooth.x * 2.5;

    // Celebrate: lift and full turn.
    if (celebrateAt >= 0) {
      const c = Math.min((now - celebrateAt) / 1100, 1);
      const e = easeInOutCubic(c);
      barPivot.rotation.y += e * Math.PI * 2;
      barPivot.position.y += Math.sin(c * Math.PI) * 0.35;
      gold.emissiveIntensity = goldTop.emissiveIntensity = Math.sin(c * Math.PI) * 0.18;
      if (c >= 1) celebrateAt = -1;
    }
    // Shake: a short, decaying sideways wobble.
    if (shakeAt >= 0) {
      const s = Math.min((now - shakeAt) / 520, 1);
      barPivot.position.x = Math.sin(s * Math.PI * 6) * 0.06 * (1 - s);
      if (s >= 1) { shakeAt = -1; barPivot.position.x = 0; }
    }
    // Pulse: a single warm glow.
    if (pulseAt >= 0) {
      const q = Math.min((now - pulseAt) / 900, 1);
      gold.emissiveIntensity = goldTop.emissiveIntensity = Math.sin(q * Math.PI) * 0.35;
      if (q >= 1) pulseAt = -1;
    }

    renderer.render(scene, camera);
  }

  // --- Loop control: run only while visible; under reduced motion render on demand.
  let raf = 0, visible = true, pending = false;
  const animating = () => !reduced || celebrateAt >= 0 || shakeAt >= 0 || pulseAt >= 0;
  // Adaptive resolution: drop pixel ratio if frames run slow on weaker hardware.
  let last = 0, slow = 0, pr = renderer.getPixelRatio();
  function adapt(now) {
    if (last) {
      const dt = now - last;
      slow = dt > 28 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45 && pr > 1) { pr = Math.max(1, pr * 0.75); renderer.setPixelRatio(pr); resize(); slow = 0; }
    }
    last = now;
  }
  function loop(now) {
    raf = 0;
    adapt(now);
    frame(now);
    if (visible && !document.hidden && animating()) raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); }
  function requestRender() {
    if (raf || pending) return;
    pending = true;
    requestAnimationFrame((now) => { pending = false; if (!raf) frame(now); });
  }
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((en) => en.isIntersecting);
    if (visible) kick();
  });
  io.observe(container);
  const onVis = () => { if (!document.hidden) kick(); };
  document.addEventListener('visibilitychange', onVis);

  setTheme(document.documentElement.getAttribute('data-theme') || opts.theme || 'dark');
  resize();
  kick();

  return {
    canvas,
    celebrate() { celebrateAt = performance.now(); kick(); },
    shake() { shakeAt = performance.now(); kick(); },
    pulse() { pulseAt = performance.now(); kick(); },
    setTheme,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect(); themeObs.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onPointer);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => { ['map', 'roughnessMap', 'bumpMap'].forEach((k) => m[k] && m[k].dispose()); m.dispose(); });
      });
      envTex.dispose(); pmrem.dispose(); renderer.dispose();
      canvas.remove();
    }
  };
}

if (typeof window !== 'undefined') window.SSRIngot = { mountIngot };
