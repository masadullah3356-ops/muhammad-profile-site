/* ==========================================================================
   Text Scroll Animation (TSA) — Vanilla JS 60 FPS Scroll-Convergence Engine
   Zero frameworks, zero build step, GPU-composited (transform & opacity only)
   ========================================================================== */

(() => {
  "use strict";

  let tsaInitialized = false;

  function splitNodeTextToChars(rootEl, charsOut) {
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && node.nodeValue.trim().length > 0) {
        textNodes.push(node);
      }
    }

    textNodes.forEach((tNode) => {
      const parent = tNode.parentNode;
      if (!parent) return;
      const frag = document.createDocumentFragment();
      const parts = tNode.nodeValue.split(/(\s+)/);

      parts.forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(" "));
          return;
        }
        const wordSpan = document.createElement("span");
        wordSpan.className = "tsa-word";
        for (const ch of part) {
          const charSpan = document.createElement("span");
          charSpan.className = "tsa-char";
          charSpan.textContent = ch;
          wordSpan.appendChild(charSpan);
          charsOut.push(charSpan);
        }
        frag.appendChild(wordSpan);
      });

      parent.replaceChild(frag, tNode);
    });
  }

  function initTextScrollAnimation() {
    if (tsaInitialized) return;
    tsaInitialized = true;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));

    // 1. Auto-target every section title, subheading, badge label, and card header
    const textSelectors = [
      "#overview-title",
      ".section-heading-row h2",
      ".section-header h2",
      ".s31-heading-text",
      ".s31-v1-kicker",
      ".eyebrow",
      ".note-topic",
      ".s31-scroll-caption",
      ".bento-card h3",
      ".note-card h3",
      ".spotlight-card h3",
      ".milestones-panel h3",
      ".mood-preview-card h3",
      ".sports-card h3",
      ".contact-info h3",
      ".gallery-card figcaption strong",
    ];

    const seenTextEls = new Set();
    const textTargets = [];

    textSelectors.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        if (seenTextEls.has(el) || el.dataset.tsaReady === "1") return;
        seenTextEls.add(el);
        el.dataset.tsaReady = "1";
        el.classList.add("tsa-text");

        const chars = [];
        splitNodeTextToChars(el, chars);
        if (chars.length > 0) {
          textTargets.push({ el, chars });
        }
      });
    });

    // 2. Auto-target card & media blocks for subtle GPU scroll-convergence
    const blockSelectors = [
      ".bento-card",
      ".note-card",
      ".spotlight-card",
      ".calendar-panel",
      ".milestones-panel",
      ".hockey-shell",
      ".gallery-card",
      ".weather-hero-card",
      ".mood-preview-card",
      ".notice-banner",
      ".sports-card",
      ".contact-form",
      ".contact-info",
    ];

    const seenBlocks = new Set();
    const blockTargets = [];
    blockSelectors.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        if (seenBlocks.has(el)) return;
        seenBlocks.add(el);
        el.classList.add("tsa-block");
        blockTargets.push(el);
      });
    });

    // 3. Skiper31 & Tech Stack Scatter targets
    const techStage = document.querySelector("#tech-stack-stage");
    const techChips = Array.from(document.querySelectorAll(".tech-chip"));
    const s31StageV1 = document.querySelector('[data-s31-block="v1"]');
    const s31CharsV1 = s31StageV1 ? Array.from(s31StageV1.querySelectorAll(".char")) : [];
    const s31StageV2 = document.querySelector('[data-s31-block="v2"]');
    const s31IconsV2 = s31StageV2 ? Array.from(s31StageV2.querySelectorAll(".s31-icon-tile")) : [];
    const s31StageV3 = document.querySelector('[data-s31-block="v3"]');
    const s31IconsV3 = s31StageV3 ? Array.from(s31StageV3.querySelectorAll(".s31-icon-tile")) : [];

    let rafId = null;

    function applyReducedMotion() {
      textTargets.forEach(({ chars }) => {
        chars.forEach((ch) => {
          ch.style.transform = "none";
          ch.style.opacity = "1";
        });
      });
      blockTargets.forEach((el) => {
        el.style.transform = "none";
        el.style.opacity = "1";
      });
      techChips.forEach((chip) => {
        chip.style.transform = "none";
        chip.style.opacity = "1";
      });
      s31CharsV1.forEach((ch) => {
        ch.style.transform = "none";
        ch.style.opacity = "1";
      });
      s31IconsV2.forEach((icon) => {
        icon.style.transform = "none";
        icon.style.opacity = "1";
      });
      s31IconsV3.forEach((icon) => {
        icon.style.transform = "none";
        icon.style.opacity = "1";
      });
    }

    function updateAll() {
      rafId = null;
      if (prefersReducedMotion) {
        applyReducedMotion();
        return;
      }

      const vh = window.innerHeight || 800;

      // A. Character-level TSA convergence (0 -> 0.5 viewport entry)
      for (let i = 0; i < textTargets.length; i++) {
        const { el, chars } = textTargets[i];
        const r = el.getBoundingClientRect();
        if (r.bottom < -40 || r.top > vh + 40) continue;

        const progress = clamp((vh - r.top) / Math.max(1, vh * 0.65));
        const t = clamp(progress / 0.5);
        if (t >= 0.998) {
          if (el.dataset.tsaSettled !== "1") {
            el.dataset.tsaSettled = "1";
            chars.forEach((ch) => {
              ch.style.transform = "translate3d(0, 0, 0) rotateX(0deg)";
              ch.style.opacity = "1";
            });
          }
          continue;
        }

        el.dataset.tsaSettled = "0";
        const u = 1 - t;
        const center = (chars.length - 1) / 2;
        for (let j = 0; j < chars.length; j++) {
          const d = (j - center) / Math.max(1, center);
          const tx = d * 24 * u;
          const rx = d * 42 * u;
          const op = clamp(0.18 + t * 0.82);
          chars[j].style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0) rotateX(${rx.toFixed(1)}deg)`;
          chars[j].style.opacity = op.toFixed(3);
        }
      }

      // B. Card & Media Block convergence (clears inline transform when settled so CSS :hover 3D tilt works)
      for (let i = 0; i < blockTargets.length; i++) {
        const el = blockTargets[i];
        if (el.classList.contains("is-hidden")) continue;
        const r = el.getBoundingClientRect();
        if (r.bottom < -40 || r.top > vh + 60) continue;

        const progress = clamp((vh - r.top) / Math.max(1, vh * 0.68));
        const t = clamp(progress / 0.5);
        if (t >= 0.995) {
          if (el.dataset.tsaSettled !== "1") {
            el.dataset.tsaSettled = "1";
            el.style.transform = "";
            el.style.opacity = "1";
          }
          continue;
        }

        el.dataset.tsaSettled = "0";
        const u = 1 - t;
        const ty = 22 * u;
        const rx = 5 * u;
        const op = clamp(0.2 + t * 0.8);
        el.style.transform = `perspective(700px) translate3d(0, ${ty.toFixed(1)}px, 0) rotateX(${rx.toFixed(2)}deg)`;
        el.style.opacity = op.toFixed(3);
      }

      // C. Tech Stack Scatter
      if (techStage && techChips.length > 0) {
        const r = techStage.getBoundingClientRect();
        if (r.bottom >= -60 && r.top <= vh + 60) {
          const centerOffset = (r.top + r.height / 2 - vh * 0.5) / (vh * 0.65);
          const scatter = Math.min(1, Math.abs(centerOffset));
          const maxSpreadX = Math.min(window.innerWidth * 0.055, 34);
          const maxSpreadY = 22;

          techChips.forEach((chip) => {
            const sx = Number(chip.dataset.scatterX || 0);
            const sy = Number(chip.dataset.scatterY || 0);
            const sr = Number(chip.dataset.scatterR || 0);
            const tx = sx * maxSpreadX * scatter;
            const ty = sy * maxSpreadY * scatter;
            const rot = sr * scatter;
            chip.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`;
          });
        }
      }

      // D. Skiper31 3-Block Showcase (BUILT BY MUHAMMAD + CharacterV2 + CharacterV3)
      const getStageProgress = (el) => {
        const r = el.getBoundingClientRect();
        return clamp((vh - r.top) / Math.max(1, r.height));
      };

      if (s31StageV1 && s31CharsV1.length > 0) {
        const p = getStageProgress(s31StageV1);
        const t = clamp(p / 0.5);
        const u = 1 - t;
        const center = (s31CharsV1.length - 1) / 2;
        s31CharsV1.forEach((ch, i) => {
          const d = i - center;
          const tx = d * 50 * u;
          const rx = d * 50 * u;
          const op = clamp(0.15 + t * 0.85);
          ch.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0) rotateX(${rx.toFixed(1)}deg)`;
          ch.style.opacity = op.toFixed(3);
        });
      }

      if (s31StageV2 && s31IconsV2.length > 0) {
        const p = getStageProgress(s31StageV2);
        const t = clamp(p / 0.5);
        const u = 1 - t;
        const center = (s31IconsV2.length - 1) / 2;
        s31IconsV2.forEach((icon, i) => {
          const d = i - center;
          const tx = d * 50 * u;
          const ty = Math.abs(d) * 50 * u;
          const sc = 0.75 + 0.25 * t;
          const op = clamp(0.15 + t * 0.85);
          icon.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
          icon.style.opacity = op.toFixed(3);
        });
      }

      if (s31StageV3 && s31IconsV3.length > 0) {
        const p = getStageProgress(s31StageV3);
        const t = clamp(p / 0.5);
        const u = 1 - t;
        const center = (s31IconsV3.length - 1) / 2;
        s31IconsV3.forEach((icon, i) => {
          const d = i - center;
          const tx = d * 90 * u;
          const ty = -Math.abs(d) * 20 * u;
          const rot = d * 50 * u;
          const sc = 0.75 + 0.25 * t;
          const op = clamp(0.15 + t * 0.85);
          icon.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
          icon.style.opacity = op.toFixed(3);
        });
      }
    }

    function scheduleUpdate() {
      if (!rafId) {
        rafId = requestAnimationFrame(updateAll);
      }
    }

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    // Initial pass
    scheduleUpdate();
  }

  window.initTextScrollAnimation = initTextScrollAnimation;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTextScrollAnimation);
  } else {
    initTextScrollAnimation();
  }
})();
