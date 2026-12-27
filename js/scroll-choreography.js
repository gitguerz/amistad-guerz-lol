/* La Amistad Bakery — Editorial Scroll Choreography & Accessible Chrome (EN + ES)
   Native scroll untouched; GPU progress hairline, ceramic-glaze reveals, fast-flick safety sweep,
   3D Gaussian splatter scene morphing, synced Pause motion, and accessible mobile drawer. */
(() => {
  const root = document.documentElement;
  const body = document.body;
  const reducedMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMQ = window.matchMedia('(max-width: 720px)');
  const isEs = (root.lang || '').toLowerCase().startsWith('es');

  let paused = reducedMQ.matches;
  const motionButtons = [...document.querySelectorAll('[data-motion-toggle]')];
  const progressFill = document.querySelector('.scroll-rail__fill');
  const navLinks = [...document.querySelectorAll('.nav a[href^="#"]')];
  const scenes = [...document.querySelectorAll('[data-scene]')];
  const reveals = [...document.querySelectorAll('[data-reveal]')];

  window.amistadMotion = {
    isPaused: () => paused
  };

  function syncMotionUI() {
    body.classList.toggle('motion-paused', paused);
    motionButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(paused));
      btn.textContent = paused
        ? (isEs ? 'Reanudar' : 'Resume motion')
        : (isEs ? 'Pausar' : 'Pause motion');
    });
    if (paused) {
      reveals.forEach((el) => el.classList.add('is-visible'));
    }
    window.dispatchEvent(new CustomEvent('amistad:motion', { detail: { paused } }));
  }

  motionButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      paused = !paused;
      syncMotionUI();
    });
  });

  reducedMQ.addEventListener('change', (e) => {
    paused = e.matches;
    syncMotionUI();
  });

  if (!paused) {
    root.classList.add('js-choreo');
  }
  syncMotionUI();

  document.querySelectorAll('[data-stagger-group]').forEach((group) => {
    const step = mobileMQ.matches ? 45 : 65;
    const kids = [...group.querySelectorAll('[data-reveal]')];
    kids.forEach((el, idx) => {
      el.style.setProperty('--stagger', `${Math.min(idx, 5) * step}ms`);
    });
  });

  if ('IntersectionObserver' in window && reveals.length) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.06,
        rootMargin: mobileMQ.matches ? '0px 0px -4% 0px' : '0px 0px -8% 0px'
      }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-visible'));
  }

  let ticking = false;
  let lastScene = 'hero';

  function updateScroll() {
    ticking = false;
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docH > 0 ? Math.min(1, Math.max(0, window.scrollY / docH)) : 0;

    if (progressFill) {
      progressFill.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    const vh = window.innerHeight;
    for (let i = 0; i < reveals.length; i++) {
      const el = reveals[i];
      if (!el.classList.contains('is-visible')) {
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.96) {
          el.classList.add('is-visible');
        }
      }
    }

    let currentScene = lastScene;
    let activeId = '';
    const probeY = vh * 0.38;
    for (let i = 0; i < scenes.length; i++) {
      const rect = scenes[i].getBoundingClientRect();
      if (rect.top <= probeY && rect.bottom > probeY * 0.4) {
        currentScene = scenes[i].dataset.scene;
        activeId = scenes[i].id || '';
      }
    }

    if (currentScene !== lastScene) {
      lastScene = currentScene;
      window.dispatchEvent(
        new CustomEvent('amistad:scene', { detail: { scene: currentScene, progress } })
      );
    }

    navLinks.forEach((link) => {
      const match = activeId && link.getAttribute('href') === `#${activeId}`;
      if (match) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateScroll);
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  updateScroll();

  // Accessible Mobile Disclosure Drawer
  const menuToggle = document.getElementById('menu-toggle');
  const drawer = document.getElementById('mobile-drawer');

  if (menuToggle && drawer) {
    function setDrawer(open) {
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.textContent = open
        ? (isEs ? 'Cerrar' : 'Close')
        : (isEs ? 'Menú' : 'Menu');
      drawer.hidden = !open;
    }

    menuToggle.addEventListener('click', () => {
      const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      setDrawer(!isOpen);
    });

    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setDrawer(false));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setDrawer(false);
        menuToggle.focus();
      }
    });
  }
})();
