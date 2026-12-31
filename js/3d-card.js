/* ==========================================================================
   Button-Free 3D Card Tilt & Depth Engine (js/3d-card.js)
   Vanilla JS spring physics (stiffness = 150, damping = 15) mapping pointer
   to rotateX (+10.5deg..-10.5deg) and rotateY (-10.5deg..+10.5deg) with
   translateZ depth layers and subtle contrast gradient. Zero extra buttons,
   skips Cyber-Striker 3D canvas, respects hover:hover & reduced motion.
   ========================================================================== */

(() => {
  "use strict";

  const STIFFNESS = 150;
  const DAMPING = 15;
  const MAX_TILT_DEG = 10.5;
  const WIDE_MAX_RX_DEG = 4.0;
  const WIDE_MAX_RY_DEG = 3.0;

  const CARD_SELECTORS = [
    ".hero",
    ".profile-orb-card",
    ".bento-card",
    ".spotlight-card",
    ".milestone-pill",
    ".tech-stack-stage",
    ".notes-toolbar",
    ".note-card",
    ".weather-hero-card",
    ".mood-preview-card",
    ".notice-banner",
    ".sports-card",
    ".gallery-card",
    ".calendar-panel",
    ".milestones-panel",
    ".milestone-item",
    ".contact-form",
    ".contact-info",
  ];

  const SKIP_SELECTOR = ".hockey-shell, #hockey-viewport, #hockey-canvas, #hockey-canvas-2d";

  let initialized = false;

  function init3DCards() {
    if (initialized) return;
    initialized = true;

    const hoverFineQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const canTilt = () => hoverFineQuery.matches && !reducedMotionQuery.matches;

    const states = new Map();
    let rafId = null;
    let lastTs = 0;

    function resetState(st) {
      st.targetRx = 0;
      st.targetRy = 0;
      st.el.classList.remove("is-tilting");
    }

    function applyTransform(st) {
      if (!canTilt()) {
        st.el.style.setProperty("--c3d-rx", "0deg");
        st.el.style.setProperty("--c3d-ry", "0deg");
        st.el.classList.remove("is-tilting");
        return;
      }
      st.el.style.setProperty("--c3d-rx", `${st.rx.toFixed(3)}deg`);
      st.el.style.setProperty("--c3d-ry", `${st.ry.toFixed(3)}deg`);
    }

    function stepLoop(ts) {
      const dt = Math.min((ts - lastTs) / 1000, 0.032) || 0.016;
      lastTs = ts;

      let anyActive = false;

      states.forEach((st) => {
        if (!st.el.isConnected) {
          states.delete(st.el);
          return;
        }
        if (!canTilt()) {
          st.rx = 0;
          st.ry = 0;
          st.vrx = 0;
          st.vry = 0;
          applyTransform(st);
          return;
        }

        const ax = (st.targetRx - st.rx) * STIFFNESS - st.vrx * DAMPING;
        const ay = (st.targetRy - st.ry) * STIFFNESS - st.vry * DAMPING;
        st.vrx += ax * dt;
        st.vry += ay * dt;
        st.rx += st.vrx * dt;
        st.ry += st.vry * dt;

        applyTransform(st);

        const settled =
          Math.abs(st.targetRx - st.rx) < 0.015 &&
          Math.abs(st.vrx) < 0.04 &&
          Math.abs(st.targetRy - st.ry) < 0.015 &&
          Math.abs(st.vry) < 0.04;

        if (!settled) {
          anyActive = true;
        } else {
          st.rx = st.targetRx;
          st.ry = st.targetRy;
          st.vrx = 0;
          st.vry = 0;
          applyTransform(st);
        }
      });

      if (anyActive) {
        rafId = requestAnimationFrame(stepLoop);
      } else {
        rafId = null;
      }
    }

    function wake() {
      if (rafId === null) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(stepLoop);
      }
    }

    function markDepthLayers(el) {
      // Tag existing children with depth classes (24px-40px) — NEVER inject buttons or arrows
      if (el.matches(".hero")) {
        el.querySelectorAll(".hero-content").forEach((c) => c.classList.add("card3d-z24"));
      } else if (el.matches(".profile-orb-card")) {
        el.querySelectorAll(".orb-center").forEach((c) => c.classList.add("card3d-z40"));
      } else if (el.matches(".bento-card")) {
        el.querySelectorAll(".card-icon, h3").forEach((c) => c.classList.add("card3d-z40"));
        el.querySelectorAll("p, .card-link").forEach((c) => c.classList.add("card3d-z24"));
      } else if (el.matches(".spotlight-card")) {
        el.querySelectorAll("h3").forEach((c) => c.classList.add("card3d-z32"));
        el.querySelectorAll("p, .spotlight-pills").forEach((c) => c.classList.add("card3d-z24"));
      } else if (el.matches(".tech-stack-stage")) {
        el.querySelectorAll(".tech-stack-heading").forEach((c) => c.classList.add("card3d-z32"));
        el.querySelectorAll(".tech-chip").forEach((c) => c.classList.add("card3d-z24"));
      } else if (el.matches(".notes-toolbar")) {
        el.querySelectorAll(".notes-search-wrap").forEach((c) => c.classList.add("card3d-z24"));
      } else if (el.matches(".notice-banner")) {
        el.querySelectorAll("strong, p").forEach((c) => c.classList.add("card3d-z24"));
      } else if (el.matches(".note-card")) {
        el.querySelectorAll(".note-card-top, h3").forEach((c) => c.classList.add("card3d-z40"));
        el.querySelectorAll("p").forEach((c) => c.classList.add("card3d-z24"));
      } else if (el.matches(".gallery-card")) {
        el.querySelectorAll(".media-frame").forEach((c) => c.classList.add("card3d-z24"));
        el.querySelectorAll("figcaption").forEach((c) => c.classList.add("card3d-z40"));
      } else if (el.matches(".sports-card")) {
        el.querySelectorAll(".sports-meta, h3").forEach((c) => c.classList.add("card3d-z40"));
        el.querySelectorAll("p, .sports-link").forEach((c) => c.classList.add("card3d-z24"));
      } else if (el.matches(".weather-hero-card")) {
        el.querySelectorAll(".weather-main-row").forEach((c) => c.classList.add("card3d-z40"));
        el.querySelectorAll(".weather-metrics, .weather-status-note").forEach((c) =>
          c.classList.add("card3d-z24")
        );
      } else if (el.matches(".mood-preview-card")) {
        // Keep #mood-tab-bar flat (translateZ(0)) so LiquidGlassTabBar slot metrics stay razor-exact
        el.querySelectorAll("h3").forEach((c) => c.classList.add("card3d-z24"));
      } else if (el.matches(".calendar-panel")) {
        el.querySelectorAll(".calendar-header").forEach((c) => c.classList.add("card3d-z24"));
      } else if (el.matches(".contact-form")) {
        el.querySelectorAll("h3").forEach((c) => c.classList.add("card3d-z32"));
      } else if (el.matches(".contact-info")) {
        el.querySelectorAll("h3").forEach((c) => c.classList.add("card3d-z40"));
        el.querySelectorAll(".info-list").forEach((c) => c.classList.add("card3d-z24"));
      } else if (el.matches(".milestones-panel")) {
        el.querySelectorAll(".panel-header-row").forEach((c) => c.classList.add("card3d-z40"));
        el.querySelectorAll(".milestone-list").forEach((c) => c.classList.add("card3d-z24"));
      } else if (el.matches(".milestone-pill, .milestone-item")) {
        el.querySelectorAll("strong, .milestone-date").forEach((c) => c.classList.add("card3d-z24"));
      }
    }

    function attachCard(el) {
      if (!el || el.matches(SKIP_SELECTOR) || el.closest(SKIP_SELECTOR)) return;
      if (states.has(el)) return;

      el.classList.add("card3d-surface");
      if (el.parentElement) {
        el.parentElement.classList.add("card3d-perspective");
      }
      markDepthLayers(el);

      const st = {
        el,
        rx: 0,
        ry: 0,
        vrx: 0,
        vry: 0,
        targetRx: 0,
        targetRy: 0,
      };
      states.set(el, st);

      el.addEventListener(
        "pointermove",
        (e) => {
          if (!canTilt() || e.pointerType !== "mouse") return;
          // Pause card tilt while actively dragging a LiquidGlassTabBar inside the card
          if (e.target && typeof e.target.closest === "function" && e.target.closest(".lgtb-track.is-dragging")) {
            return;
          }
          const r = el.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0) return;

          const px = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
          const py = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));

          // Aspect-aware tilt: wide banners (width > height * 2.2) cap at +-4deg X / +-3deg Y
          const isWide = r.width > r.height * 2.2;
          const maxRx = isWide ? WIDE_MAX_RX_DEG : MAX_TILT_DEG;
          const maxRy = isWide ? WIDE_MAX_RY_DEG : MAX_TILT_DEG;
          st.targetRx = (0.5 - py) * (maxRx * 2);
          st.targetRy = (px - 0.5) * (maxRy * 2);

          el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
          el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
          el.classList.add("is-tilting");
          wake();
        },
        { passive: true }
      );

      el.addEventListener(
        "pointerleave",
        () => {
          resetState(st);
          wake();
        },
        { passive: true }
      );

      el.addEventListener(
        "pointercancel",
        () => {
          resetState(st);
          wake();
        },
        { passive: true }
      );
    }

    function scanAll() {
      CARD_SELECTORS.forEach((sel) => {
        document.querySelectorAll(sel).forEach(attachCard);
      });
    }

    scanAll();

    // Re-attach automatically when Sports News or Saved Milestones rebuild cards
    const sportsGrid = document.getElementById("sports-grid");
    if (sportsGrid && "MutationObserver" in window) {
      new MutationObserver(() => {
        sportsGrid.querySelectorAll(".sports-card").forEach(attachCard);
      }).observe(sportsGrid, { childList: true });
    }
    const milestoneList = document.getElementById("milestone-list");
    if (milestoneList && "MutationObserver" in window) {
      new MutationObserver(() => {
        milestoneList.querySelectorAll(".milestone-item").forEach(attachCard);
      }).observe(milestoneList, { childList: true });
    }

    const onEnvChange = () => {
      if (!canTilt()) {
        states.forEach((st) => {
          resetState(st);
          st.rx = 0;
          st.ry = 0;
          st.vrx = 0;
          st.vry = 0;
          applyTransform(st);
        });
      }
    };
    if (typeof hoverFineQuery.addEventListener === "function") {
      hoverFineQuery.addEventListener("change", onEnvChange);
    }
    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", onEnvChange);
    }
  }

  window.init3DCards = init3DCards;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init3DCards, { once: true });
  } else {
    init3DCards();
  }
})();
