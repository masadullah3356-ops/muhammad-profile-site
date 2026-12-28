/* ==========================================================================
   Site Motion — Section-Varied 60 FPS Choreography (Vanilla JS)
   Aurora drift, Tech Stack seeded float + scatter, 3D Note spotlight tilt,
   Calendar/Sports slide-and-settle, and AI Gallery parallax depth.
   ========================================================================== */

(() => {
  "use strict";

  function initSiteMotion() {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));

    // 1. Aurora Background bands (subtle ambient violet-cyan drift behind header/hero)
    const auroraBands = Array.from(document.querySelectorAll(".aurora-band"));
    const auroraSeeds = auroraBands.map((_, i) => ({
      phase: i * 2.1,
      speed: 0.22 + i * 0.08,
      ampX: 28 + i * 10,
      ampY: 16 + i * 6,
    }));

    // 2. Tech Stack Scatter + seeded gentle idle float (no per-frame Math.random)
    const techStage = document.querySelector("#tech-stack-stage");
    const techChips = Array.from(document.querySelectorAll(".tech-chip")).map((el, i) => ({
      el,
      sx: Number(el.dataset.scatterX || 0),
      sy: Number(el.dataset.scatterY || 0),
      sr: Number(el.dataset.scatterR || 0),
      // Seeded once on init
      phase: i * 1.17 + (Math.random() * 0.6),
      floatSpeed: 1.25 + (i % 3) * 0.28,
      floatAmpY: 4.5 + (i % 2) * 2.0,
      floatAmpRot: 1.8 + (i % 2) * 0.8,
    }));
    let isTechInView = false;

    // 3. Class Notes (staggered tilt-in + cursor-reactive spotlight border sheen)
    const noteCards = Array.from(document.querySelectorAll(".note-card.note-3d"));
    noteCards.forEach((card, idx) => {
      card.style.transitionDelay = `${idx * 55}ms`;
      if (!prefersReducedMotion) {
        card.addEventListener("pointermove", (e) => {
          if (e.pointerType !== "mouse") return;
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / Math.max(1, r.width);
          const py = (e.clientY - r.top) / Math.max(1, r.height);
          card.style.setProperty("--rx", `${((0.5 - py) * 10).toFixed(2)}deg`);
          card.style.setProperty("--ry", `${((px - 0.5) * 10).toFixed(2)}deg`);
          card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
          card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
        });
        card.addEventListener("pointerleave", () => {
          card.style.setProperty("--rx", "0deg");
          card.style.setProperty("--ry", "0deg");
        });
      }
    });

    // 4. AI Gallery Parallax Scrolling depth on media frames
    const gallerySection = document.querySelector("#section-gallery");
    const galleryMediaEls = Array.from(
      document.querySelectorAll(".gallery-card .media-frame > img, .gallery-card .media-frame > video")
    );
    let isGalleryInView = false;

    // 5. Calendar & Sports News crisp slide-and-settle reveals via IntersectionObserver
    const settleObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("sm-settled");
            settleObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );

    function observeSettleTargets() {
      const targets = document.querySelectorAll(
        "#section-calendar .milestone-item, #section-sports .sports-card"
      );
      targets.forEach((el, idx) => {
        if (el.dataset.smObserved === "1") return;
        el.dataset.smObserved = "1";
        el.classList.add("sm-slide-settle");
        el.style.transitionDelay = `${Math.min((idx % 6) * 50, 220)}ms`;
        settleObserver.observe(el);
      });
    }
    observeSettleTargets();

    // Re-observe Sports cards when category filter pills rebuild #sports-grid
    const sportsGrid = document.querySelector("#sports-grid");
    if (sportsGrid && "MutationObserver" in window) {
      new MutationObserver(() => observeSettleTargets()).observe(sportsGrid, {
        childList: true,
      });
    }

    // Track visibility of animated sections to keep idle CPU low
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

    // Reduced Motion: snap everything cleanly
    if (prefersReducedMotion) {
      auroraBands.forEach((b) => {
        b.style.transform = "none";
      });
      techChips.forEach(({ el }) => {
        el.style.transform = "none";
      });
      galleryMediaEls.forEach((el) => {
        el.style.transform = "none";
      });
      return;
    }

    // Single shared 60 fps requestAnimationFrame loop
    let rafId = null;

    function tick(nowMs) {
      rafId = requestAnimationFrame(tick);
      const t = nowMs * 0.001;
      const vh = window.innerHeight || 800;

      // A. Aurora ambient drift (top header/hero atmosphere)
      if (window.scrollY < vh * 1.3) {
        for (let i = 0; i < auroraBands.length; i++) {
          const s = auroraSeeds[i];
          const tx = Math.sin(t * s.speed + s.phase) * s.ampX;
          const ty = Math.cos(t * s.speed * 0.8 + s.phase) * s.ampY;
          const rot = Math.sin(t * s.speed * 0.5 + s.phase) * 3;
          auroraBands[i].style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
        }
      }

      // B. Tech Stack Scatter + gentle seeded idle float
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

      // C. AI Gallery gentle parallax scrolling depth
      if (gallerySection && isGalleryInView) {
        for (let i = 0; i < galleryMediaEls.length; i++) {
          const media = galleryMediaEls[i];
          const frame = media.parentElement;
          if (!frame) continue;
          // Skip hovered cards so CSS hover zoom stays smooth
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

    rafId = requestAnimationFrame(tick);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSiteMotion);
  } else {
    initSiteMotion();
  }
})();
