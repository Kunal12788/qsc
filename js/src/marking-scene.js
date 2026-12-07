/**
 * SSR Bullion — laser-marking bench (sign-in page, light theme).
 * A 22K gold band ring turns on a porcelain turntable while a fibre-laser head
 * engraves the three parts of a BIS hallmark onto it: the BIS triangle, the purity
 * grade (22K916) and a six-character HUID. The HUID is completed by the person typing
 * their staff ID, so signing in finishes the mark.
 *
 * Bundled by `npm run build:3d` into js/vendor/marking-scene.min.js.
 *
 *   const bench = mountMarkingBench(el, { onState });
 *   bench.setHuid('7K2Q');   // engrave / re-engrave HUID characters
 *   bench.arm(true);         // aiming beam on (password field focused)
 *   bench.success();         // final pass + celebratory turn
 *   bench.error();           // red flicker + shake
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, CylinderGeometry, TorusGeometry, PlaneGeometry,
  CanvasTexture, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, Color, PMREMGenerator,
  DirectionalLight, SRGBColorSpace, LinearSRGBColorSpace, NeutralToneMapping, AdditiveBlending, BackSide,
  BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, Sprite, SpriteMaterial, Vector3, Quaternion
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const ALPHA = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
/** Deterministic HUID characters from what is typed (never shows the typed text itself). */
export function huidFrom(text) {
  let out = '';
  const s = String(text || '');
  for (let i = 0; i < Math.min(6, s.length); i++) out += ALPHA[(s.charCodeAt(i) * 31 + i * 17 + 7) % ALPHA.length];
  return out;
}

// Ring geometry (world units)
const R = 1.0;      // outer radius
const r = 0.86;     // inner radius
const H = 0.5;      // band height
// Engraving canvas: aspect matches the band's circumference / height, so glyphs are not stretched.
const CW = 2048;
const CH = Math.round(CW * H / (2 * Math.PI * R)); // ≈ 163

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function radialTexture(inner, outer) {
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner); grad.addColorStop(0.35, outer); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

export function mountMarkingBench(container, opts = {}) {
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const onState = typeof opts.onState === 'function' ? opts.onState : () => {};

  let renderer;
  try { renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return null; }
  if (!renderer.getContext()) return null;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' });
  container.appendChild(canvas);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environment = envTex;
  const camera = new PerspectiveCamera(28, 1, 0.1, 50);

  // ---------------------------------------------------------------- Engraving
  const engraveCanvas = makeCanvas(CW, CH);
  const eg = engraveCanvas.getContext('2d');
  const engraveTex = new CanvasTexture(engraveCanvas);
  engraveTex.colorSpace = LinearSRGBColorSpace;
  engraveTex.anisotropy = 8;

  const FONT_SANS = '600 92px Geist, "Segoe UI", sans-serif';
  const FONT_MONO = '600 88px "Geist Mono", Consolas, monospace';
  // Items in engraving order: BIS triangle, purity "22K916", then six HUID slots.
  const items = [];
  function layout() {
    items.length = 0;
    eg.font = FONT_SANS;
    const triW = 96;
    const purity = '22K916';
    const pW = [...purity].map((ch) => eg.measureText(ch).width + 2);
    eg.font = FONT_MONO;
    const hW = eg.measureText('M').width + 6;
    const gapA = 44, gapB = 60;
    const total = triW + gapA + pW.reduce((a, b) => a + b, 0) + gapB + hW * 6;
    let x = (CW - total) / 2;
    items.push({ kind: 'tri', x, w: triW, p: 0, want: false, group: 'bis' }); x += triW + gapA;
    [...purity].forEach((ch, i) => { items.push({ kind: 'char', ch, font: FONT_SANS, x, w: pW[i], p: 0, want: false, group: 'purity' }); x += pW[i]; });
    x += gapB;
    for (let i = 0; i < 6; i++) { items.push({ kind: 'char', ch: '', font: FONT_MONO, x, w: hW, p: 0, want: false, group: 'huid', slot: i }); x += hW; }
  }

  function drawEngraving() {
    eg.setTransform(1, 0, 0, 1, 0, 0);
    eg.fillStyle = 'rgb(38,38,38)';          // polished field (low roughness, raised)
    eg.fillRect(0, 0, CW, CH);
    eg.fillStyle = eg.strokeStyle = 'rgb(170,170,170)'; // frosted, recessed laser mark
    eg.textBaseline = 'middle';
    eg.textAlign = 'left';
    for (const it of items) {
      if (it.p <= 0) continue;
      eg.save();
      eg.beginPath(); eg.rect(it.x - 6, 0, it.w * it.p + 12, CH); eg.clip();
      if (it.kind === 'tri') {
        const cx = it.x + it.w / 2, top = CH * 0.2, bot = CH * 0.8;
        eg.lineWidth = 9; eg.lineJoin = 'round';
        eg.beginPath(); eg.moveTo(cx, top); eg.lineTo(it.x + it.w - 6, bot); eg.lineTo(it.x + 6, bot); eg.closePath(); eg.stroke();
        eg.beginPath(); eg.arc(cx, bot - 22, 8, 0, Math.PI * 2); eg.fill();
      } else if (it.ch) {
        eg.font = it.font;
        eg.fillText(it.ch, it.x + 1, CH / 2 + 4);
      }
      eg.restore();
    }
    engraveTex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- Materials
  const goldColor = new Color().setRGB(1.0, 0.66, 0.24, LinearSRGBColorSpace);
  const goldOuter = new MeshPhysicalMaterial({
    color: goldColor, metalness: 1, roughness: 1, roughnessMap: engraveTex,
    bumpMap: engraveTex, bumpScale: -1.6, envMapIntensity: 1.5,
    emissive: new Color(0xffb84d), emissiveIntensity: 0
  });
  const gold = new MeshPhysicalMaterial({ color: goldColor, metalness: 1, roughness: 0.16, envMapIntensity: 1.5, emissive: new Color(0xffb84d), emissiveIntensity: 0 });
  const goldInner = gold.clone(); goldInner.side = BackSide; goldInner.roughness = 0.24;

  // ---------------------------------------------------------------- Ring
  const ring = new Group();
  const outer = new Mesh(new CylinderGeometry(R, R, H, 256, 1, true), goldOuter);
  const inner = new Mesh(new CylinderGeometry(r, r, H, 128, 1, true), goldInner);
  const edgeGeo = new TorusGeometry((R + r) / 2, (R - r) / 2, 24, 160);
  const edgeTop = new Mesh(edgeGeo, gold); edgeTop.rotation.x = Math.PI / 2; edgeTop.position.y = H / 2;
  const edgeBot = new Mesh(edgeGeo, gold); edgeBot.rotation.x = Math.PI / 2; edgeBot.position.y = -H / 2;
  ring.add(outer, inner, edgeTop, edgeBot);
  const ringBaseY = H / 2 + (R - r) / 2;
  ring.position.y = ringBaseY;

  // Porcelain turntable + soft contact shadow
  const table = new Mesh(new CylinderGeometry(1.75, 1.8, 0.12, 128),
    new MeshPhysicalMaterial({ color: 0xf6f7f9, roughness: 0.32, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
  table.position.y = -0.06;
  const shadowTex = radialTexture('rgba(10,20,35,0.38)', 'rgba(10,20,35,0.14)');
  const shadow = new Mesh(new PlaneGeometry(2.8, 2.8), new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002;
  const turntable = new Group();
  turntable.add(table, shadow, ring);

  // ---------------------------------------------------------------- Laser head
  const contactLocal = new Vector3(0, 0, R + 0.004);           // front of the band, mid height (ring space)
  const head = new Group();
  const steel = new MeshStandardMaterial({ color: 0x2b2b30, metalness: 0.7, roughness: 0.35 });
  const body = new Mesh(new CylinderGeometry(0.17, 0.17, 0.62, 48), steel);
  const nozzle = new Mesh(new CylinderGeometry(0.07, 0.11, 0.16, 32), new MeshStandardMaterial({ color: 0x111820, metalness: 0.8, roughness: 0.25 }));
  nozzle.position.y = -0.38;
  const band = new Mesh(new CylinderGeometry(0.175, 0.175, 0.05, 48), new MeshStandardMaterial({ color: 0xb8892b, metalness: 1, roughness: 0.3 }));
  band.position.y = 0.12;
  const led = new Mesh(new CylinderGeometry(0.018, 0.018, 0.02, 16), new MeshBasicMaterial({ color: 0x3a4252 }));
  led.rotation.x = Math.PI / 2; led.position.set(0, 0.2, 0.172);
  head.add(body, nozzle, band, led);
  const headPos = new Vector3(0.75, 1.95, 1.35);
  head.scale.setScalar(0.78);

  const beamMat = new MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
  const beam = new Mesh(new CylinderGeometry(0.008, 0.012, 1, 12, 1, true), beamMat);
  const glow = new Sprite(new SpriteMaterial({ map: radialTexture('rgba(255,255,240,1)', 'rgba(255,150,60,0.55)'), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0 }));
  glow.scale.set(0.34, 0.34, 1);

  // Sparks
  const N = 90;
  const sPos = new Float32Array(N * 3), sVel = new Float32Array(N * 3), sLife = new Float32Array(N), sCol = new Float32Array(N * 3);
  const sparkGeo = new BufferGeometry();
  sparkGeo.setAttribute('position', new Float32BufferAttribute(sPos, 3));
  sparkGeo.setAttribute('color', new Float32BufferAttribute(sCol, 3));
  const sparks = new Points(sparkGeo, new PointsMaterial({ size: 0.028, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false }));
  let sparkCursor = 0;

  const key = new DirectionalLight(0xfff3e0, 1.8); key.position.set(2.5, 4, 3);
  const fill = new DirectionalLight(0xdce8ff, 0.6); fill.position.set(-3, 2, 1);
  scene.add(turntable, head, beam, glow, sparks, key, fill);

  // ---------------------------------------------------------------- State
  let laserArmed = false;
  let mode = 'idle';           // idle | success | error
  let modeAt = 0;
  let spin = 0;                // extra turn during success
  let ringAngle = 0;
  let lastGroupState = '';
  const t0 = performance.now();

  function want(group, on) { items.forEach((it) => { if (it.group === group) it.want = on; }); }
  function currentItem() { return items.find((it) => it.want && it.p < 1 && (it.kind === 'tri' || it.ch)); }
  function thetaForX(x) { return (x / CW) * Math.PI * 2; }
  function markCentre() {
    const shown = items.filter((it) => it.p > 0);
    const list = shown.length ? shown : items.slice(0, 7);
    const a = list[0], b = list[list.length - 1];
    return thetaForX((a.x + b.x + b.w) / 2);
  }

  function reportState() {
    const g = (name) => {
      const list = items.filter((it) => it.group === name && (it.kind === 'tri' || it.ch || it.want));
      if (!list.length) return 'pending';
      if (list.every((it) => it.p >= 1)) return 'done';
      return list.some((it) => it.p > 0) ? 'marking' : 'pending';
    };
    const huid = items.filter((it) => it.group === 'huid').map((it) => (it.p >= 1 ? it.ch : '')).join('|');
    const s = `${g('bis')}/${g('purity')}/${huid}`;
    if (s === lastGroupState) return;
    lastGroupState = s;
    onState({ bis: g('bis'), purity: g('purity'), huid: items.filter((it) => it.group === 'huid').map((it) => ({ ch: it.ch, done: it.p >= 1, marking: it.p > 0 && it.p < 1 })) });
  }

  function emitSparks(origin, count) {
    for (let k = 0; k < count; k++) {
      const i = sparkCursor; sparkCursor = (sparkCursor + 1) % N;
      sPos[i * 3] = origin.x; sPos[i * 3 + 1] = origin.y; sPos[i * 3 + 2] = origin.z;
      const a = Math.random() * Math.PI * 2;
      const sp = 0.6 + Math.random() * 1.4;
      sVel[i * 3] = Math.cos(a) * sp * 0.6;
      sVel[i * 3 + 1] = 0.4 + Math.random() * 1.2;
      sVel[i * 3 + 2] = 0.5 + Math.random() * 1.0;
      sLife[i] = 0.35 + Math.random() * 0.35;
    }
  }

  // ---------------------------------------------------------------- Size
  function resize() {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const cs = getComputedStyle(container);
    const fit = parseFloat(cs.getPropertyValue('--bench-dist')) || 7.4;
    const lookY = parseFloat(cs.getPropertyValue('--bench-look-y'));
    const dist = camera.aspect < 1 ? (fit / Math.max(camera.aspect, 0.6)) * 0.85 : fit;
    const ly = isFinite(lookY) ? lookY : 0.2;
    camera.position.set(0, ly + dist * 0.3, dist);
    camera.lookAt(0, ly, 0);
    camera.updateProjectionMatrix();
    requestRender();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // ---------------------------------------------------------------- Frame
  const tmp = new Vector3(), tmp2 = new Vector3(), up = new Vector3(0, 1, 0), q = new Quaternion();
  let last = t0;
  let dirty = true;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = (now - t0) / 1000;

    // Advance engraving
    const it = currentItem();
    let engraving = false;
    if (it) {
      engraving = true;
      it.p = reduced ? 1 : Math.min(1, it.p + dt / (it.kind === 'tri' ? 0.75 : 0.26));
      dirty = true;
    }
    if (dirty) { drawEngraving(); dirty = false; reportState(); }

    // Turntable angle: follow the laser while engraving, otherwise sway around the mark
    let target;
    if (engraving) target = -thetaForX(it.x + it.w * it.p);
    else target = -markCentre() + (reduced ? 0 : Math.sin(t * 0.45) * 0.38);
    if (mode === 'success') {
      const s = Math.min((now - modeAt) / 1400, 1);
      spin = easeInOutCubic(s) * Math.PI * 2;
    }
    ringAngle += (target - ringAngle) * (reduced ? 1 : Math.min(1, dt * 5));
    turntable.rotation.y = ringAngle - spin;

    // Shake on error
    let shakeX = 0;
    if (mode === 'error') {
      const e = Math.min((now - modeAt) / 600, 1);
      shakeX = Math.sin(e * Math.PI * 7) * 0.05 * (1 - e);
      if (e >= 1) mode = 'idle';
    }
    turntable.position.x = shakeX;

    // Laser head: bob slightly toward the work when active
    const active = engraving || laserArmed || mode === 'success';
    const contactWorld = tmp.copy(contactLocal);
    contactWorld.y += ringBaseY;
    head.position.copy(headPos).add(tmp2.set(0, active ? -0.08 : 0, 0));
    const dir = tmp2.copy(contactWorld).sub(head.position).normalize();
    q.setFromUnitVectors(up.set(0, -1, 0), dir);
    head.quaternion.copy(q);
    const nozzleTip = head.position.clone().add(dir.clone().multiplyScalar(0.46 * head.scale.x));
    const len = nozzleTip.distanceTo(contactWorld);
    beam.position.copy(nozzleTip).add(contactWorld).multiplyScalar(0.5);
    beam.scale.set(1, len, 1);
    beam.quaternion.setFromUnitVectors(up.set(0, 1, 0), dir.clone().negate());

    // Beam / glow intensity
    let beamOpacity = 0, glowOpacity = 0;
    let red = false;
    if (engraving) { beamOpacity = 0.75 + Math.random() * 0.2; glowOpacity = 0.85 + Math.random() * 0.15; }
    else if (laserArmed) { beamOpacity = 0.22 + Math.sin(t * 5) * 0.06; glowOpacity = 0.25; }
    if (mode === 'success') { const s = (now - modeAt) / 1400; if (s < 0.45) { beamOpacity = 0.9; glowOpacity = 1; } }
    if (mode === 'error') { red = true; const e = (now - modeAt) / 600; const on = Math.floor(e * 6) % 2 === 0; beamOpacity = on ? 0.9 : 0.05; glowOpacity = on ? 0.6 : 0; }
    beamMat.opacity = beamOpacity;
    beamMat.color.set(red ? 0xff1f1f : 0xff3b2f);
    glow.material.opacity = glowOpacity;
    glow.position.copy(contactWorld).add(tmp2.set(0, 0, 0.02));
    led.material.color.set(engraving ? 0xff4436 : laserArmed ? 0xffb02e : 0x3a4252);

    // Gold warmth while marking, flash on success
    let emissive = engraving ? 0.05 : 0;
    if (mode === 'success') emissive = Math.max(0, Math.sin(Math.min((now - modeAt) / 1400, 1) * Math.PI)) * 0.22;
    gold.emissiveIntensity = goldOuter.emissiveIntensity = goldInner.emissiveIntensity = emissive;

    // Sparks
    if (engraving && !reduced) emitSparks(contactWorld, 3);
    for (let i = 0; i < N; i++) {
      if (sLife[i] > 0) {
        sLife[i] -= dt;
        sVel[i * 3 + 1] -= 4.2 * dt;
        sPos[i * 3] += sVel[i * 3] * dt; sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt; sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
        const l = Math.max(0, sLife[i] / 0.6);
        sCol[i * 3] = 1 * l; sCol[i * 3 + 1] = 0.72 * l; sCol[i * 3 + 2] = 0.35 * l;
      } else { sCol[i * 3] = sCol[i * 3 + 1] = sCol[i * 3 + 2] = 0; }
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.color.needsUpdate = true;

    renderer.render(scene, camera);
    return engraving || mode !== 'idle' || laserArmed || sLife.some((v) => v > 0);
  }

  // ---------------------------------------------------------------- Loop
  let raf = 0, visible = true, pending = false;
  function loop(now) {
    raf = 0;
    const busy = frame(now);
    if (visible && !document.hidden && (!reduced || busy)) raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); }
  function requestRender() {
    if (raf || pending) return;
    pending = true;
    requestAnimationFrame((now) => { pending = false; if (!raf) frame(now); });
  }
  const io = new IntersectionObserver((en) => { visible = en.some((e) => e.isIntersecting); if (visible) kick(); });
  io.observe(container);
  const onVis = () => { if (!document.hidden) kick(); };
  document.addEventListener('visibilitychange', onVis);

  // Fonts must be ready before glyphs are measured and engraved.
  const fontsReady = document.fonts && document.fonts.load
    ? Promise.all([document.fonts.load(FONT_SANS, '22K916'), document.fonts.load(FONT_MONO, 'ABC123')]).catch(() => {})
    : Promise.resolve();
  layout();
  drawEngraving();
  resize();
  kick();
  fontsReady.then(() => {
    layout(); drawEngraving();
    // The bench starts by marking the BIS logo and purity, as every piece does.
    setTimeout(() => { want('bis', true); want('purity', true); kick(); }, reduced ? 0 : 700);
  });

  return {
    canvas,
    setHuid(chars) {
      const s = String(chars || '').slice(0, 6);
      items.filter((it) => it.group === 'huid').forEach((it) => {
        const ch = s[it.slot] || '';
        if (ch !== it.ch) { it.ch = ch; it.p = 0; }
        it.want = Boolean(ch);
      });
      dirty = true; kick();
    },
    arm(on) { laserArmed = Boolean(on); kick(); },
    success() { mode = 'success'; modeAt = performance.now(); items.forEach((it) => { if (it.want) it.p = Math.max(it.p, 0.999); }); kick(); },
    error() { mode = 'error'; modeAt = performance.now(); kick(); },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => { ['map', 'roughnessMap', 'bumpMap'].forEach((k) => m[k] && m[k].dispose()); m.dispose(); });
      });
      envTex.dispose(); pmrem.dispose(); renderer.dispose(); canvas.remove();
    }
  };
}

if (typeof window !== 'undefined') window.SSRMarkingBench = { mountMarkingBench, huidFrom };
