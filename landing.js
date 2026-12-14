import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * MediWallet Unified 60fps Stage, Smooth Scroll & Light-Mode Crystal Particle Engine
 * - Single unified requestAnimationFrame loop (Lenis + Three.js + 2D Particles)
 * - Zero layout thrashing during scroll (all DOM geometry cached on load/resize)
 * - Dual-layer zero-cost grounded shadow + Light-Mode-Only faceted crystal particles
 * - Preserves Dark Mode & /mediwallet.glb original embedded textures untouched
 */
(function initMediWalletExperience() {
  const canvas3d = document.getElementById('mediwallet-canvas');
  const stageWrapper = document.getElementById('stage-wrapper');
  const loaderEl = document.getElementById('stage-loader');
  const loaderText = document.getElementById('stage-loader-text');
  const trackEl = document.getElementById('scrollytelling-track');
  const particleCanvas = document.getElementById('mediwallet-particles');
  const particleCtx = particleCanvas ? particleCanvas.getContext('2d') : null;

  if (!canvas3d || !stageWrapper) return;

  // ── 1. Optimized Three.js Renderer (Capped 1.5x DPR, ShadowMap Disabled) ─
  const renderer = new THREE.WebGLRenderer({
    canvas: canvas3d,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = false;

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

  // ── 2. Scene, Camera & Studio Light Rig ──────────────────────────────────
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 100);
  camera.position.set(0.32, 0.34, 4.45);
  camera.lookAt(0, -0.02, 0);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe8f1f8, 1.05);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
  keyLight.position.set(-3.2, 4.8, 3.8);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.52);
  fillLight.position.set(3.8, 1.6, 2.6);
  scene.add(fillLight);

  // Clean neutral-cool top-right rim light for Light Mode cyclorama separation
  const rimLight = new THREE.DirectionalLight(0xf8fafc, 0.72);
  rimLight.position.set(3.2, 2.6, -3.4);
  scene.add(rimLight);

  // ── 3. Dual-Layer Zero-Cost Grounded Contact Shadows ─────────────────────
  function createRadialShadowTex(stops) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size * 0.48);
    stops.forEach(([offset, color]) => grad.addColorStop(offset, color));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Layer 1: Tight darker neutral-navy AO shadow hugging the base/feet
  const lightAoTex = createRadialShadowTex([
    [0, 'rgba(11, 31, 58, 0.22)'],
    [0.42, 'rgba(11, 31, 58, 0.09)'],
    [1, 'rgba(11, 31, 58, 0.0)'],
  ]);
  const darkAoTex = createRadialShadowTex([
    [0, 'rgba(2, 6, 14, 0.56)'],
    [0.45, 'rgba(2, 6, 14, 0.22)'],
    [1, 'rgba(2, 6, 14, 0.0)'],
  ]);

  // Layer 2: Wider ultra-soft directional floor shadow fading into studio floor
  const lightFloorTex = createRadialShadowTex([
    [0, 'rgba(15, 61, 104, 0.09)'],
    [0.5, 'rgba(15, 61, 104, 0.035)'],
    [1, 'rgba(15, 61, 104, 0.0)'],
  ]);
  const darkFloorTex = createRadialShadowTex([
    [0, 'rgba(2, 6, 14, 0.28)'],
    [0.5, 'rgba(2, 6, 14, 0.10)'],
    [1, 'rgba(2, 6, 14, 0.0)'],
  ]);

  const aoDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.95, 1.05),
    new THREE.MeshBasicMaterial({ map: lightAoTex, transparent: true, depthWrite: false })
  );
  aoDisc.rotation.x = -Math.PI / 2;
  aoDisc.position.y = -0.848;
  scene.add(aoDisc);

  const floorDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 1.75),
    new THREE.MeshBasicMaterial({ map: lightFloorTex, transparent: true, depthWrite: false })
  );
  floorDisc.rotation.x = -Math.PI / 2;
  floorDisc.position.set(0.08, -0.852, 0.04);
  scene.add(floorDisc);

  // ── 4. Model Pivot & Cached Geometry (Zero Scroll Layout Thrashing) ──────
  const modelPivot = new THREE.Group();
  scene.add(modelPivot);

  const REST_ROT_Y = -0.32;
  const REST_ROT_X = 0.08;

  let loadedModel = null;
  let elapsedClock = 0;
  let revealTime = 0;
  let pointerX = 0;
  let pointerY = 0;
  let dampedPointerX = 0;
  let dampedPointerY = 0;
  let isDarkTheme = document.documentElement.getAttribute('data-theme') === 'dark';
  let targetExposure = isDarkTheme ? 1.06 : 1.18;
  let trackInView = true;

  const choreographyState = {
    scrollRotationY: 0,
    scrollRotationX: 0,
    scrollScaleOffset: 0,
  };

  // Cached layout geometry — ONLY updated on load & debounced resize
  const layoutCache = {
    vh: window.innerHeight || 900,
    vw: window.innerWidth || 1440,
    heroThreshold: 500,
    screens: { sorting: null, optical: null, vault: null, voice: null },
    dockSections: [],
  };

  const dockEl = document.getElementById('quick-jump-dock');
  const dockLinks = document.querySelectorAll('.quick-jump-dock .dock-link');

  function rebuildLayoutCache() {
    const sy = window.scrollY;
    layoutCache.vh = window.innerHeight || 900;
    layoutCache.vw = window.innerWidth || 1440;

    const heroEl = document.getElementById('hero');
    if (heroEl) {
      const r = heroEl.getBoundingClientRect();
      layoutCache.heroThreshold = r.bottom + sy - layoutCache.vh * 0.45;
    }

    ['sorting', 'optical', 'vault', 'voice'].forEach((key) => {
      const el = document.getElementById(`feature-${key}`);
      if (el) {
        const r = el.getBoundingClientRect();
        layoutCache.screens[key] = { midY: r.top + sy + r.height * 0.5 };
      } else {
        layoutCache.screens[key] = null;
      }
    });

    layoutCache.dockSections = ['why-now', 'technology', 'services', 'market', 'pilot']
      .map((id) => {
        const el = document.getElementById(id);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { id, top: r.top + sy, bottom: r.bottom + sy };
      })
      .filter(Boolean);
  }

  // ── 5. Lightweight Particle System (Crystal Shards in Light, Dots in Dark)
  const LIGHT_CRYSTALS = [
    { fill: 'rgba(29, 78, 216, 0.54)', hi: 'rgba(147, 197, 253, 0.72)' },   // Clinical Blue #1D4ED8
    { fill: 'rgba(2, 132, 199, 0.50)', hi: 'rgba(125, 211, 252, 0.70)' },   // Sky Blue #0284C7
    { fill: 'rgba(15, 61, 104, 0.48)', hi: 'rgba(148, 163, 184, 0.65)' },   // Brand Navy #0F3D68
    { fill: 'rgba(5, 150, 105, 0.56)', hi: 'rgba(110, 231, 183, 0.75)' },   // Emerald #059669
    { fill: 'rgba(16, 185, 129, 0.52)', hi: 'rgba(167, 243, 208, 0.72)' },  // Emerald #10B981
  ];
  const DARK_CRYSTALS = [
    { fill: 'rgba(56, 189, 248, 0.64)', hi: 'rgba(125, 211, 252, 0.88)', edge: 'rgba(186, 230, 253, 0.72)' },  // Cyan #38BDF8
    { fill: 'rgba(96, 165, 250, 0.60)', hi: 'rgba(147, 197, 253, 0.86)', edge: 'rgba(191, 219, 254, 0.68)' },  // Ice Blue #60A5FA
    { fill: 'rgba(52, 211, 153, 0.66)', hi: 'rgba(110, 231, 183, 0.88)', edge: 'rgba(167, 243, 208, 0.74)' },  // Bright Emerald #34D399
    { fill: 'rgba(16, 185, 129, 0.62)', hi: 'rgba(110, 231, 183, 0.85)', edge: 'rgba(167, 243, 208, 0.70)' },  // Emerald #10B981
    { fill: 'rgba(125, 211, 252, 0.58)', hi: 'rgba(224, 242, 254, 0.86)', edge: 'rgba(186, 230, 253, 0.66)' }, // Ice Cyan #7DD3FC
  ];
  const CRYSTAL_TYPES = ['diamond', 'shard', 'prism'];
  const DARK_SHAPES = ['capsule', 'dot', 'ring'];
  const PARTICLE_COUNT = 56;
  const REPEL_RADIUS = 140;

  let pWidth = 0;
  let pHeight = 0;
  let activeParticleCount = PARTICLE_COUNT;
  const pMouse = { x: -9999, y: -9999, active: false };
  const particles = [];

  function resizeCanvases() {
    const vw = window.innerWidth || 1440;
    const isMobile = vw <= 767;
    const isTablet = vw > 767 && vw <= 1024;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2));
    activeParticleCount = isMobile ? 38 : PARTICLE_COUNT;

    if (isMobile) {
      camera.position.set(0.24, 0.28, 5.15);
    } else if (isTablet) {
      camera.position.set(0.28, 0.32, 4.75);
    } else {
      camera.position.set(0.32, 0.34, 4.45);
    }
    camera.lookAt(0, -0.02, 0);

    const stageW = stageWrapper.clientWidth;
    const stageH = stageWrapper.clientHeight;
    if (stageW && stageH) {
      camera.aspect = stageW / stageH;
      camera.updateProjectionMatrix();
      renderer.setSize(stageW, stageH, false);
    }

    if (particleCanvas && particleCtx) {
      const pDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75);
      pWidth = vw;
      pHeight = window.innerHeight || 844;
      particleCanvas.width = Math.floor(pWidth * pDpr);
      particleCanvas.height = Math.floor(pHeight * pDpr);
      particleCtx.setTransform(pDpr, 0, 0, pDpr, 0, 0);
    }
  }

  function seedParticles() {
    if (!particleCanvas) return;
    particles.length = 0;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const homeX = Math.random() * pWidth;
      const homeY = Math.random() * pHeight;
      particles.push({
        homeX,
        homeY,
        x: homeX,
        y: homeY,
        vx: 0,
        vy: 0,
        driftX: (Math.random() - 0.5) * 0.22,
        driftY: (Math.random() - 0.5) * 0.18,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.008,
        size: 3.2 + Math.random() * 3.8,
        crystalType: CRYSTAL_TYPES[i % 3],
        darkShape: DARK_SHAPES[i % 3],
        lightIdx: i % LIGHT_CRYSTALS.length,
        darkIdx: i % DARK_CRYSTALS.length,
      });
    }
  }

  function drawCrystal(ctx, p, isDark) {
    const c = isDark ? DARK_CRYSTALS[p.darkIdx] : LIGHT_CRYSTALS[p.lightIdx];
    const s = isDark ? p.size * 1.12 : p.size;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    if (p.crystalType === 'diamond') {
      // Faceted micro-diamond with 2-tone highlight
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.35);
      ctx.lineTo(s * 0.85, 0);
      ctx.lineTo(0, s * 1.35);
      ctx.lineTo(-s * 0.85, 0);
      ctx.closePath();
      ctx.fillStyle = c.fill;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -s * 1.35);
      ctx.lineTo(s * 0.85, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fillStyle = c.hi;
      ctx.fill();

      if (isDark && c.edge) {
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.35);
        ctx.lineTo(s * 0.85, 0);
        ctx.lineTo(0, s * 1.35);
        ctx.lineTo(-s * 0.85, 0);
        ctx.closePath();
        ctx.strokeStyle = c.edge;
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }
    } else if (p.crystalType === 'shard') {
      // Elongated crystal shard
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.8);
      ctx.lineTo(s * 0.52, -s * 0.2);
      ctx.lineTo(0, s * 1.6);
      ctx.lineTo(-s * 0.52, s * 0.1);
      ctx.closePath();
      ctx.fillStyle = c.fill;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -s * 1.8);
      ctx.lineTo(s * 0.52, -s * 0.2);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fillStyle = c.hi;
      ctx.fill();

      if (isDark && c.edge) {
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.8);
        ctx.lineTo(s * 0.52, -s * 0.2);
        ctx.lineTo(0, s * 1.6);
        ctx.lineTo(-s * 0.52, s * 0.1);
        ctx.closePath();
        ctx.strokeStyle = c.edge;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    } else {
      // 6-sided clinical prism
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const rx = Math.cos(a) * s;
        const ry = Math.sin(a) * s;
        if (k === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fillStyle = c.fill;
      ctx.fill();
      ctx.strokeStyle = isDark && c.edge ? c.edge : c.hi;
      ctx.lineWidth = isDark ? 1.05 : 0.9;
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawDarkParticle(ctx, p) {
    const color = DARK_PALETTE[p.darkIdx];
    const s = p.size * 0.72;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;

    if (p.darkShape === 'capsule') {
      const w = s * 2.2;
      const h = s * 1.0;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, h / 2);
      ctx.fill();
    } else if (p.darkShape === 'ring') {
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, s * 1.1, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function stepParticles() {
    if (!particleCtx) return;
    particleCtx.clearRect(0, 0, pWidth, pHeight);

    const limit = Math.min(activeParticleCount, particles.length);
    for (let i = 0; i < limit; i++) {
      const p = particles[i];
      p.homeX += p.driftX;
      p.homeY += p.driftY;
      if (p.homeX < -20) p.homeX = pWidth + 20;
      if (p.homeX > pWidth + 20) p.homeX = -20;
      if (p.homeY < -20) p.homeY = pHeight + 20;
      if (p.homeY > pHeight + 20) p.homeY = -20;

      if (pMouse.active) {
        const dx = p.x - pMouse.x;
        const dy = p.y - pMouse.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.1 && dist < REPEL_RADIUS) {
          const force = (1 - dist / REPEL_RADIUS) * 1.45;
          p.vx += (dx / dist) * force - (dy / dist) * force * 0.28;
          p.vy += (dy / dist) * force + (dx / dist) * force * 0.28;
        }
      }

      p.vx += (p.homeX - p.x) * 0.025;
      p.vy += (p.homeY - p.y) * 0.025;
      p.vx *= 0.88;
      p.vy *= 0.88;
      p.x += p.vx;
      p.y += p.vy;
      p.angle += p.spin;

      drawCrystal(particleCtx, p, isDarkTheme);
    }
  }

  // ── 6. Events, Debounced Resize & Track Visibility Observer ──────────────
  resizeCanvases();
  seedParticles();
  rebuildLayoutCache();

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeCanvases();
      seedParticles();
      rebuildLayoutCache();
    }, 150);
  });

  window.addEventListener('load', rebuildLayoutCache);

  if (trackEl && 'IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => {
        trackInView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 }
    ).observe(trackEl);
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      pointerX = (e.clientX / (layoutCache.vw || 1)) * 2 - 1;
      pointerY = (e.clientY / (layoutCache.vh || 1)) * 2 - 1;
      pMouse.x = e.clientX;
      pMouse.y = e.clientY;
      pMouse.active = true;
    },
    { passive: true }
  );

  window.addEventListener('mouseleave', () => {
    pMouse.active = false;
  });

  // ── 7. Load /mediwallet.glb (Original Textures Intact) ───────────────────
  const gltfLoader = new GLTFLoader();
  gltfLoader.load(
    '/mediwallet.glb',
    (gltf) => {
      loadedModel = gltf.scene;
      loadedModel.traverse((child) => {
        if (child.isMesh) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((mat) => {
            if (!mat) return;
            ['map', 'emissiveMap', 'normalMap', 'roughnessMap'].forEach((slot) => {
              if (mat[slot]) {
                mat[slot].anisotropy = maxAnisotropy;
                mat[slot].minFilter = THREE.LinearMipmapLinearFilter;
                mat[slot].magFilter = THREE.LinearFilter;
                mat[slot].needsUpdate = true;
              }
            });
            if ('roughness' in mat) mat.roughness = 0.52;
            if ('metalness' in mat) mat.metalness = 0.04;
            if ('envMapIntensity' in mat) mat.envMapIntensity = 0.55;
            mat.needsUpdate = true;
          });
        }
      });

      const box = new THREE.Box3().setFromObject(loadedModel);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = 1.82 / maxDim;

      loadedModel.scale.setScalar(scale);
      loadedModel.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

      modelPivot.rotation.set(0.16, -0.58, 0);
      modelPivot.position.set(0, -0.18, 0);
      modelPivot.scale.setScalar(1.12);
      modelPivot.add(loadedModel);

      const normalizedBox = new THREE.Box3().setFromObject(loadedModel);
      const baseY = normalizedBox.min.y - 0.045;
      aoDisc.position.y = baseY;
      floorDisc.position.y = baseY - 0.004;

      revealTime = 0;
      if (loaderEl) loaderEl.classList.add('is-hidden');
      rebuildLayoutCache();
    },
    (progress) => {
      if (loaderText && progress.total > 0) {
        const pct = Math.min(100, Math.round((progress.loaded / progress.total) * 100));
        loaderText.textContent = `Loading MediWallet Hardware (${pct}%)`;
      }
    },
    (err) => {
      console.error('Failed to load /mediwallet.glb:', err);
      if (loaderText) loaderText.textContent = 'Unable to load /mediwallet.glb';
    }
  );

  // ── 8. Zero-Thrash Scroll Choreography & Quick-Jump Dock Helper ──────────
  function getCachedScreenWeight(screenCache, scrollY) {
    if (!screenCache) return 0;
    const vh = layoutCache.vh;
    const viewportMid = scrollY + vh * 0.5;
    const centerDist = Math.abs(screenCache.midY - viewportMid);
    return Math.max(0, 1 - centerDist / (vh * 0.72));
  }

  function computeScrollTargets(scrollY) {
    if (layoutCache.vw <= 960) {
      return { posX: 0, yawOffset: 0, pitchOffset: 0, scale: 1 };
    }
    const wSort = getCachedScreenWeight(layoutCache.screens.sorting, scrollY);
    const wOpt = getCachedScreenWeight(layoutCache.screens.optical, scrollY);
    const wVault = getCachedScreenWeight(layoutCache.screens.vault, scrollY);
    const wVoice = getCachedScreenWeight(layoutCache.screens.voice, scrollY);

    return {
      posX: wSort * 0.96 - wOpt * 0.94 + wVault * 0.96 - wVoice * 0.92,
      yawOffset: wSort * 0.22 + wOpt * 0.16 + wVault * 0.24 + wVoice * 0.12,
      pitchOffset: -0.02 * (wSort + wOpt + wVault + wVoice),
      scale: 1.0 + wOpt * 0.12 + wVault * 0.04 + wVoice * 0.06,
    };
  }

  let lastDockVisible = null;
  let lastActiveDockId = null;

  function updateQuickJumpDock(scrollY) {
    if (!dockEl) return;
    const pastHero = scrollY > layoutCache.heroThreshold;
    if (pastHero !== lastDockVisible) {
      dockEl.classList.toggle('is-visible', pastHero);
      lastDockVisible = pastHero;
    }

    const probeY = scrollY + layoutCache.vh * 0.45;
    let activeId = '';
    for (let i = 0; i < layoutCache.dockSections.length; i++) {
      const s = layoutCache.dockSections[i];
      if (s.top <= probeY && s.bottom >= probeY - layoutCache.vh * 0.15) {
        activeId = s.id;
      }
    }

    if (activeId !== lastActiveDockId) {
      lastActiveDockId = activeId;
      dockLinks.forEach((link) => {
        link.classList.toggle('is-active', link.getAttribute('data-section') === activeId);
      });
    }
  }

  // ── 9. Silky Lenis Smooth Scroll (Desktop Only — Native Touch Preserved) ─
  let lenisInstance = null;
  const isTouchOrNarrow = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 960;
  if (!isTouchOrNarrow) {
    import('https://cdn.jsdelivr.net/npm/lenis@1.1.18/+esm')
      .then(({ default: Lenis }) => {
        lenisInstance = new Lenis({
          lerp: 0.09,
          smoothWheel: true,
          wheelMultiplier: 0.95,
        });
      })
      .catch(() => {
        // Native scrolling fallback if offline
      });
  }

  // ── 10. Single Master requestAnimationFrame Loop ─────────────────────────
  const clock = new THREE.Clock();

  function tick(time) {
    requestAnimationFrame(tick);
    if (lenisInstance) lenisInstance.raf(time);

    const scrollY = lenisInstance ? lenisInstance.scroll : window.scrollY;
    updateQuickJumpDock(scrollY);

    if (!trackInView) return;

    const delta = Math.min(clock.getDelta(), 0.05);
    elapsedClock += delta;

    // Frame-rate-independent exponential damping (60Hz / 120Hz / 144Hz identical)
    const ptrDamp = 1 - Math.exp(-4.2 * delta);
    const stageDamp = 1 - Math.exp(-7.5 * delta);

    renderer.toneMappingExposure = THREE.MathUtils.lerp(renderer.toneMappingExposure, targetExposure, stageDamp);
    dampedPointerX = THREE.MathUtils.lerp(dampedPointerX, pointerX, ptrDamp);
    dampedPointerY = THREE.MathUtils.lerp(dampedPointerY, pointerY, ptrDamp);

    stepParticles();

    if (loadedModel) {
      revealTime = Math.min(1.4, revealTime + delta);

      const levitationY = Math.sin(elapsedClock * 0.85) * 0.032;
      const microPitch = Math.sin(elapsedClock * 0.62) * 0.018;
      const microRoll = Math.cos(elapsedClock * 0.48) * 0.012;
      const yawDrift = Math.sin(elapsedClock * 0.52) * 0.13;

      const cursorYaw = dampedPointerX * 0.105;
      const cursorPitch = dampedPointerY * 0.07;
      const scrollTargets = computeScrollTargets(scrollY);

      const targetRotY = REST_ROT_Y + yawDrift + cursorYaw + scrollTargets.yawOffset + choreographyState.scrollRotationY;
      const targetRotX = REST_ROT_X + microPitch + cursorPitch + scrollTargets.pitchOffset + choreographyState.scrollRotationX;
      const targetScale = scrollTargets.scale + choreographyState.scrollScaleOffset;

      modelPivot.rotation.y = THREE.MathUtils.lerp(modelPivot.rotation.y, targetRotY, stageDamp);
      modelPivot.rotation.x = THREE.MathUtils.lerp(modelPivot.rotation.x, targetRotX, stageDamp);
      modelPivot.rotation.z = THREE.MathUtils.lerp(modelPivot.rotation.z, microRoll, stageDamp);
      modelPivot.position.x = THREE.MathUtils.lerp(modelPivot.position.x, scrollTargets.posX, stageDamp);
      modelPivot.position.y = THREE.MathUtils.lerp(modelPivot.position.y, levitationY, stageDamp);

      const nextScale = THREE.MathUtils.lerp(modelPivot.scale.x, targetScale, stageDamp);
      modelPivot.scale.setScalar(nextScale);

      // Sync dual-layer grounded shadows
      const floatNorm = Math.max(-1, Math.min(1, modelPivot.position.y / 0.032));
      const aoScale = nextScale * (1.0 + floatNorm * 0.05);
      const floorScale = nextScale * (1.0 + floatNorm * 0.08);
      aoDisc.position.x = modelPivot.position.x;
      aoDisc.scale.set(aoScale, aoScale, 1);
      aoDisc.material.opacity = 0.94 - floatNorm * 0.14;

      floorDisc.position.x = modelPivot.position.x + 0.08;
      floorDisc.scale.set(floorScale, floorScale, 1);
      floorDisc.material.opacity = 0.9 - floatNorm * 0.16;
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(tick);

  // ── Public API ───────────────────────────────────────────────────────────
  window.MediWalletStage = {
    setTheme(isDark) {
      isDarkTheme = Boolean(isDark);
      targetExposure = isDarkTheme ? 1.06 : 1.18;
      hemiLight.intensity = isDarkTheme ? 0.90 : 1.05;
      keyLight.intensity = isDarkTheme ? 1.42 : 1.55;
      rimLight.intensity = isDarkTheme ? 0.50 : 0.72;
      aoDisc.material.map = isDarkTheme ? darkAoTex : lightAoTex;
      aoDisc.material.needsUpdate = true;
      floorDisc.material.map = isDarkTheme ? darkFloorTex : lightFloorTex;
      floorDisc.material.needsUpdate = true;
    },
    setScrollPose({ rotY = 0, rotX = 0, scaleOffset = 0 } = {}) {
      choreographyState.scrollRotationY = rotY;
      choreographyState.scrollRotationX = rotX;
      choreographyState.scrollScaleOffset = scaleOffset;
    },
    getScene: () => scene,
    getCamera: () => camera,
    getModelPivot: () => modelPivot,
  };
})();

/**
 * Screen A: Manual Pillbox vs. MediWallet Automated Comparison Toggle
 */
(function initComparisonToggle() {
  const buttons = document.querySelectorAll('.comp-btn');
  const values = document.querySelectorAll('.comp-val[data-manual]');
  if (!buttons.length || !values.length) return;

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-mode');
      buttons.forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');

      values.forEach((valEl) => {
        const nextText = valEl.getAttribute(`data-${mode}`);
        if (nextText) valEl.textContent = nextText;
        valEl.classList.toggle('is-positive', mode === 'mediwallet');
      });
    });
  });
})();

/**
 * Screen B: Working Clinical Optical Scan Overlay
 */
(function initOpticalScanOverlay() {
  const opticalScreen = document.getElementById('feature-optical');
  const overlay = document.getElementById('optical-scan-overlay');
  if (!opticalScreen || !overlay || !('IntersectionObserver' in window)) return;

  new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        overlay.classList.toggle('is-active', entry.isIntersecting);
      });
    },
    { threshold: 0.4 }
  ).observe(opticalScreen);
})();

/**
 * Screen D: Interactive Voice Alert Waveform
 */
(function initVoicePreview() {
  const widget = document.getElementById('voice-player-widget');
  const btn = document.getElementById('voice-play-btn');
  const iconEl = document.getElementById('voice-play-icon');
  const labelEl = document.getElementById('voice-play-label');
  const captionEl = document.getElementById('voice-caption');
  if (!widget || !btn || !captionEl) return;

  let playing = false;
  let timer = null;

  function setPlaying(next) {
    playing = next;
    widget.classList.toggle('is-playing', playing);
    if (iconEl) iconEl.textContent = playing ? '❚❚' : '▶';
    if (labelEl) labelEl.textContent = playing ? 'Playing Reminder...' : 'Play Voice Reminder';
    captionEl.textContent = playing ? '“Mom, time for your 8:00 AM morning dose.”' : '';
    clearTimeout(timer);
    if (playing) {
      timer = setTimeout(() => setPlaying(false), 4200);
    }
  }

  btn.addEventListener('click', () => setPlaying(!playing));
})();

/**
 * Animated Metric Counters & Clean Material Progress Arcs (Section 5)
 */
(function initMetricAnimations() {
  const rings = document.querySelectorAll('.progress-ring[data-progress]');
  const counters = document.querySelectorAll('.count-up[data-target]');
  const circumference = 113.1;

  function animateRing(ring) {
    const pct = Math.max(0, Math.min(100, parseFloat(ring.getAttribute('data-progress')) || 0));
    const fill = ring.querySelector('.ring-fill');
    if (fill) {
      fill.style.strokeDashoffset = `${circumference - (pct / 100) * circumference}`;
    }
  }

  function animateCounter(el) {
    const target = parseFloat(el.getAttribute('data-target'));
    const decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
    const prefix = el.getAttribute('data-prefix') || '';
    const suffix = el.getAttribute('data-suffix') || '';
    if (Number.isNaN(target)) return;

    const duration = 900;
    const start = performance.now();

    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = (target * eased).toFixed(decimals);
      el.textContent = `${prefix}${val}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  if (!('IntersectionObserver' in window)) {
    rings.forEach(animateRing);
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const target = entry.target;
        if (target.classList.contains('progress-ring')) animateRing(target);
        if (target.classList.contains('count-up')) animateCounter(target);
        observer.unobserve(target);
      });
    },
    { threshold: 0.25 }
  );

  rings.forEach((r) => observer.observe(r));
  counters.forEach((c) => observer.observe(c));
})();

/**
 * Inline Pilot / Demo Request Form (Section 7)
 */
(function initInlinePilotForm() {
  const form = document.getElementById('inline-pilot-form');
  const statusEl = document.getElementById('inline-pilot-status');
  const submitBtn = document.getElementById('inline-pilot-submit');
  if (!form || !statusEl) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('inline-pilot-name')?.value.trim() || 'Partner';
    const orgType = document.getElementById('inline-pilot-org-type')?.value || 'Clinical Pilot';

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.querySelector('span').textContent = 'Request Confirmed';
    }

    statusEl.textContent = `✓ Thank you, ${name}. Your ${orgType} inquiry has been logged—our team will reach out shortly.`;
    form.reset();

    setTimeout(() => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.querySelector('span').textContent = 'Request Pilot';
      }
    }, 3000);
  });
})();

/**
 * Lightweight IntersectionObserver Fade-Up Reveals
 */
(function initScrollReveals() {
  const cards = document.querySelectorAll('.reveal-card');
  if (!cards.length) return;

  if (!('IntersectionObserver' in window)) {
    cards.forEach((c) => c.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
  );

  cards.forEach((card) => observer.observe(card));
})();

/**
 * Seamless Light / Dark Mode Toggle (Persisted in localStorage)
 */
(function initThemeToggle() {
  const toggleBtn = document.getElementById('theme-toggle');
  const STORAGE_KEY = 'mediwallet-theme';

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    if (isDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    if (window.MediWalletStage?.setTheme) {
      window.MediWalletStage.setTheme(isDark);
    }
  }

  const saved = localStorage.getItem(STORAGE_KEY) || 'light';
  applyTheme(saved);

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      const next = current === 'dark' ? 'light' : 'dark';
      localStorage.setItem(STORAGE_KEY, next);
      applyTheme(next);
    });
  }
})();

/**
 * Tablet & Mobile Hamburger Drawer Controller (<= 1024px)
 */
(function initMobileMenu() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-nav-drawer');
  if (!menuBtn || !drawer) return;

  function setOpen(open) {
    drawer.classList.toggle('is-open', open);
    drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  menuBtn.addEventListener('click', () => {
    setOpen(!drawer.classList.contains('is-open'));
  });

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
      setOpen(false);
    }
  });
})();

/**
 * Client-Side B&W Cutout Avatar Helper (#team Pop-Out Portraits)
 * - Samples outer border pixels, flood-fills edge-connected background,
 *   feathers edges & bottom, converts to crisp B&W, and falls back gracefully.
 */
(function initFounderCutouts() {
  const imgs = document.querySelectorAll('img[data-cutout-avatar="true"]');
  if (!imgs.length) return;

  function processImage(imgEl) {
    const srcUrl = imgEl.getAttribute('src');
    if (!srcUrl || srcUrl.startsWith('data:')) return;

    const loader = new Image();
    loader.crossOrigin = 'anonymous';
    loader.onload = () => {
      try {
        const maxDim = 360;
        const scale = Math.min(1, maxDim / Math.max(loader.naturalWidth || 1, loader.naturalHeight || 1));
        const w = Math.max(1, Math.round(loader.naturalWidth * scale));
        const h = Math.max(1, Math.round(loader.naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(loader, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        // Sample outer top & upper-side border pixels to estimate backdrop color
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let sampleCount = 0;
        for (let x = 0; x < w; x += 2) {
          const iTop = x * 4;
          rSum += data[iTop];
          gSum += data[iTop + 1];
          bSum += data[iTop + 2];
          sampleCount++;
        }
        for (let y = 0; y < Math.floor(h * 0.65); y += 2) {
          const iLeft = y * w * 4;
          const iRight = (y * w + (w - 1)) * 4;
          rSum += data[iLeft] + data[iRight];
          gSum += data[iLeft + 1] + data[iRight + 1];
          bSum += data[iLeft + 2] + data[iRight + 2];
          sampleCount += 2;
        }
        const bgR = rSum / Math.max(1, sampleCount);
        const bgG = gSum / Math.max(1, sampleCount);
        const bgB = bSum / Math.max(1, sampleCount);

        // Edge-connected BFS flood fill so inner highlights are preserved
        const total = w * h;
        const visited = new Uint8Array(total);
        const isBg = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const TOL_SQ = 46 * 46;
        function colorDistSq(idx) {
          const p = idx * 4;
          const dr = data[p] - bgR;
          const dg = data[p + 1] - bgG;
          const db = data[p + 2] - bgB;
          return dr * dr + dg * dg + db * db;
        }

        function pushSeed(idx) {
          if (!visited[idx] && colorDistSq(idx) <= TOL_SQ) {
            visited[idx] = 1;
            isBg[idx] = 1;
            queue[tail++] = idx;
          }
        }

        for (let x = 0; x < w; x++) {
          pushSeed(x);
          pushSeed((h - 1) * w + x);
        }
        for (let y = 0; y < h; y++) {
          pushSeed(y * w);
          pushSeed(y * w + (w - 1));
        }

        while (head < tail) {
          const curr = queue[head++];
          const cx = curr % w;
          const cy = (curr - cx) / w;
          if (cx > 0) pushSeed(curr - 1);
          if (cx < w - 1) pushSeed(curr + 1);
          if (cy > 0) pushSeed(curr - w);
          if (cy < h - 1) pushSeed(curr + w);
        }

        // Convert to crisp B&W, apply keyed alpha + soft edge/bottom feather
        const fadeStart = Math.floor(h * 0.88);
        for (let y = 0; y < h; y++) {
          const bottomFactor = y >= fadeStart ? 1 - (y - fadeStart) / Math.max(1, h - fadeStart) : 1;
          for (let x = 0; x < w; x++) {
            const idx = y * w + x;
            const p = idx * 4;

            // B&W luminance + gentle contrast
            let lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
            lum = Math.max(0, Math.min(255, (lum - 128) * 1.1 + 128));
            data[p] = lum;
            data[p + 1] = lum;
            data[p + 2] = lum;

            if (isBg[idx]) {
              data[p + 3] = 0;
            } else {
              // Soften 1px silhouette edge touching background
              const touchesBg =
                (x > 0 && isBg[idx - 1]) ||
                (x < w - 1 && isBg[idx + 1]) ||
                (y > 0 && isBg[idx - w]) ||
                (y < h - 1 && isBg[idx + w]);
              const edgeAlpha = touchesBg ? 155 : 255;
              data[p + 3] = Math.round(edgeAlpha * bottomFactor);
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
        imgEl.src = canvas.toDataURL('image/png');
      } catch (_err) {
        // Fallback: keep original <img> with CSS grayscale(100%) intact
      }
    };
    loader.src = srcUrl;
  }

  imgs.forEach(processImage);
})();
