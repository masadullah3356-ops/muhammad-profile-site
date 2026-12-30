/* ==========================================================================
   Site Motion — MAX ANIMATION MODE (Single 60 FPS rAF Engine, Vanilla JS)
   Starfield Particle Canvas, Magnetic Cursor Glow, Click Ripples,
   Top Neon Scroll-Progress Bar, 3D Tilt + Spotlight Cards, Magnetic Buttons,
   Alternating Section Choreography, Tech Stack Float, and Gallery Parallax.
   ========================================================================== */

(() => {
  "use strict";

  function initSiteMotion() {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));

    // DOM Elements
    const progressBar = document.querySelector("#scroll-progress");
    const particleCanvas = document.querySelector("#bg-particles");
    const pCtx = particleCanvas ? particleCanvas.getContext("2d") : null;
    const cursorGlow = document.querySelector("#cursor-glow");

    // 1. Seeded Starfield Particle Canvas (disabled on touch or reduced-motion)
    let pWidth = 0;
    let pHeight = 0;
    let starParticles = [];
    const enablePointerFx = !prefersReducedMotion && !isCoarsePointer;

    function seedParticles() {
      if (!particleCanvas || !pCtx || !enablePointerFx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      pWidth = window.innerWidth;
      pHeight = window.innerHeight;
      particleCanvas.width = Math.floor(pWidth * dpr);
      particleCanvas.height = Math.floor(pHeight * dpr);
      pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.min(54, Math.max(24, Math.floor((pWidth * pHeight) / 26000)));
      starParticles = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * pWidth,
        y: Math.random() * pHeight,
        vx: (Math.random() - 0.5) * 0.42,
        vy: (Math.random() - 0.5) * 0.42,
        r: 1.2 + Math.random() * 1.8,
        idx: i % 3,
      }));
    }

    // 2. Magnetic Cursor Glow & Click Ripple Shockwaves
    const mouse = { x: -999, y: -999, active: false };
    const glowPos = { x: -999, y: -999 };

    if (enablePointerFx) {
      seedParticles();
      window.addEventListener("resize", seedParticles, { passive: true });

      window.addEventListener(
        "pointermove",
        (e) => {
          if (e.pointerType !== "mouse") return;
          mouse.x = e.clientX;
          mouse.y = e.clientY;
          if (!mouse.active) {
            mouse.active = true;
            glowPos.x = e.clientX;
            glowPos.y = e.clientY;
            if (cursorGlow) cursorGlow.style.opacity = "1";
          }
        },
        { passive: true }
      );

      document.addEventListener("pointerleave", () => {
        mouse.active = false;
        if (cursorGlow) cursorGlow.style.opacity = "0";
      });

      document.addEventListener("click", (e) => {
        if (e.target.closest("#hockey-viewport")) return;
        const ripple = document.createElement("span");
        ripple.className = "click-ripple";
        ripple.style.left = `${e.clientX}px`;
        ripple.style.top = `${e.clientY}px`;
        document.body.appendChild(ripple);
        ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
      });
    }

    // 3. 3D Perspective Tilt (±6deg) + Cursor Spotlight on Cards
    const tiltSelectors = [
      ".note-card",
      ".weather-hero-card",
      ".mood-preview-card",
      ".sports-card",
      ".calendar-panel",
      ".milestones-panel",
      ".gallery-card",
    ];

    function attach3DTilt(el) {
      if (el.dataset.smTilt === "1") return;
      el.dataset.smTilt = "1";
      el.classList.add("card-3d-tilt");
      if (!enablePointerFx) return;

      el.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / Math.max(1, r.width);
        const py = (e.clientY - r.top) / Math.max(1, r.height);
        const rx = Math.max(-6, Math.min(6, (0.5 - py) * 12));
        const ry = Math.max(-6, Math.min(6, (px - 0.5) * 12));
        el.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
        el.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
        el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      });

      el.addEventListener("pointerleave", () => {
        el.style.setProperty("--rx", "0deg");
        el.style.setProperty("--ry", "0deg");
      });
    }

    tiltSelectors.forEach((sel) => {
      document.querySelectorAll(sel).forEach(attach3DTilt);
    });

    // 4. Magnetic Buttons (elastic pull via CSS custom properties so :active scale(0.96) composes cleanly)
    if (enablePointerFx) {
      const magSelectors = [
        "#contact-submit",
        "#mailto-direct",
        "#copy-email-btn",
        "#hockey-restart-btn",
        "#weather-refresh",
      ];
      magSelectors.forEach((sel) => {
        const btn = document.querySelector(sel);
        if (!btn) return;
        btn.addEventListener("pointermove", (e) => {
          if (e.pointerType !== "mouse") return;
          const r = btn.getBoundingClientRect();
          const dx = (e.clientX - (r.left + r.width / 2)) * 0.22;
          const dy = (e.clientY - (r.top + r.height / 2)) * 0.26;
          btn.style.setProperty("--mag-x", `${dx.toFixed(1)}px`);
          btn.style.setProperty("--mag-y", `${dy.toFixed(1)}px`);
        });
        btn.addEventListener("pointerleave", () => {
          btn.style.setProperty("--mag-x", "0px");
          btn.style.setProperty("--mag-y", "0px");
        });
      });
    }

    // 5. Alternating Section Entrance Choreography
    const choreoMap = [
      ["#section-overview .bento-card", "choreo-left"],
      ["#section-notes .note-card", "choreo-zoom"],
      ["#section-calendar .calendar-panel, #section-calendar .milestones-panel, #section-calendar .milestone-item", "choreo-right"],
      ["#section-gallery .gallery-card", "choreo-blur"],
      ["#section-weather .weather-hero-card, #section-weather .mood-preview-card", "choreo-left"],
      ["#section-sports .sports-card", "choreo-right"],
      ["#section-contact .contact-form, #section-contact .contact-info", "choreo-zoom"],
    ];

    const choreoObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("choreo-in");
            choreoObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );

    function applyChoreography() {
      choreoMap.forEach(([sel, cls]) => {
        document.querySelectorAll(sel).forEach((el, idx) => {
          if (el.dataset.smChoreo === "1") return;
          el.dataset.smChoreo = "1";
          if (prefersReducedMotion) {
            el.classList.add("choreo-in");
            return;
          }
          el.classList.add("choreo-item", cls);
          el.style.transitionDelay = `${Math.min((idx % 6) * 55, 260)}ms`;
          choreoObserver.observe(el);
        });
      });
    }
    applyChoreography();

    // Re-apply tilt & choreography when Sports News filters rebuild cards
    const sportsGrid = document.querySelector("#sports-grid");
    if (sportsGrid && "MutationObserver" in window) {
      new MutationObserver(() => {
        document.querySelectorAll("#sports-grid .sports-card").forEach((c) => {
          attach3DTilt(c);
        });
        applyChoreography();
      }).observe(sportsGrid, { childList: true });
    }

    // 6. Tech Stack Scatter + seeded idle float & AI Gallery Parallax
    const techStage = document.querySelector("#tech-stack-stage");
    const techChips = Array.from(document.querySelectorAll(".tech-chip")).map((el, i) => ({
      el,
      sx: Number(el.dataset.scatterX || 0),
      sy: Number(el.dataset.scatterY || 0),
      sr: Number(el.dataset.scatterR || 0),
      phase: i * 1.17 + Math.random() * 0.6,
      floatSpeed: 1.25 + (i % 3) * 0.28,
      floatAmpY: 4.5 + (i % 2) * 2.0,
      floatAmpRot: 1.8 + (i % 2) * 0.8,
    }));
    const gallerySection = document.querySelector("#section-gallery");
    const galleryMediaEls = Array.from(
      document.querySelectorAll(".gallery-card .media-frame > img, .gallery-card .media-frame > video")
    );
    let isTechInView = false;
    let isGalleryInView = false;

    if ("IntersectionObserver" in window) {
      const viewObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.target === techStage) isTechInView = entry.isIntersecting;
            if (entry.target === gallerySection) isGalleryInView = entry.isIntersecting;
          });
        },
        { rootMargin: "120px 0px" }
      );
      if (techStage) viewObserver.observe(techStage);
      if (gallerySection) viewObserver.observe(gallerySection);
    }

    function updateProgressBar() {
      if (!progressBar) return;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = clamp(window.scrollY / maxScroll);
      progressBar.style.transform = `scaleX(${pct.toFixed(4)})`;
    }

    if (prefersReducedMotion) {
      window.addEventListener("scroll", updateProgressBar, { passive: true });
      updateProgressBar();
      return;
    }

    // Single Shared 60 FPS requestAnimationFrame Loop
    let lastMs = 0;

    function tick(nowMs) {
      requestAnimationFrame(tick);
      const dt = Math.min((nowMs - lastMs) / 1000, 0.05) || 0.016;
      lastMs = nowMs;
      const t = nowMs * 0.001;
      const vh = window.innerHeight || 800;

      // A. Top Neon Scroll Progress Bar
      updateProgressBar();

      // B. Custom Magnetic Cursor Glow (lerp)
      if (enablePointerFx && cursorGlow && mouse.active) {
        const k = 1 - Math.exp(-dt * 12);
        glowPos.x += (mouse.x - glowPos.x) * k;
        glowPos.y += (mouse.y - glowPos.y) * k;
        cursorGlow.style.transform = `translate3d(${glowPos.x.toFixed(1)}px, ${glowPos.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }

      // C. Animated Starfield / Particle Canvas
      if (enablePointerFx && pCtx && starParticles.length > 0) {
        pCtx.clearRect(0, 0, pWidth, pHeight);
        for (let i = 0; i < starParticles.length; i++) {
          const p = starParticles[i];
          if (mouse.active) {
            const dx = p.x - mouse.x;
            const dy = p.y - mouse.y;
            const d2 = dx * dx + dy * dy;
            if (d2 > 1 && d2 < 16900) {
              const dist = Math.sqrt(d2);
              const force = (130 - dist) / 130;
              p.x += (dx / dist) * force * 1.4;
              p.y += (dy / dist) * force * 1.4;
            }
          }
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0) p.x = pWidth;
          if (p.x > pWidth) p.x = 0;
          if (p.y < 0) p.y = pHeight;
          if (p.y > pHeight) p.y = 0;

          const isOriginal = document.body.dataset.mood === "original";
          pCtx.fillStyle = isOriginal
            ? p.idx === 0
              ? "rgba(239, 62, 54, 0.74)"
              : p.idx === 1
              ? "rgba(23, 190, 187, 0.76)"
              : "rgba(237, 184, 139, 0.72)"
            : p.idx % 2 === 0
            ? "rgba(139, 92, 246, 0.72)"
            : "rgba(34, 211, 238, 0.72)";
          pCtx.beginPath();
          pCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          pCtx.fill();

          for (let j = i + 1; j < starParticles.length; j++) {
            const q = starParticles[j];
            const lx = p.x - q.x;
            const ly = p.y - q.y;
            const ld2 = lx * lx + ly * ly;
            if (ld2 < 15625) {
              const alpha = (1 - Math.sqrt(ld2) / 125) * 0.22;
              pCtx.strokeStyle = isOriginal
                ? `rgba(23, 190, 187, ${alpha.toFixed(3)})`
                : `rgba(139, 92, 246, ${alpha.toFixed(3)})`;
              pCtx.lineWidth = 1;
              pCtx.beginPath();
              pCtx.moveTo(p.x, p.y);
              pCtx.lineTo(q.x, q.y);
              pCtx.stroke();
            }
          }
        }
      }

      // D. Tech Stack Scatter + seeded idle float
      if (techStage && techChips.length > 0 && isTechInView) {
        const r = techStage.getBoundingClientRect();
        const centerOffset = (r.top + r.height / 2 - vh * 0.5) / (vh * 0.65);
        const scatter = Math.min(1, Math.abs(centerOffset));
        const maxSpreadX = Math.min(window.innerWidth * 0.055, 34);
        const maxSpreadY = 22;

        for (let i = 0; i < techChips.length; i++) {
          const c = techChips[i];
          const floatY = Math.sin(t * c.floatSpeed + c.phase) * c.floatAmpY;
          const floatRot = Math.cos(t * c.floatSpeed * 0.85 + c.phase) * c.floatAmpRot;
          const tx = c.sx * maxSpreadX * scatter;
          const ty = c.sy * maxSpreadY * scatter + floatY;
          const rot = c.sr * scatter + floatRot;
          c.el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`;
        }
      }

      // E. AI Gallery Parallax Scrolling
      if (gallerySection && isGalleryInView) {
        for (let i = 0; i < galleryMediaEls.length; i++) {
          const media = galleryMediaEls[i];
          const frame = media.parentElement;
          if (!frame) continue;
          if (frame.parentElement && frame.parentElement.matches(":hover")) {
            media.style.transform = "";
            continue;
          }
          const rect = frame.getBoundingClientRect();
          const norm = clamp((rect.top + rect.height / 2) / vh, 0, 1) - 0.5;
          const py = norm * -18;
          media.style.transform = `translate3d(0, ${py.toFixed(1)}px, 0) scale(1.06)`;
        }
      }
    }

    requestAnimationFrame(tick);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSiteMotion);
  } else {
    initSiteMotion();
  }
})();
