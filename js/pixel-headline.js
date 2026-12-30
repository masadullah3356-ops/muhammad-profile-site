/* ==========================================================================
   PixelHeadline — Vanilla JS SVG Pixel Matrix Headline (BUILT BY MUHAMMAD)
   Ported from @kedhareswer pixel-headline.tsx (zero React/GSAP/npm deps):
   - Responsive container-query SVG pixel grid with screen-reader <span>
   - IntersectionObserver (threshold: 0.2) expo-out scatter-to-snap assembly
   - Mouse pointermove repel (RADIUS = 3.4 units) + elastic spring-back
   - Multi-stage traveling wave shimmer & 4-stop Original palette cycling
     (#17BEBB -> #EDB88B -> #EF3E36 -> #FAD8D6) + cursor brush highlight
   - Honors prefers-reduced-motion: reduce
   ========================================================================== */

(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const RADIUS = 3.4;

  // Crisp 5x7 pixel glyphs
  const GLYPHS = {
    A: [
      "01110",
      "10001",
      "10001",
      "11111",
      "10001",
      "10001",
      "10001",
    ],
    B: [
      "11110",
      "10001",
      "10001",
      "11110",
      "10001",
      "10001",
      "11110",
    ],
    D: [
      "11110",
      "10001",
      "10001",
      "10001",
      "10001",
      "10001",
      "11110",
    ],
    H: [
      "10001",
      "10001",
      "10001",
      "11111",
      "10001",
      "10001",
      "10001",
    ],
    I: [
      "11111",
      "00100",
      "00100",
      "00100",
      "00100",
      "00100",
      "11111",
    ],
    L: [
      "10000",
      "10000",
      "10000",
      "10000",
      "10000",
      "10000",
      "11111",
    ],
    M: [
      "10001",
      "11011",
      "10101",
      "10101",
      "10001",
      "10001",
      "10001",
    ],
    T: [
      "11111",
      "00100",
      "00100",
      "00100",
      "00100",
      "00100",
      "00100",
    ],
    U: [
      "10001",
      "10001",
      "10001",
      "10001",
      "10001",
      "10001",
      "01110",
    ],
    Y: [
      "10001",
      "10001",
      "01010",
      "00100",
      "00100",
      "00100",
      "00100",
    ],
  };

  // Multi-stop Original palette RGB stops: Tropical Teal -> Sandy Clay -> Cinnabar -> Soft Blush
  const PALETTE_STOPS = [
    [23, 190, 187],   // #17BEBB Tropical Teal
    [237, 184, 139],  // #EDB88B Sandy Clay
    [239, 62, 54],    // #EF3E36 Cinnabar
    [250, 216, 214],  // #FAD8D6 Soft Blush
  ];

  function lerpColor(t) {
    const wrapped = ((t % 1) + 1) % 1;
    const scaled = wrapped * PALETTE_STOPS.length;
    const idx = Math.floor(scaled) % PALETTE_STOPS.length;
    const next = (idx + 1) % PALETTE_STOPS.length;
    const f = scaled - Math.floor(scaled);
    const a = PALETTE_STOPS[idx];
    const b = PALETTE_STOPS[next];
    const r = Math.round(a[0] + (b[0] - a[0]) * f);
    const g = Math.round(a[1] + (b[1] - a[1]) * f);
    const bl = Math.round(a[2] + (b[2] - a[2]) * f);
    return `rgb(${r}, ${g}, ${bl})`;
  }

  function layoutPixels(lines) {
    const charW = 5;
    const charH = 7;
    const charGap = 1.4;
    const spaceW = 3.2;
    const lineGap = 2.6;
    const padX = 2.5;
    const padY = 2.2;

    const lineWidths = lines.map((line) => {
      let w = 0;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        w += ch === " " ? spaceW : charW;
        if (i < line.length - 1) w += charGap;
      }
      return w;
    });

    const maxLineW = Math.max(...lineWidths, 1);
    const totalW = maxLineW + padX * 2;
    const totalH = lines.length * charH + (lines.length - 1) * lineGap + padY * 2;
    const pixels = [];

    let seed = 4219;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    lines.forEach((line, lineIdx) => {
      let cursorX = padX + (maxLineW - lineWidths[lineIdx]) / 2;
      const baseY = padY + lineIdx * (charH + lineGap);

      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === " ") {
          cursorX += spaceW + charGap;
          continue;
        }
        const bitmap = GLYPHS[ch];
        if (bitmap) {
          for (let row = 0; row < charH; row++) {
            for (let col = 0; col < charW; col++) {
              if (bitmap[row][col] === "1") {
                const gx = cursorX + col;
                const gy = baseY + row;
                const ang = nextRand() * Math.PI * 2;
                const dist = 5 + nextRand() * 14;
                pixels.push({
                  gx,
                  gy,
                  x: gx,
                  y: gy,
                  vx: 0,
                  vy: 0,
                  scatterX: Math.cos(ang) * dist,
                  scatterY: Math.sin(ang) * dist - 4,
                  delay: (gx / totalW) * 0.42 + nextRand() * 0.22,
                  sparkleSeed: nextRand(),
                  brush: 0,
                  el: null,
                });
              }
            }
          }
        }
        cursorX += charW + charGap;
      }
    });

    return { pixels, totalW, totalH };
  }

  let initialized = false;

  function initPixelHeadline() {
    if (initialized) return;
    const root = document.getElementById("pixel-headline-root");
    if (!root) return;
    initialized = true;

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const { pixels, totalW, totalH } = layoutPixels(["BUILT BY", "MUHAMMAD"]);

    root.innerHTML = "";
    const srSpan = document.createElement("span");
    srSpan.className = "pxh-sr";
    srSpan.textContent = "BUILT BY MUHAMMAD";
    root.appendChild(srSpan);

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "pxh-svg");
    svg.setAttribute("viewBox", `0 0 ${totalW.toFixed(2)} ${totalH.toFixed(2)}`);
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    root.style.setProperty("--pxh-cols", totalW.toFixed(2));

    const pxSize = 0.86;
    const frag = document.createDocumentFragment();
    pixels.forEach((p) => {
      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("class", "pxh-px");
      rect.setAttribute("width", String(pxSize));
      rect.setAttribute("height", String(pxSize));
      rect.setAttribute("rx", "0.18");
      rect.setAttribute("x", p.gx.toFixed(3));
      rect.setAttribute("y", p.gy.toFixed(3));
      p.el = rect;
      frag.appendChild(rect);
    });
    svg.appendChild(frag);
    root.appendChild(svg);

    let assembled = false;
    let assembleStart = 0;
    let inView = false;
    let rafId = null;
    let lastTs = 0;
    let pointerSvg = { active: false, x: -999, y: -999 };

    function setStaticState() {
      assembled = true;
      pixels.forEach((p) => {
        p.x = p.gx;
        p.y = p.gy;
        p.vx = 0;
        p.vy = 0;
        p.el.setAttribute("x", p.gx.toFixed(3));
        p.el.setAttribute("y", p.gy.toFixed(3));
        p.el.style.opacity = "1";
        p.el.style.fill = "";
        p.el.style.fillOpacity = "";
        p.el.classList.remove("is-lit", "is-brushed");
      });
    }

    if (reducedMotionQuery.matches) {
      setStaticState();
    }

    function clientToSvg(clientX, clientY) {
      const ctm = svg.getScreenCTM();
      if (ctm) {
        const pt = svg.createSVGPoint();
        pt.x = clientX;
        pt.y = clientY;
        const res = pt.matrixTransform(ctm.inverse());
        return { x: res.x, y: res.y };
      }
      const r = svg.getBoundingClientRect();
      return {
        x: ((clientX - r.left) / Math.max(1, r.width)) * totalW,
        y: ((clientY - r.top) / Math.max(1, r.height)) * totalH,
      };
    }

    root.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType !== "mouse" || reducedMotionQuery.matches) return;
        const pt = clientToSvg(e.clientX, e.clientY);
        pointerSvg.active = true;
        pointerSvg.x = pt.x;
        pointerSvg.y = pt.y;
      },
      { passive: true }
    );

    root.addEventListener(
      "pointerleave",
      () => {
        pointerSvg.active = false;
      },
      { passive: true }
    );

    const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

    function tick(now) {
      if (!inView || document.visibilityState === "hidden") {
        rafId = null;
        return;
      }
      if (reducedMotionQuery.matches) {
        setStaticState();
        rafId = null;
        return;
      }

      const dt = Math.min((now - lastTs) / 1000, 0.032) || 0.016;
      lastTs = now;
      const tSec = now * 0.001;
      const assembleElapsed = assembled ? (now - assembleStart) * 0.001 : 0;

      // Rolling wave shimmer sweep parameters
      const waveHeadX = ((tSec * 16) % (totalW + 28)) - 14;
      const diagWave = tSec * 2.4;

      for (let i = 0; i < pixels.length; i++) {
        const p = pixels[i];

        // 1. Expo-out assemble-on-view progress
        let homeX = p.gx;
        let homeY = p.gy;
        let alpha = 1;
        if (assembled) {
          const localT = Math.max(0, Math.min(1, (assembleElapsed - p.delay) / 0.72));
          if (localT < 1) {
            const ease = expoOut(localT);
            homeX = p.gx + p.scatterX * (1 - ease);
            homeY = p.gy + p.scatterY * (1 - ease);
            alpha = 0.15 + ease * 0.85;
          }
        } else {
          homeX = p.gx + p.scatterX;
          homeY = p.gy + p.scatterY;
          alpha = 0;
        }

        // 2. Pointer repel (RADIUS = 3.4 units) + elastic spring-back
        let targetOffsetX = 0;
        let targetOffsetY = 0;
        let beingRepelled = false;

        if (pointerSvg.active && assembled) {
          const dx = p.gx - pointerSvg.x;
          const dy = p.gy - pointerSvg.y;
          const dist = Math.hypot(dx, dy);
          if (dist < RADIUS && dist > 0.001) {
            const force = (1 - dist / RADIUS) * 2.65;
            targetOffsetX = (dx / dist) * force;
            targetOffsetY = (dy / dist) * force;
            beingRepelled = true;
            p.brush = Math.min(1, p.brush + dt * 9);
          }
        }
        if (!beingRepelled) {
          p.brush = Math.max(0, p.brush - dt * 2.8);
        }

        const goalX = homeX + targetOffsetX;
        const goalY = homeY + targetOffsetY;
        const stiff = beingRepelled ? 260 : 210;
        const damp = beingRepelled ? 18 : 15;

        const ax = (goalX - p.x) * stiff - p.vx * damp;
        const ay = (goalY - p.y) * stiff - p.vy * damp;
        p.vx += ax * dt;
        p.vy += ay * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        p.el.setAttribute("x", p.x.toFixed(3));
        p.el.setAttribute("y", p.y.toFixed(3));
        p.el.style.opacity = alpha.toFixed(3);

        // 3. Original-only traveling wave shimmer + brushed accent highlight; crisp #FAD8D6 base
        const isOriginal = document.body.dataset.mood === "original";
        if (!isOriginal) {
          p.el.classList.remove("is-lit", "is-brushed");
          p.el.style.fill = "";
          p.el.style.fillOpacity = "0.92";
          continue;
        }

        const distToSweep = Math.abs(p.gx - waveHeadX);
        const sweepHit = distToSweep < 2.6 ? 1 - distToSweep / 2.6 : 0;
        const sparkle =
          Math.sin(tSec * 2.8 + p.sparkleSeed * 42) * Math.cos(tSec * 1.7 + p.gx * 0.45) > 0.9
            ? 1
            : 0;

        const isLit = (sweepHit > 0.35 && p.sparkleSeed > 0.55) || sparkle > 0;
        if (p.brush > 0.12) {
          p.el.classList.add("is-brushed");
          p.el.classList.remove("is-lit");
          p.el.style.fill = p.brush > 0.62 ? "#17BEBB" : p.brush > 0.32 ? "#EDB88B" : "#EF3E36";
          p.el.style.fillOpacity = "1";
        } else if (isLit) {
          p.el.classList.add("is-lit");
          p.el.classList.remove("is-brushed");
          const cyclePos = tSec * 0.28 + p.gx * 0.022 + p.gy * 0.016;
          p.el.style.fill = lerpColor(cyclePos);
          p.el.style.fillOpacity = "1";
        } else {
          p.el.classList.remove("is-lit", "is-brushed");
          p.el.style.fill = "";
          p.el.style.fillOpacity = "0.9";
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    function startLoop() {
      if (reducedMotionQuery.matches) {
        setStaticState();
        return;
      }
      if (rafId === null && inView && document.visibilityState !== "hidden") {
        lastTs = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    }

    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            inView = entry.isIntersecting;
            if (inView) {
              if (!assembled) {
                assembled = true;
                assembleStart = performance.now();
              }
              startLoop();
            } else if (rafId !== null) {
              cancelAnimationFrame(rafId);
              rafId = null;
            }
          });
        },
        { threshold: 0.2 }
      );
      io.observe(root);
    } else {
      inView = true;
      assembled = true;
      assembleStart = performance.now();
      startLoop();
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      } else if (inView) {
        startLoop();
      }
    });

    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", () => {
        if (reducedMotionQuery.matches) {
          setStaticState();
          if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
        } else if (inView) {
          startLoop();
        }
      });
    }
  }

  window.initPixelHeadline = initPixelHeadline;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPixelHeadline, { once: true });
  } else {
    initPixelHeadline();
  }
})();
