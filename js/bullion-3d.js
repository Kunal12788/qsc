/**
 * SSR Bullion — Interactive 3D Sovereign Gold Ingot & BIS Assay Viewer
 * Built with Three.js following React Three Fiber v9 rendering principles
 * (clamped DPR, ACESFilmicToneMapping, SRGBColorSpace, delta animation, auto-pause when hidden).
 */
(function () {
  'use strict';

  var PURITY_PRESETS = {
    '24K': { label: '24K • 999.9 FINE', color: 0xf4c44e, emissive: 0x2a1800, metalness: 0.96, roughness: 0.16, clearcoat: 0.35, rate: '999.9', karat: '24K BULLION' },
    '22K': { label: '22K • 916 CROWN',  color: 0xe2af48, emissive: 0x241300, metalness: 0.92, roughness: 0.22, clearcoat: 0.25, rate: '916.0', karat: '22K HALLMARK' },
    '18K': { label: '18K • 750 ATELIER', color: 0xdeb97a, emissive: 0x1c1208, metalness: 0.88, roughness: 0.26, clearcoat: 0.20, rate: '750.0', karat: '18K STUDDED' }
  };

  function createIngotGeometry(THREE) {
    // Tapered trapezoid bullion bar profile
    var shape = new THREE.Shape();
    var w = 1.9, h = 0.88, r = 0.14;
    shape.moveTo(-w + r, -h);
    shape.lineTo(w - r, -h);
    shape.quadraticCurveTo(w, -h, w, -h + r);
    shape.lineTo(w, h - r);
    shape.quadraticCurveTo(w, h, w - r, h);
    shape.lineTo(-w + r, h);
    shape.quadraticCurveTo(-w, h, -w, h - r);
    shape.lineTo(-w, -h + r);
    shape.quadraticCurveTo(-w, -h, -w + r, -h);

    var geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.56,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.14,
      bevelSegments: 5,
      curveSegments: 16
    });
    geom.center();

    // Slight trapezoidal draft on front face vertices
    var pos = geom.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var z = pos.getZ(i);
      if (z > 0.05) {
        var factor = 0.88;
        pos.setX(i, pos.getX(i) * factor);
        pos.setY(i, pos.getY(i) * (0.91));
      }
    }
    geom.computeVertexNormals();
    return geom;
  }

  function createStampTexture(THREE, preset) {
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#0e1522';
    ctx.fillRect(0, 0, 512, 256);

    // Subtle brushed grain
    ctx.strokeStyle = 'rgba(243, 211, 130, 0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, 484, 228);

    // BIS Hallmarking triangle mark
    ctx.beginPath();
    ctx.moveTo(96, 74);
    ctx.lineTo(132, 138);
    ctx.lineTo(60, 138);
    ctx.closePath();
    ctx.strokeStyle = '#f3d382';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(96, 117, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#f3d382';
    ctx.fill();

    ctx.fillStyle = '#fceab8';
    ctx.font = '700 34px "Sora", "Inter", sans-serif';
    ctx.fillText('SSR BULLION', 162, 102);

    ctx.fillStyle = '#f3d382';
    ctx.font = '700 44px "JetBrains Mono", monospace';
    ctx.fillText(preset.rate + ' Au', 162, 162);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(preset.karat + '  •  BIS #AHC-88492', 60, 206);

    var tex = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function initBullion3D(containerId) {
    var host = document.getElementById(containerId);
    if (!host || host.dataset.r3fMounted === '1') return;
    if (!window.THREE) return;

    var THREE = window.THREE;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      return;
    }

    host.dataset.r3fMounted = '1';
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    if (THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
    }

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(36, Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight), 0.1, 100);
    camera.position.set(0, 0.45, 5.2);

    // Three-point luxury studio lighting
    var ambient = new THREE.AmbientLight(0xfff5dc, 0.75);
    scene.add(ambient);

    var keyLight = new THREE.DirectionalLight(0xffe7aa, 2.8);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    var rimLight = new THREE.DirectionalLight(0x60a5fa, 1.35);
    rimLight.position.set(-5, 2.5, -3);
    scene.add(rimLight);

    var fillLight = new THREE.PointLight(0xf3d382, 2.0, 14);
    fillLight.position.set(0, -2.2, 3.2);
    scene.add(fillLight);

    var group = new THREE.Group();
    scene.add(group);

    var activePresetKey = '22K';
    var preset = PURITY_PRESETS[activePresetKey];

    var ingotGeom = createIngotGeometry(THREE);
    var ingotMat = new THREE.MeshPhysicalMaterial({
      color: preset.color,
      emissive: preset.emissive,
      metalness: preset.metalness,
      roughness: preset.roughness,
      clearcoat: preset.clearcoat,
      clearcoatRoughness: 0.15
    });
    var ingotMesh = new THREE.Mesh(ingotGeom, ingotMat);
    group.add(ingotMesh);

    // Front engraved medallion plate on the ingot face
    var stampTex = createStampTexture(THREE, preset);
    var plateGeom = new THREE.PlaneGeometry(2.65, 1.15);
    var plateMat = new THREE.MeshStandardMaterial({
      map: stampTex,
      metalness: 0.75,
      roughness: 0.25,
      transparent: false
    });
    var plateMesh = new THREE.Mesh(plateGeom, plateMat);
    plateMesh.position.set(0, 0, 0.445);
    group.add(plateMesh);

    // Orbital calibration ring
    var ringGeom = new THREE.TorusGeometry(2.35, 0.015, 12, 96);
    var ringMat = new THREE.MeshStandardMaterial({
      color: 0xd4a853,
      metalness: 0.9,
      roughness: 0.25,
      transparent: true,
      opacity: 0.5
    });
    var ringMesh = new THREE.Mesh(ringGeom, ringMat);
    ringMesh.rotation.x = Math.PI * 0.42;
    scene.add(ringMesh);

    // Clear fallback artwork and attach canvas
    var fallback = host.querySelector('[data-r3f-fallback]');
    if (fallback) fallback.style.display = 'none';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.setAttribute('aria-label', 'Interactive 3D SSR Bullion Hallmark Gold Ingot');
    host.appendChild(renderer.domElement);

    function resize() {
      var w = host.clientWidth || 320;
      var h = host.clientHeight || 220;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    }
    resize();
    if (window.ResizeObserver) {
      new ResizeObserver(resize).observe(host);
    } else {
      window.addEventListener('resize', resize);
    }

    // Pointer interaction
    var targetRotX = 0.16;
    var targetRotY = -0.32;
    var dragging = false;
    var lastX = 0, lastY = 0;

    host.addEventListener('pointerdown', function (e) {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener('pointerup', function () { dragging = false; });
    host.addEventListener('pointermove', function (e) {
      if (dragging) {
        targetRotY += (e.clientX - lastX) * 0.012;
        targetRotX = Math.max(-0.7, Math.min(0.7, targetRotX + (e.clientY - lastY) * 0.01));
        lastX = e.clientX;
        lastY = e.clientY;
      } else {
        var rect = host.getBoundingClientRect();
        var nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        var ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
        targetRotY = nx * 0.35;
        targetRotX = 0.12 + ny * 0.18;
      }
    }, { passive: true });

    var isVisible = true;
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        isVisible = entries[0] ? entries[0].isIntersecting : true;
      }, { threshold: 0.05 }).observe(host);
    }

    var lastTime = performance.now();
    var elapsed = 0;

    function animate(now) {
      requestAnimationFrame(animate);
      if (document.hidden || !isVisible) {
        lastTime = now;
        return;
      }
      var delta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += delta;

      if (!reduce) {
        var autoY = dragging ? 0 : Math.sin(elapsed * 0.65) * 0.25;
        group.rotation.y += ((targetRotY + autoY) - group.rotation.y) * Math.min(1, delta * 5.5);
        group.rotation.x += (targetRotX - group.rotation.x) * Math.min(1, delta * 5.5);
        group.position.y = Math.sin(elapsed * 1.4) * 0.055;
        ringMesh.rotation.z += delta * 0.22;
      } else {
        group.rotation.set(0.14, -0.25, 0);
      }

      renderer.render(scene, camera);
    }
    requestAnimationFrame(animate);

    window.setBullionPurityPreset = function (key) {
      var next = PURITY_PRESETS[key];
      if (!next) return;
      activePresetKey = key;
      ingotMat.color.setHex(next.color);
      ingotMat.emissive.setHex(next.emissive);
      ingotMat.metalness = next.metalness;
      ingotMat.roughness = next.roughness;
      ingotMat.clearcoat = next.clearcoat;
      var newTex = createStampTexture(THREE, next);
      if (newTex) {
        if (plateMat.map) plateMat.map.dispose();
        plateMat.map = newTex;
        plateMat.needsUpdate = true;
      }
      document.querySelectorAll('[data-bullion-preset]').forEach(function (btn) {
        var active = btn.getAttribute('data-bullion-preset') === key;
        btn.classList.toggle('bg-[#f3d382]', active);
        btn.classList.toggle('text-[#0b101b]', active);
        btn.classList.toggle('border-[#f3d382]', active);
        btn.classList.toggle('bg-white/5', !active);
        btn.classList.toggle('text-slate-300', !active);
        btn.classList.toggle('border-white/15', !active);
      });
    };
  }

  function boot() {
    initBullion3D('dashboard-3d-vault');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  window.addEventListener('load', boot);
})();
