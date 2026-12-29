/* ==========================================================================
   Interactive Wave Background — Vanilla HTML5 Canvas Port of wave-background.tsx
   Active strictly on [data-theme="original"] / [data-mood="original"] with sleek
   dark wires (rgba(0, 0, 0, 0.55)), zero external dependencies, 60 FPS loop.
   ========================================================================== */

(() => {
  "use strict";

  let initialized = false;

  // Lightweight deterministic 2D gradient/value noise in [-1, 1] (zero npm deps)
  function createNoise2D() {
    const perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    let seed = 1337;
    for (let i = 255; i > 0; i--) {
      seed = (seed * 16807) % 2147483647;
      const j = seed % (i + 1);
      const tmp = p[i];
      p[i] = p[j];
      p[j] = tmp;
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

    const gradsX = [1, -1, 1, -1, 1, -1, 0, 0];
    const gradsY = [1, 1, -1, -1, 0, 0, 1, -1];

    const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a, b, t) => a + t * (b - a);

    return function noise2D(x, y) {
      const X = Math.floor(x) & 255;
      const Y = Math.floor(y) & 255;
      const xf = x - Math.floor(x);
      const yf = y - Math.floor(y);
      const u = fade(xf);
      const v = fade(yf);

      const aa = perm[perm[X] + Y] & 7;
      const ab = perm[perm[X] + Y + 1] & 7;
      const ba = perm[perm[X + 1] + Y] & 7;
      const bb = perm[perm[X + 1] + Y + 1] & 7;

      const dAA = gradsX[aa] * xf + gradsY[aa] * yf;
      const dBA = gradsX[ba] * (xf - 1) + gradsY[ba] * yf;
      const dAB = gradsX[ab] * xf + gradsY[ab] * (yf - 1);
      const dBB = gradsX[bb] * (xf - 1) + gradsY[bb] * (yf - 1);

      const x1 = lerp(dAA, dBA, u);
      const x2 = lerp(dAB, dBB, u);
      // Scale subtle gradient dot range to [-1, 1]
      return Math.max(-1, Math.min(1, lerp(x1, x2, v) * 1.414));
    };
  }

  function initWaveBackground() {
    if (initialized) return;
    const container = document.getElementById("wave-bg-container");
    const canvas = document.getElementById("wave-bg-canvas");
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    initialized = true;

    const noise2D = createNoise2D();
    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let width = 0;
    let height = 0;
    let dpr = 1;
    let lines = [];
    let rafId = null;
    let resizeTimer = null;
    let needsLayout = true;
    let isDraggingInHockey = false;

    const mouse = {
      x: -10,
      y: 0,
      lx: 0,
      ly: 0,
      sx: 0,
      sy: 0,
      v: 0,
      vs: 0,
      a: 0,
      set: false,
    };

    function isOriginalThemeActive() {
      const body = document.body;
      const root = document.documentElement;
      if (!body) return false;
      const themeAttr = body.getAttribute("data-theme") || root.getAttribute("data-theme");
      const moodAttr = body.getAttribute("data-mood");
      if (themeAttr) return themeAttr === "original";
      return moodAttr === "original";
    }

    function setSizeAndLines() {
      width = window.innerWidth || document.documentElement.clientWidth || 1280;
      height = window.innerHeight || document.documentElement.clientHeight || 800;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Grid spacing: 10–12px on desktop, auto-adjusted to 12px on mobile width
      const isMobile = width < 768;
      const xGap = isMobile ? 12 : 11;
      const yGap = isMobile ? 12 : 11;

      const oWidth = width + 200;
      const oHeight = height + 30;
      const totalLines = Math.ceil(oWidth / xGap);
      const totalPoints = Math.ceil(oHeight / yGap);
      const xStart = (width - xGap * totalLines) / 2;
      const yStart = (height - yGap * totalPoints) / 2;

      lines = new Array(totalLines + 1);
      for (let i = 0; i <= totalLines; i++) {
        const pts = new Array(totalPoints + 1);
        const px = xStart + xGap * i;
        for (let j = 0; j <= totalPoints; j++) {
          pts[j] = {
            x: px,
            y: yStart + yGap * j,
            wave: { x: 0, y: 0 },
            cursor: { x: 0, y: 0, vx: 0, vy: 0 },
          };
        }
        lines[i] = pts;
      }

      needsLayout = false;
    }

    function updateMousePosition(clientX, clientY) {
      mouse.x = clientX;
      mouse.y = clientY;
      if (!mouse.set) {
        mouse.sx = mouse.x;
        mouse.sy = mouse.y;
        mouse.lx = mouse.x;
        mouse.ly = mouse.y;
        mouse.set = true;
      }
    }

    function movePoints(time, allowCursorWarp) {
      const l = Math.max(175, mouse.vs);
      const lSq = l * l;
      const applyCursor = allowCursorWarp && !isDraggingInHockey && mouse.set;
      const cosA = Math.cos(mouse.a);
      const sinA = Math.sin(mouse.a);

      for (let i = 0; i < lines.length; i++) {
        const pts = lines[i];
        for (let j = 0; j < pts.length; j++) {
          const p = pts[j];

          // Gentle wave drift (exact wave-background.tsx formula)
          const move =
            noise2D((p.x + time * 0.008) * 0.003, (p.y + time * 0.003) * 0.002) * 8;
          p.wave.x = Math.cos(move) * 12;
          p.wave.y = Math.sin(move) * 6;

          // Smooth cursor spring/elastic pull
          if (applyCursor) {
            const dx = p.x - mouse.sx;
            const dy = p.y - mouse.sy;
            const dSq = dx * dx + dy * dy;
            if (dSq < lSq) {
              const d = Math.sqrt(dSq);
              const s = 1 - d / l;
              const f = Math.cos(d * 0.001) * s;
              const impulse = f * l * mouse.vs * 0.00035;
              p.cursor.vx += cosA * impulse;
              p.cursor.vy += sinA * impulse;
            }
          }

          // Spring restoration, damping, and [-50, 50] clamp
          p.cursor.vx += (0 - p.cursor.x) * 0.01;
          p.cursor.vy += (0 - p.cursor.y) * 0.01;
          p.cursor.vx *= 0.95;
          p.cursor.vy *= 0.95;
          p.cursor.x += p.cursor.vx;
          p.cursor.y += p.cursor.vy;
          p.cursor.x = Math.min(50, Math.max(-50, p.cursor.x));
          p.cursor.y = Math.min(50, Math.max(-50, p.cursor.y));
        }
      }
    }

    function drawLines(withCursorForce) {
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();

      for (let i = 0; i < lines.length; i++) {
        const pts = lines[i];
        const lastIdx = pts.length - 1;
        if (lastIdx < 1) continue;

        const p0 = pts[0];
        ctx.moveTo(p0.x + p0.wave.x, p0.y + p0.wave.y);

        for (let j = 1; j <= lastIdx; j++) {
          const p = pts[j];
          const useCursor = withCursorForce && j !== lastIdx;
          const cx = p.x + p.wave.x + (useCursor ? p.cursor.x : 0);
          const cy = p.y + p.wave.y + (useCursor ? p.cursor.y : 0);
          ctx.lineTo(cx, cy);
        }
      }

      ctx.stroke();
    }

    function renderStaticFrame() {
      if (needsLayout) setSizeAndLines();
      movePoints(0, false);
      drawLines(false);
    }

    function stopLoop(clearCanvas = false) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (clearCanvas) {
        ctx.clearRect(0, 0, width, height);
      }
    }

    function tick(time) {
      if (!isOriginalThemeActive() || document.visibilityState === "hidden") {
        rafId = null;
        if (!isOriginalThemeActive()) ctx.clearRect(0, 0, width, height);
        return;
      }
      if (reducedMotionQuery.matches) {
        rafId = null;
        renderStaticFrame();
        return;
      }

      if (needsLayout) setSizeAndLines();

      // Smooth mouse lerp + velocity & angle tracking
      if (isDraggingInHockey) {
        mouse.v = 0;
        mouse.vs *= 0.85;
      } else if (mouse.set) {
        mouse.sx += (mouse.x - mouse.sx) * 0.1;
        mouse.sy += (mouse.y - mouse.sy) * 0.1;
        const dx = mouse.x - mouse.lx;
        const dy = mouse.y - mouse.ly;
        const d = Math.hypot(dx, dy);
        mouse.v = d;
        mouse.vs += (d - mouse.vs) * 0.1;
        mouse.vs = Math.min(100, mouse.vs);
        mouse.lx = mouse.x;
        mouse.ly = mouse.y;
        mouse.a = Math.atan2(dy, dx);
      }

      movePoints(time, true);
      drawLines(true);
      rafId = requestAnimationFrame(tick);
    }

    function syncRunState() {
      if (!isOriginalThemeActive()) {
        stopLoop(true);
        return;
      }
      if (document.visibilityState === "hidden") {
        stopLoop(false);
        return;
      }
      if (reducedMotionQuery.matches) {
        stopLoop(false);
        renderStaticFrame();
        return;
      }
      if (rafId === null) {
        if (needsLayout) setSizeAndLines();
        rafId = requestAnimationFrame(tick);
      }
    }

    // Pause cursor warping whenever dragging inside Cyber-Striker 3D Air Hockey
    const hockeyViewport = document.getElementById("hockey-viewport");
    const isInsideHockey = (target) =>
      Boolean(
        target &&
          typeof target.closest === "function" &&
          target.closest("#hockey-viewport, #hockey-canvas, #hockey-canvas-2d")
      );

    window.addEventListener(
      "pointerdown",
      (e) => {
        if (isInsideHockey(e.target)) {
          isDraggingInHockey = true;
        }
      },
      { passive: true }
    );

    const endHockeyDrag = () => {
      isDraggingInHockey = false;
    };
    window.addEventListener("pointerup", endHockeyDrag, { passive: true });
    window.addEventListener("pointercancel", endHockeyDrag, { passive: true });

    window.addEventListener(
      "pointermove",
      (e) => {
        if (!isOriginalThemeActive() || reducedMotionQuery.matches) return;
        if (isDraggingInHockey || (e.buttons > 0 && isInsideHockey(e.target))) return;
        if (hockeyViewport && isInsideHockey(e.target)) return;
        updateMousePosition(e.clientX, e.clientY);
      },
      { passive: true }
    );

    window.addEventListener(
      "touchmove",
      (e) => {
        if (!isOriginalThemeActive() || reducedMotionQuery.matches) return;
        if (isDraggingInHockey || isInsideHockey(e.target)) return;
        const touch = e.touches && e.touches[0];
        if (touch) updateMousePosition(touch.clientX, touch.clientY);
      },
      { passive: true }
    );

    // Throttled resize handler
    window.addEventListener(
      "resize",
      () => {
        needsLayout = true;
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          resizeTimer = null;
          if (!isOriginalThemeActive()) return;
          setSizeAndLines();
          if (reducedMotionQuery.matches) {
            renderStaticFrame();
          }
        }, 120);
      },
      { passive: true }
    );

    document.addEventListener("visibilitychange", syncRunState);

    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", syncRunState);
    }

    // Watch body/html data-theme & data-mood switches in real time
    if ("MutationObserver" in window) {
      const themeObserver = new MutationObserver(syncRunState);
      themeObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ["data-theme", "data-mood"],
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
    }

    syncRunState();
  }

  window.initWaveBackground = initWaveBackground;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initWaveBackground, { once: true });
  } else {
    initWaveBackground();
  }
})();
