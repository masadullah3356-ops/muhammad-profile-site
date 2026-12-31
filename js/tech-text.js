/* ==========================================================================
   TechText — Vanilla JS Canvas Blueprint Typography (BUILT BY MUHAMMAD)
   Ported from React Bits TechText (zero React/TypeScript/build deps):
   - Mid-size responsive container (max-width: 920px, clamp(140px, 20vw, 230px))
   - Dashed stroke outline (dashLength: 4, dashGap: 2, strokeWidth: 1.5)
   - Soft Blush (#FAD8D6) base, Tropical Teal (#17BEBB) & Cinnabar (#EF3E36)
     sweep pass, 15 Sandy Clay (#EDB88B) specks, subtle selection & labels
   - Hover reach (200px, softness 0.7), clickKick, draggable with spring return
     (bounce: 0.4), DPR <= 2, visibility pause, & prefers-reduced-motion support
   ========================================================================== */

(() => {
  "use strict";

  const TEXT = "BUILT BY MUHAMMAD";
  const CONFIG = {
    fontWeight: 600,
    letterSpacingEm: -0.05,
    lineStyle: "dashed",
    dashLength: 4,
    dashGap: 2,
    strokeWidth: 1.5,
    specksCount: 15,
    bounce: 0.4,
    speed: 1,
    reach: 200,
    softness: 0.7,
    guides: false,
    selection: true,
    labels: true,
  };

  let initialized = false;

  function initTechText() {
    if (initialized) return;
    const root = document.getElementById("tech-text-root");
    if (!root) return;
    initialized = true;

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    root.innerHTML = "";
    const sr = document.createElement("span");
    sr.className = "sr-only";
    sr.textContent = TEXT;
    root.appendChild(sr);

    const canvas = document.createElement("canvas");
    canvas.className = "tech-text-canvas";
    canvas.setAttribute("aria-hidden", "true");
    root.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let fontSize = 56;
    let letters = [];
    let specks = [];
    let inView = true;
    let rafId = null;
    let lastTs = 0;

    // Seeded PRNG for deterministic specks
    let seed = 7331;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < CONFIG.specksCount; i++) {
      specks.push({
        nx: 0.06 + rand() * 0.88,
        ny: 0.16 + rand() * 0.68,
        phase: rand() * Math.PI * 2,
        speed: 0.6 + rand() * 0.9,
        r: 1.1 + rand() * 1.3,
      });
    }

    const pointer = {
      active: false,
      x: -9999,
      y: -9999,
      down: false,
      dragged: false,
      downX: 0,
      downY: 0,
      lastX: 0,
      lastY: 0,
      grabIdx: -1,
    };

    function measureLayout() {
      const rect = root.getBoundingClientRect();
      width = Math.max(240, rect.width || 640);
      height = Math.max(120, rect.height || 180);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      // Auto-fit fontSize cleanly to container width & height
      const probeSize = 64;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${CONFIG.fontWeight} ${probeSize}px "Space Grotesk", "Plus Jakarta Sans", system-ui, sans-serif`;

      const chars = Array.from(TEXT);
      const spacingPxProbe = CONFIG.letterSpacingEm * probeSize;
      let totalProbeW = 0;
      chars.forEach((ch, idx) => {
        totalProbeW += ctx.measureText(ch).width;
        if (idx < chars.length - 1) totalProbeW += spacingPxProbe;
      });

      const maxFitW = width * 0.9;
      const maxFitH = height * 0.52;
      const scaleW = maxFitW / Math.max(1, totalProbeW);
      fontSize = Math.max(20, Math.min(82, Math.min(probeSize * scaleW, maxFitH)));

      ctx.font = `${CONFIG.fontWeight} ${fontSize.toFixed(2)}px "Space Grotesk", "Plus Jakarta Sans", system-ui, sans-serif`;
      const spacingPx = CONFIG.letterSpacingEm * fontSize;
      const widths = chars.map((ch) => ctx.measureText(ch).width);
      const totalW =
        widths.reduce((acc, w) => acc + w, 0) + spacingPx * Math.max(0, chars.length - 1);

      let cursorX = (width - totalW) / 2;
      const baselineY = height * 0.5 + fontSize * 0.34;

      const prevLetters = letters;
      letters = chars.map((ch, idx) => {
        const w = widths[idx];
        const cx = cursorX + w / 2;
        const cy = baselineY - fontSize * 0.34;
        cursorX += w + spacingPx;
        const prev = prevLetters[idx];
        return {
          ch,
          idx,
          x: cx,
          y: baselineY,
          cx,
          cy,
          w,
          h: fontSize * 0.78,
          ox: prev ? prev.ox : 0,
          oy: prev ? prev.oy : 0,
          vx: prev ? prev.vx : 0,
          vy: prev ? prev.vy : 0,
          rot: prev ? prev.rot : 0,
          vrot: prev ? prev.vrot : 0,
        };
      });
    }

    function getLocalPoint(e) {
      const r = canvas.getBoundingClientRect();
      return {
        x: e.clientX - r.left,
        y: e.clientY - r.top,
      };
    }

    canvas.addEventListener("pointerdown", (e) => {
      if (reducedMotionQuery.matches) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const pt = getLocalPoint(e);
      pointer.active = true;
      pointer.down = true;
      pointer.dragged = false;
      pointer.x = pt.x;
      pointer.y = pt.y;
      pointer.downX = pt.x;
      pointer.downY = pt.y;
      pointer.lastX = pt.x;
      pointer.lastY = pt.y;

      // Find nearest non-space letter within reach
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < letters.length; i++) {
        const l = letters[i];
        if (l.ch === " ") continue;
        const d = Math.hypot(pt.x - (l.cx + l.ox), pt.y - (l.cy + l.oy));
        if (d < bestDist && d < CONFIG.reach * 0.65) {
          bestDist = d;
          bestIdx = i;
        }
      }
      pointer.grabIdx = bestIdx;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      wake();
    });

    canvas.addEventListener("pointermove", (e) => {
      if (reducedMotionQuery.matches) return;
      const pt = getLocalPoint(e);
      pointer.active = e.pointerType === "mouse" || pointer.down;

      if (pointer.down) {
        const dx = pt.x - pointer.lastX;
        const dy = pt.y - pointer.lastY;
        if (Math.hypot(pt.x - pointer.downX, pt.y - pointer.downY) > 4) {
          pointer.dragged = true;
        }
        // Pull nearby letters smoothly while dragging
        for (let i = 0; i < letters.length; i++) {
          const l = letters[i];
          if (l.ch === " ") continue;
          const d = Math.hypot(pt.x - (l.cx + l.ox), pt.y - (l.cy + l.oy));
          if (d < CONFIG.reach * 0.75 || i === pointer.grabIdx) {
            const influence = i === pointer.grabIdx ? 1 : Math.pow(1 - d / (CONFIG.reach * 0.75), 1.4) * 0.65;
            l.ox += dx * influence;
            l.oy += dy * influence;
            l.vx = dx * 18 * influence;
            l.vy = dy * 18 * influence;
          }
        }
      }

      pointer.x = pt.x;
      pointer.y = pt.y;
      pointer.lastX = pt.x;
      pointer.lastY = pt.y;
      wake();
    });

    function endPointer(e) {
      if (!pointer.down) return;
      const pt = getLocalPoint(e);
      const wasClick = !pointer.dragged;

      if (wasClick && !reducedMotionQuery.matches) {
        // clickKick: energetic radial impulse + slight rotation
        for (let i = 0; i < letters.length; i++) {
          const l = letters[i];
          if (l.ch === " ") continue;
          const dx = l.cx - pt.x;
          const dy = l.cy - pt.y;
          const d = Math.hypot(dx, dy);
          if (d < CONFIG.reach) {
            const falloff = 1 - d / CONFIG.reach;
            const dirX = d > 1 ? dx / d : (i % 2 === 0 ? 1 : -1);
            const dirY = d > 1 ? dy / d : -1;
            const kick = (260 + 220 * falloff) * CONFIG.speed;
            l.vx += dirX * kick;
            l.vy += dirY * kick - 90 * falloff;
            l.vrot += (dirX * 0.65 - dirY * 0.25) * 4.5 * falloff;
          }
        }
      }

      pointer.down = false;
      pointer.dragged = false;
      pointer.grabIdx = -1;
      if (e.pointerType !== "mouse") {
        pointer.active = false;
      }
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      wake();
    }

    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", endPointer);
    canvas.addEventListener("pointerleave", () => {
      if (!pointer.down) {
        pointer.active = false;
      }
    });

    function drawFrame(now) {
      if (!inView || document.visibilityState === "hidden") {
        rafId = null;
        return;
      }

      const dt = Math.min((now - lastTs) / 1000, 0.032) || 0.016;
      lastTs = now;
      const tSec = now * 0.001 * CONFIG.speed;
      const isReduced = reducedMotionQuery.matches;
      const isOriginal = document.body.dataset.mood === "original";

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // 1. Subtle 15 Sandy Clay specks
      const speckColor = isOriginal ? "rgba(237, 184, 139, 0.52)" : "rgba(34, 211, 238, 0.45)";
      for (let i = 0; i < specks.length; i++) {
        const s = specks[i];
        const sx = s.nx * width + (isReduced ? 0 : Math.sin(tSec * s.speed + s.phase) * 8);
        const sy = s.ny * height + (isReduced ? 0 : Math.cos(tSec * s.speed * 0.8 + s.phase) * 6);
        const alpha = isReduced ? 0.35 : 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(tSec * 2 + s.phase));
        ctx.fillStyle = speckColor;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2. Sweep pass coordinate
      const sweepX = ((tSec * 190) % (width + 260)) - 130;

      // 3. Update & draw each letter
      const stiffness = 175;
      const damping = Math.max(6, 17 * (1 - CONFIG.bounce * 0.55));
      const rotStiff = 160;
      const rotDamp = 10;

      ctx.font = `${CONFIG.fontWeight} ${fontSize.toFixed(2)}px "Space Grotesk", "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";

      let minBoxX = Infinity;
      let maxBoxX = -Infinity;
      let minBoxY = Infinity;
      let maxBoxY = -Infinity;

      for (let i = 0; i < letters.length; i++) {
        const l = letters[i];
        if (l.ch === " ") continue;

        if (!isReduced && !pointer.down) {
          // Hover reach repel (softness: 0.7)
          let goalX = 0;
          let goalY = 0;
          let goalRot = 0;

          if (pointer.active) {
            const dx = l.cx - pointer.x;
            const dy = l.cy - pointer.y;
            const d = Math.hypot(dx, dy);
            if (d < CONFIG.reach && d > 0.5) {
              const falloff = Math.pow(1 - d / CONFIG.reach, CONFIG.softness + 0.6);
              const push = 22 * falloff;
              goalX = (dx / d) * push;
              goalY = (dy / d) * push;
              goalRot = (dx / CONFIG.reach) * 0.14 * falloff;
            }
          }

          const ax = (goalX - l.ox) * stiffness - l.vx * damping;
          const ay = (goalY - l.oy) * stiffness - l.vy * damping;
          l.vx += ax * dt;
          l.vy += ay * dt;
          l.ox += l.vx * dt;
          l.oy += l.vy * dt;

          const arot = (goalRot - l.rot) * rotStiff - l.vrot * rotDamp;
          l.vrot += arot * dt;
          l.rot += l.vrot * dt;
        } else if (isReduced) {
          l.ox = 0;
          l.oy = 0;
          l.rot = 0;
        }

        const drawX = l.cx + l.ox;
        const drawY = l.y + l.oy;

        minBoxX = Math.min(minBoxX, drawX - l.w / 2);
        maxBoxX = Math.max(maxBoxX, drawX + l.w / 2);
        minBoxY = Math.min(minBoxY, drawY - l.h);
        maxBoxY = Math.max(maxBoxY, drawY + fontSize * 0.08);

        // Sweep proximity (0..1)
        const distSweep = Math.abs(drawX - sweepX);
        const sweepAmt = isReduced ? 0 : Math.max(0, 1 - distSweep / 95);

        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.rotate(l.rot);

        // Soft fill
        ctx.fillStyle = isOriginal
          ? `rgba(250, 216, 214, ${(0.14 + sweepAmt * 0.18).toFixed(2)})`
          : `rgba(243, 241, 255, ${(0.14 + sweepAmt * 0.18).toFixed(2)})`;
        ctx.fillText(l.ch, 0, 0);

        // Dashed technical stroke
        ctx.setLineDash([CONFIG.dashLength, CONFIG.dashGap]);
        ctx.lineDashOffset = isReduced ? 0 : -tSec * 14;
        ctx.lineWidth = CONFIG.strokeWidth;

        if (sweepAmt > 0.08) {
          ctx.strokeStyle =
            sweepAmt > 0.55
              ? isOriginal ? "#17BEBB" : "#22d3ee"
              : isOriginal ? "#EF3E36" : "#9b6dff";
        } else {
          ctx.strokeStyle = isOriginal ? "#FAD8D6" : "#f3f1ff";
        }
        ctx.strokeText(l.ch, 0, 0);
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 4. Subtle selection corner brackets & technical micro-labels (no box border, guides: false)
      if (CONFIG.selection && Number.isFinite(minBoxX)) {
        const padX = 12;
        const padY = 8;
        const bx = minBoxX - padX;
        const by = minBoxY - padY;
        const bw = maxBoxX - minBoxX + padX * 2;
        const bh = maxBoxY - minBoxY + padY * 2;
        const arm = 8;

        ctx.strokeStyle = isOriginal ? "rgba(23, 190, 187, 0.48)" : "rgba(34, 211, 238, 0.45)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        // Top-left
        ctx.moveTo(bx, by + arm); ctx.lineTo(bx, by); ctx.lineTo(bx + arm, by);
        // Top-right
        ctx.moveTo(bx + bw - arm, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + arm);
        // Bottom-left
        ctx.moveTo(bx, by + bh - arm); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + arm, by + bh);
        // Bottom-right
        ctx.moveTo(bx + bw - arm, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - arm);
        ctx.stroke();

        if (CONFIG.labels) {
          ctx.font = `500 10px "JetBrains Mono", ui-monospace, monospace`;
          ctx.fillStyle = isOriginal ? "rgba(237, 184, 139, 0.65)" : "rgba(182, 177, 214, 0.65)";
          ctx.textAlign = "left";
          ctx.fillText(`W:${Math.round(bw)} H:${Math.round(bh)}`, bx + 2, by - 5);
          ctx.textAlign = "right";
          ctx.fillStyle = isOriginal ? "rgba(23, 190, 187, 0.72)" : "rgba(34, 211, 238, 0.72)";
          ctx.fillText(`DASH 4/2 • KICK`, bx + bw - 2, by + bh + 12);
        }
      }

      rafId = requestAnimationFrame(drawFrame);
    }

    function wake() {
      if (rafId === null && inView && document.visibilityState !== "hidden") {
        lastTs = performance.now();
        rafId = requestAnimationFrame(drawFrame);
      }
    }

    measureLayout();
    wake();

    if ("ResizeObserver" in window) {
      new ResizeObserver(() => {
        measureLayout();
        wake();
      }).observe(root);
    }
    window.addEventListener(
      "resize",
      () => {
        measureLayout();
        wake();
      },
      { passive: true }
    );

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        measureLayout();
        wake();
      });
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            inView = entry.isIntersecting;
            if (inView) {
              wake();
            } else if (rafId !== null) {
              cancelAnimationFrame(rafId);
              rafId = null;
            }
          });
        },
        { threshold: 0.05 }
      ).observe(root);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      } else if (inView) {
        wake();
      }
    });

    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", () => {
        wake();
      });
    }
  }

  window.initTechText = initTechText;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTechText, { once: true });
  } else {
    initTechText();
  }
})();
