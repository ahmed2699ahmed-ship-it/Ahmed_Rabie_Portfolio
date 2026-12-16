/**
 * Lightweight Interactive 3D Geometric Mesh & Perspective Tilt Engine
 * Responds smoothly to mouse movement and touch drag while maintaining 60fps on mobile.
 */
export function initHero3DScene() {
  const canvas = document.getElementById('hero3dCanvas');
  if (!canvas) return;

  // Completely disable heavy 3D canvas & touch/mouse listeners on mobile (< 768px) or reduced-motion
  const isMobileOrTouch = window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isMobileOrTouch || prefersReduced) {
    canvas.style.display = 'none';
    return;
  }

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let rafId = null;
  let isVisible = true;

  // Pointer normalized target (-1 .. 1)
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  // Build lightweight 3D node cloud (fewer nodes on mobile for peak smoothness)
  const isMobile = window.innerWidth < 768;
  const NODE_COUNT = isMobile ? 28 : 48;
  const nodes = Array.from({ length: NODE_COUNT }, (_, i) => ({
    x: (Math.random() - 0.5) * 620,
    y: (Math.random() - 0.5) * 380,
    z: (Math.random() - 0.5) * 340,
    vx: (Math.random() - 0.5) * 0.25,
    vy: (Math.random() - 0.5) * 0.22,
    vz: (Math.random() - 0.5) * 0.2,
    gold: i % 5 === 0,
    radius: i % 5 === 0 ? 2.6 : 1.9,
  }));

  function resize() {
    const rect = canvas.parentElement?.getBoundingClientRect();
    width = rect ? rect.width : window.innerWidth;
    height = rect ? rect.height : 620;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });

  // Pause rendering when hero is scrolled out of view
  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible && !rafId && !prefersReduced) loop();
      },
      { threshold: 0.05 }
    );
    obs.observe(canvas);
  }

  const updatePointer = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.tx = ((clientX - rect.left) / rect.width - 0.5) * 2;
    pointer.ty = ((clientY - rect.top) / rect.height - 0.5) * 2;
  };

  window.addEventListener('pointermove', (e) => updatePointer(e.clientX, e.clientY), { passive: true });
  window.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches[0]) updatePointer(e.touches[0].clientX, e.touches[0].clientY);
    },
    { passive: true }
  );

  let angle = 0;

  function drawFrame() {
    ctx.clearRect(0, 0, width, height);

    const isDaylight = document.documentElement.getAttribute('data-theme') === 'daylight';
    const skyRgb = isDaylight ? '2, 132, 199' : '56, 189, 248';
    const goldRgb = isDaylight ? '217, 119, 6' : '245, 158, 11';

    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    angle += 0.0022;

    const rotY = angle + pointer.x * 0.45;
    const rotX = pointer.y * 0.28;
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);

    const cx = width * 0.5;
    const cy = height * 0.5;
    const fov = 560;

    const projected = nodes.map((n) => {
      n.x += n.vx;
      n.y += n.vy;
      n.z += n.vz;
      if (Math.abs(n.x) > 340) n.vx *= -1;
      if (Math.abs(n.y) > 210) n.vy *= -1;
      if (Math.abs(n.z) > 190) n.vz *= -1;

      // Rotate Y then X
      const x1 = n.x * cosY - n.z * sinY;
      const z1 = n.z * cosY + n.x * sinY;
      const y2 = n.y * cosX - z1 * sinX;
      const z2 = z1 * cosX + n.y * sinX;

      const scale = fov / (fov + z2 + 240);
      return {
        sx: cx + x1 * scale,
        sy: cy + y2 * scale,
        scale,
        gold: n.gold,
        radius: n.radius * scale,
      };
    });

    // Draw subtle 3D mesh connections
    const maxDist = isMobile ? 115 : 145;
    for (let i = 0; i < projected.length; i++) {
      const a = projected[i];
      for (let j = i + 1; j < projected.length; j++) {
        const b = projected[j];
        const dx = a.sx - b.sx;
        const dy = a.sy - b.sy;
        const dist = Math.hypot(dx, dy);
        if (dist < maxDist) {
          const alpha = (1 - dist / maxDist) * (isDaylight ? 0.22 : 0.28);
          ctx.strokeStyle = a.gold || b.gold ? `rgba(${goldRgb}, ${alpha.toFixed(3)})` : `rgba(${skyRgb}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();
        }
      }
    }

    // Draw glowing 3D vertices
    for (const p of projected) {
      const alpha = Math.min(0.92, Math.max(0.25, p.scale * 0.85));
      ctx.fillStyle = p.gold ? `rgba(${goldRgb}, ${alpha.toFixed(3)})` : `rgba(${skyRgb}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, Math.max(1.2, p.radius), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop() {
    if (!isVisible) {
      rafId = null;
      return;
    }
    drawFrame();
    rafId = requestAnimationFrame(loop);
  }

  if (prefersReduced) {
    drawFrame();
  } else {
    loop();
  }
}

/**
 * Interactive 3D Perspective Tilt & Specular Glow for Showcases, Avatars & Flip Cards
 */
export function init3DShowcaseTilt() {
  const isMobileOrTouch = window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isMobileOrTouch || prefersReduced) return;

  const targets = document.querySelectorAll('[data-tilt-3d], .flip-card');
  targets.forEach((el) => {
    const isFlip = el.classList.contains('flip-card');
    const maxAngle = el.dataset.tiltMax ? Number(el.dataset.tiltMax) : (isFlip ? 7 : 8);

    const applyTilt = (clientX, clientY) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (clientX - rect.left) / rect.width;
      const py = (clientY - rect.top) / rect.height;
      const rx = ((0.5 - py) * maxAngle * 2).toFixed(2);
      const ry = ((px - 0.5) * maxAngle * 2).toFixed(2);
      el.style.setProperty('--rx', `${rx}deg`);
      el.style.setProperty('--ry', `${ry}deg`);
      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    };

    const resetTilt = () => {
      el.classList.remove('is-tilting');
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    };

    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        if (isFlip) el.classList.add('is-tilting');
        applyTilt(e.clientX, e.clientY);
      }
    });
    el.addEventListener('pointerleave', resetTilt);

    // Clear tilting class on click so 180deg flip uses the full 580ms smooth spring
    if (isFlip) {
      el.addEventListener('click', () => {
        el.classList.remove('is-tilting');
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
      });
    }

    // Gentle tap/press tilt & glow on touch devices
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' && !isFlip) {
        applyTilt(e.clientX, e.clientY);
        setTimeout(resetTilt, 360);
      }
    });
  });
}

/**
 * Tactile Ripple Effect for All Interactive Buttons & Clickable Cards
 */
export function initClickRipples() {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  document.addEventListener('pointerdown', (e) => {
    const target = e.target.closest('.btn, .icon-pill-btn, .faq-trigger, .process-step, .pillar-item');
    if (!target) return;

    const rect = target.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'ui-ripple';
    const size = Math.max(rect.width, rect.height) * 1.1;
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${e.clientY - rect.top - size / 2}px`;

    target.style.position = target.style.position || 'relative';
    target.style.overflow = 'hidden';
    target.appendChild(ripple);
    setTimeout(() => ripple.remove(), 550);
  });
}
