// La Amistad Bakery — High-Visibility Two-Layer 3D Talavera Glaze Gaussian Splatter
// NormalBlending + AdditiveBlending volumetric splats in Puebla Cobalt, Marigold Yolk, Cactus Green & Terracotta.
// Mobile-capped (52/38 mobile, 115/85 desktop), capped DPR, subtle desktop parallax, zero head tracking.
(() => {
  const canvas = document.getElementById('splat-canvas');
  if (!canvas) return;

  const isMobile = window.matchMedia('(max-width: 720px)').matches;
  const reducedMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = window.amistadMotion ? window.amistadMotion.isPaused() : reducedMQ.matches;

  const SCENES = {
    hero:    [[0.88, 0.14, 0.45], [0.96, 0.72, 0.14], [0.12, 0.34, 0.90]],
    pan:     [[0.96, 0.72, 0.14], [0.88, 0.14, 0.45], [0.14, 0.36, 0.88]],
    cocina:  [[0.86, 0.28, 0.12], [0.96, 0.72, 0.14], [0.88, 0.14, 0.45]],
    placita: [[0.12, 0.34, 0.90], [0.96, 0.72, 0.14], [0.88, 0.14, 0.45]],
    voices:  [[0.88, 0.14, 0.45], [0.14, 0.36, 0.88], [0.96, 0.74, 0.16]],
    visit:   [[0.12, 0.62, 0.40], [0.14, 0.36, 0.88], [0.96, 0.72, 0.16]]
  };

  let targetPalette = SCENES.hero.map((c) => [...c]);
  let currentPalette = SCENES.hero.map((c) => [...c]);
  let burstEnergy = 0;

  window.addEventListener('amistad:scene', (e) => {
    const pal = SCENES[e.detail && e.detail.scene];
    if (pal) targetPalette = pal.map((c) => [...c]);
  });

  window.addEventListener('amistad:burst', (e) => {
    if (e.detail && Array.isArray(e.detail.palette)) {
      targetPalette = e.detail.palette.map((c) => [...c]);
    }
    burstEnergy = Math.min(1.8, burstEnergy + 1.15);
  });

  window.addEventListener('amistad:motion', (e) => {
    paused = Boolean(e.detail && e.detail.paused);
  });

  import('https://esm.sh/three@0.170.0').then((THREE) => {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 14);

    const vert = `
      attribute float aSize;
      attribute float aPhase;
      attribute float aTone;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uBurst;
      uniform vec3 uC0;
      uniform vec3 uC1;
      uniform vec3 uC2;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec3 pos = position;
        float t = uTime * 0.42 + aPhase;
        pos.x += sin(t * 0.88 + pos.y * 0.34) * (0.48 + uBurst * 0.48);
        pos.y += cos(t * 0.72 + pos.x * 0.28) * (0.42 + uBurst * 0.38);
        pos.z += sin(t * 0.58 + aPhase) * 0.58;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float pulse = 0.88 + 0.20 * sin(uTime * 0.95 + aPhase * 1.7) + uBurst * 0.28;
        gl_PointSize = (aSize * pulse * uPixelRatio * 292.0) / max(1.0, -mvPosition.z);

        vColor = aTone < 0.34 ? uC0 : (aTone < 0.72 ? uC1 : uC2);
        vAlpha = 0.54 + 0.24 * sin(uTime * 0.7 + aPhase);
      }
    `;

    const frag = `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d2 = dot(uv, uv);
        if (d2 > 0.25) discard;
        float g = exp(-d2 * 14.5);
        float core = exp(-d2 * 38.0) * 0.46;
        gl_FragColor = vec4(vColor + core * 0.24, (g + core) * vAlpha * uOpacity);
      }
    `;

    function makeLayer(count, baseSize, opacity, additive, spreadX, spreadY, zMin, zMax) {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(count * 3);
      const sizes = new Float32Array(count);
      const phases = new Float32Array(count);
      const tones = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        positions[i * 3]     = (Math.random() - 0.5) * spreadX;
        positions[i * 3 + 1] = (Math.random() - 0.5) * spreadY;
        positions[i * 3 + 2] = zMin + Math.random() * (zMax - zMin);
        sizes[i] = baseSize * (0.65 + Math.random() * 0.75);
        phases[i] = Math.random() * Math.PI * 2;
        tones[i] = Math.random();
      }

      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
      geo.setAttribute('aTone', new THREE.BufferAttribute(tones, 1));

      const mat = new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        transparent: true,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: renderer.getPixelRatio() },
          uBurst: { value: 0 },
          uOpacity: { value: opacity },
          uC0: { value: new THREE.Vector3(...currentPalette[0]) },
          uC1: { value: new THREE.Vector3(...currentPalette[1]) },
          uC2: { value: new THREE.Vector3(...currentPalette[2]) }
        }
      });

      const pts = new THREE.Points(geo, mat);
      scene.add(pts);
      return mat;
    }

    const bodyMat = makeLayer(
      isMobile ? 52 : 115,
      isMobile ? 5.6 : 7.2,
      0.76,
      false,
      isMobile ? 13 : 22,
      isMobile ? 16 : 15,
      -6.5,
      2.5
    );
    const glowMat = makeLayer(
      isMobile ? 38 : 85,
      isMobile ? 3.8 : 5.0,
      0.58,
      true,
      isMobile ? 12 : 20,
      isMobile ? 15 : 14,
      -5.0,
      3.5
    );

    let px = 0, py = 0, tx = 0, ty = 0;
    if (!isMobile) {
      window.addEventListener('pointermove', (e) => {
        tx = (e.clientX / window.innerWidth - 0.5) * 1.1;
        ty = (e.clientY / window.innerHeight - 0.5) * -0.7;
      }, { passive: true });
    }

    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
      renderer.setSize(w, h, false);
      bodyMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
      glowMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    }, { passive: true });

    let simTime = 0;
    let last = performance.now();

    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!paused) {
        simTime += dt;
        burstEnergy = Math.max(0, burstEnergy - dt * 1.35);
      }

      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          currentPalette[i][j] += (targetPalette[i][j] - currentPalette[i][j]) * Math.min(1, dt * 3.2);
        }
      }

      [bodyMat, glowMat].forEach((m) => {
        m.uniforms.uTime.value = simTime;
        m.uniforms.uBurst.value = burstEnergy;
        m.uniforms.uC0.value.set(...currentPalette[0]);
        m.uniforms.uC1.value.set(...currentPalette[1]);
        m.uniforms.uC2.value.set(...currentPalette[2]);
      });

      px += (tx - px) * 0.05;
      py += (ty - py) * 0.05;
      camera.position.x = px;
      camera.position.y = py;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    }

    requestAnimationFrame(frame);
  }).catch(() => {});
})();
