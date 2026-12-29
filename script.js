/* ==========================================================================
   Muhammad Asadullah — Personal Profile Interactive Logic
   Pure vanilla JS (no build step, no API keys, ready for GitHub & Vercel)
   ========================================================================== */

(() => {
  "use strict";

  /* ==================== EASY-TO-EDIT CONFIG ==================== */
  // Replace with your public Formspree form endpoint (e.g., "https://formspree.io/f/xxxxxx")
  // Leave empty to use the built-in confirmation + mailto: fallback.
  const FORMSPREE_ENDPOINT = "";
  const CONTACT_FALLBACK_EMAIL = "muhammad.asadullah@example.com";

  // Open-Meteo Riyadh public coordinates (no API key required)
  const WEATHER_CONFIG = {
    city: "Riyadh",
    latitude: 24.7136,
    longitude: 46.6753,
  };

  // Swap sport name, categories, and headlines easily here (CORS-safe fallback cards)
  const SPORTS_CONFIG = {
    sport: "Football / Soccer",
    items: [
      {
        category: "international",
        league: "International",
        time: "Matchday Digest",
        title: "High-Press Tactics Shape Modern International Tournaments",
        summary: "Teams are increasingly blending rapid wing transitions with compact mid-blocks to control tempo across 90 minutes.",
        url: "https://www.fifa.com/en/news",
        linkLabel: "FIFA Newsroom →",
      },
      {
        category: "saudi",
        league: "Saudi Pro League",
        time: "Riyadh Spotlight",
        title: "Riyadh Derby Atmosphere Continues to Draw Global Attention",
        summary: "Packed stadiums, attacking football, and youth academy call-ups keep the Saudi Pro League buzzing week after week.",
        url: "https://www.spl.com.sa/en",
        linkLabel: "Saudi Pro League →",
      },
      {
        category: "ucl",
        league: "Champions League",
        time: "European Nights",
        title: "Knockout Race Heats Up Under the New League Phase Format",
        summary: "Goal difference and late away winners have made every European matchday feel like a decisive mini-final.",
        url: "https://www.uefa.com/uefachampionsleague/news/",
        linkLabel: "UEFA Match Centre →",
      },
      {
        category: "saudi",
        league: "Saudi Pro League",
        time: "Stats Watch",
        title: "Set-Piece Precision Becomes a Decisive Edge in Tight Fixtures",
        summary: "Smart corner routines and fast second-ball recoveries are turning close matches in the final twenty minutes.",
        url: "https://www.spl.com.sa/en",
        linkLabel: "Explore Fixtures →",
      },
      {
        category: "international",
        league: "International",
        time: "Next Generation",
        title: "Teenage Playmakers Break Through on the Biggest Stages",
        summary: "Confident young midfielders and inverted full-backs are rewriting how clubs develop creative football talent.",
        url: "https://www.fifa.com/en/news",
        linkLabel: "Read More →",
      },
      {
        category: "ucl",
        league: "Champions League",
        time: "Tactical Lens",
        title: "Sweeper Keepers & Inverted Wingers Unlock Low Blocks",
        summary: "Modern buildup starts inside the six-yard box, pulling defenders out of shape to create clean passing lanes.",
        url: "https://www.uefa.com/uefachampionsleague/news/",
        linkLabel: "UEFA Tactics →",
      },
    ],
  };

  const STORAGE_KEYS = {
    calendar: "muhammad_calendar_events_v1",
    bestStreak: "muhammad_hockey_best_streak_v1",
    moodMode: "muhammad_weather_mood_mode_v1",
  };

  const MOOD_META = {
    original: { icon: "🎨", label: "Original" },
    sunny: { icon: "☀️", label: "Sunny" },
    rain: { icon: "🌧️", label: "Rain" },
    cloudy: { icon: "☁️", label: "Cloudy" },
    night: { icon: "🌙", label: "Night" },
  };

  /* ==================== HELPERS ==================== */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function toDateKey(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function formatDisplayDate(key) {
    const [y, m, d] = key.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function safeStorageGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota or private-mode errors gracefully
    }
  }

  /* ==================== NAVIGATION, SCROLL-SPY & SCROLL REVEAL ==================== */
  const navButtons = $$("[data-nav]");
  const headerLinks = $$(".main-nav .nav-link");
  const sections = $$(".tab-section");
  const navSections = sections.filter((s) =>
    headerLinks.some((link) => link.dataset.nav === s.dataset.section)
  );
  const mainNav = $("#main-nav");
  const mobileMenuBtn = $("#mobile-menu-btn");
  let activeSection = "overview";
  let isProgrammaticScroll = false;
  let scrollSpyLockTimer = null;

  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 }
  );

  function triggerReveals(container = document) {
    $$(".reveal", container).forEach((el, idx) => {
      el.style.transitionDelay = `${Math.min((idx % 6) * 45, 220)}ms`;
      revealObserver.observe(el);
    });
  }

  function setActiveNavOnly(targetId, updateHash = false) {
    if (!headerLinks.some((link) => link.dataset.nav === targetId)) return;
    if (activeSection === targetId && !updateHash) return;
    activeSection = targetId;

    headerLinks.forEach((link) => {
      const isActive = link.dataset.nav === targetId;
      link.classList.toggle("is-active", isActive);
      link.setAttribute("aria-selected", String(isActive));
      link.setAttribute("tabindex", isActive ? "0" : "-1");
    });

    if (liquidGlass) {
      liquidGlass.setActive(targetId);
    }

    if (updateHash && history.replaceState) {
      history.replaceState(null, "", `#${targetId}`);
    }
  }

  function switchSection(targetId, options = { scroll: true }) {
    const targetSec = sections.find((s) => s.dataset.section === targetId) || sections[0];
    if (!targetSec) return;
    const resolvedId = targetSec.dataset.section;

    if (headerLinks.some((l) => l.dataset.nav === resolvedId)) {
      setActiveNavOnly(resolvedId, true);
    }

    if (mainNav.classList.contains("is-open")) {
      mainNav.classList.remove("is-open");
      mobileMenuBtn.setAttribute("aria-expanded", "false");
    }

    if (options.scroll !== false) {
      isProgrammaticScroll = true;
      clearTimeout(scrollSpyLockTimer);
      scrollSpyLockTimer = setTimeout(() => {
        isProgrammaticScroll = false;
      }, 750);

      if (resolvedId === "overview") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        targetSec.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }

  navButtons.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      switchSection(btn.dataset.nav, { scroll: true });
    });
  });

  mobileMenuBtn.addEventListener("click", () => {
    const isOpen = mainNav.classList.toggle("is-open");
    mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
  });

  /* ==================== WEATHER MOOD CANVAS ENGINE ==================== */
  const moodCanvas = $("#mood-canvas");
  const moodCtx = moodCanvas.getContext("2d");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ==================== LIQUID GLASS TAB BAR ENGINE ==================== */
  const liquidGlass = (() => {
    const bar = $("#main-nav");
    const lens = $("#lg-lens");
    const cutout = $("#lg-cutout");
    const activeLayer = $("#lg-active-layer");
    if (!bar || !lens || !cutout || !activeLayer || headerLinks.length === 0) return null;

    // Build mirrored crisp active labels inside the clipped overlay
    activeLayer.innerHTML = "";
    const activeLabels = headerLinks.map((tab) => {
      const span = document.createElement("span");
      span.className = "lg-active-label";
      span.textContent = tab.textContent.trim();
      activeLayer.appendChild(span);
      return span;
    });

    const isDesktopBar = () => window.innerWidth > 1120 && bar.offsetWidth > 0;
    const rubberBand = (d, limit = 18) =>
      Math.sign(d) * limit * (1 - Math.exp(-Math.abs(d) / (limit * 2.2)));

    function roundedRectPath(x, y, w, h, r) {
      const rr = Math.max(0, Math.min(r, w / 2, h / 2));
      return (
        `M${(x + rr).toFixed(2)},${y.toFixed(2)} ` +
        `H${(x + w - rr).toFixed(2)} ` +
        `A${rr.toFixed(2)},${rr.toFixed(2)} 0 0 1 ${(x + w).toFixed(2)},${(y + rr).toFixed(2)} ` +
        `V${(y + h - rr).toFixed(2)} ` +
        `A${rr.toFixed(2)},${rr.toFixed(2)} 0 0 1 ${(x + w - rr).toFixed(2)},${(y + h).toFixed(2)} ` +
        `H${(x + rr).toFixed(2)} ` +
        `A${rr.toFixed(2)},${rr.toFixed(2)} 0 0 1 ${x.toFixed(2)},${(y + h - rr).toFixed(2)} ` +
        `V${(y + rr).toFixed(2)} ` +
        `A${rr.toFixed(2)},${rr.toFixed(2)} 0 0 1 ${(x + rr).toFixed(2)},${y.toFixed(2)} Z`
      );
    }

    let metrics = [];
    let barW = 0;
    let barH = 0;
    let minX = 5;
    let maxX = 5;
    const PAD_Y = 5;

    // Spring state
    let curX = 5;
    let curW = 80;
    let velX = 0;
    let velW = 0;
    let curLift = 0;
    let velLift = 0;

    let targetX = 5;
    let targetW = 80;
    let targetLift = 0;

    let activeIndex = Math.max(
      0,
      headerLinks.findIndex((b) => b.classList.contains("is-active"))
    );
    let initialized = false;
    let rafId = null;
    let lastTs = 0;
    let liftPulseTimer = null;

    // Drag state
    let pointerDown = false;
    let isDragging = false;
    let activePointerId = null;
    let dragStartX = 0;
    let suppressNextClick = false;
    let dragOffset = 0;

    function measure() {
      if (!isDesktopBar()) {
        bar.classList.remove("is-ready");
        return false;
      }
      const barRect = bar.getBoundingClientRect();
      barW = barRect.width;
      barH = barRect.height;

      metrics = headerLinks.map((tab, i) => {
        const r = tab.getBoundingClientRect();
        const left = r.left - barRect.left;
        const width = r.width;
        const label = activeLabels[i];
        if (label) {
          label.style.width = `${width}px`;
        }
        return {
          left,
          width,
          center: left + width / 2,
          nav: tab.dataset.nav,
        };
      });

      if (metrics.length === 0) return false;
      minX = metrics[0].left;
      const last = metrics[metrics.length - 1];
      maxX = last.left + last.width;

      const m = metrics[activeIndex] || metrics[0];
      targetX = m.left;
      targetW = m.width;

      if (!initialized) {
        curX = targetX;
        curW = targetW;
        velX = 0;
        velW = 0;
        initialized = true;
      }

      bar.classList.add("is-ready");
      applyVisuals();
      return true;
    }

    function applyVisuals() {
      if (!isDesktopBar() || metrics.length === 0) return;
      const lensH = Math.max(24, barH - PAD_Y * 2);

      // Velocity-driven stretch & squash (disabled when user prefers reduced motion)
      const speedStretch = prefersReducedMotion
        ? 0
        : Math.min(0.14, Math.abs(velX) * 0.00018);
      const liftScale = prefersReducedMotion ? 0 : curLift * 0.075;
      const sx = 1 + speedStretch + liftScale;
      const sy = 1 - speedStretch * 0.55 + liftScale * 1.15;

      lens.style.width = `${curW.toFixed(2)}px`;
      lens.style.transform = `translate3d(${curX.toFixed(2)}px, ${(-curLift * 1.5).toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;

      // Dynamic lift glow
      const glowAlpha = (0.34 + curLift * 0.24).toFixed(3);
      lens.style.boxShadow =
        `inset 0 1.5px 1px rgba(255, 255, 255, ${(0.58 + curLift * 0.22).toFixed(2)}), ` +
        `inset 0 -1.5px 1px rgba(34, 211, 238, ${(0.36 + curLift * 0.2).toFixed(2)}), ` +
        `inset 0 0 14px rgba(155, 109, 255, ${(0.24 + curLift * 0.14).toFixed(2)}), ` +
        `0 ${(6 + curLift * 6).toFixed(1)}px ${(20 + curLift * 12).toFixed(1)}px rgba(8, 4, 28, ${(0.52 + curLift * 0.15).toFixed(2)}), ` +
        `0 0 ${(20 + curLift * 16).toFixed(1)}px rgba(155, 109, 255, ${glowAlpha})`;

      // Compute exact scaled lens box for crisp path clipping & evenodd cutout
      const scaledW = curW * sx;
      const scaledH = lensH * sy;
      const cx = curX + curW / 2;
      const cy = PAD_Y + lensH / 2 - curLift * 1.5;
      const rx = cx - scaledW / 2;
      const ry = cy - scaledH / 2;
      const pillPath = roundedRectPath(rx, ry, scaledW, scaledH, scaledH / 2);

      // Evenodd cutout removes the dimmed resting layer directly beneath the lens
      const outerPath = roundedRectPath(0, 0, barW, barH, barH / 2);
      cutout.style.clipPath = `path(evenodd, "${outerPath} ${pillPath}")`;
      cutout.style.webkitClipPath = `path(evenodd, "${outerPath} ${pillPath}")`;

      // Clip mirrored active labels to the exact moving lens pill
      activeLayer.style.clipPath = `path("${pillPath}")`;
      activeLayer.style.webkitClipPath = `path("${pillPath}")`;
    }

    function stepPhysics(ts) {
      const dt = Math.min((ts - lastTs) / 1000, 0.032) || 0.016;
      lastTs = ts;

      if (prefersReducedMotion) {
        curX = targetX;
        curW = targetW;
        curLift = 0;
        velX = 0;
        velW = 0;
        velLift = 0;
        applyVisuals();
        rafId = null;
        return;
      }

      const stiffX = isDragging ? 460 : 320;
      const dampX = isDragging ? 34 : 26;
      const stiffW = 300;
      const dampW = 26;
      const stiffL = 340;
      const dampL = 24;

      const ax = (targetX - curX) * stiffX - velX * dampX;
      velX += ax * dt;
      curX += velX * dt;

      const aw = (targetW - curW) * stiffW - velW * dampW;
      velW += aw * dt;
      curW += velW * dt;

      const al = (targetLift - curLift) * stiffL - velLift * dampL;
      velLift += al * dt;
      curLift += velLift * dt;

      applyVisuals();

      const settled =
        Math.abs(targetX - curX) < 0.08 &&
        Math.abs(velX) < 0.4 &&
        Math.abs(targetW - curW) < 0.08 &&
        Math.abs(velW) < 0.4 &&
        Math.abs(targetLift - curLift) < 0.005 &&
        Math.abs(velLift) < 0.02;

      if (!settled || isDragging) {
        rafId = requestAnimationFrame(stepPhysics);
      } else {
        curX = targetX;
        curW = targetW;
        curLift = targetLift;
        velX = 0;
        velW = 0;
        velLift = 0;
        applyVisuals();
        rafId = null;
      }
    }

    function kick() {
      if (!rafId && isDesktopBar()) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(stepPhysics);
      }
    }

    function setActive(navId, options = {}) {
      const idx = headerLinks.findIndex((b) => b.dataset.nav === navId);
      if (idx === -1) return;
      const changed = idx !== activeIndex;
      activeIndex = idx;

      if (!isDesktopBar()) return;
      if (metrics.length === 0) measure();
      const m = metrics[idx];
      if (!m) return;

      targetX = m.left;
      targetW = m.width;

      if (changed && !options.fromDrag && !prefersReducedMotion) {
        targetLift = 0.85;
        clearTimeout(liftPulseTimer);
        liftPulseTimer = setTimeout(() => {
          if (!pointerDown) {
            targetLift = 0;
            kick();
          }
        }, 170);
      }
      kick();
    }

    function nearestIndex(centerX) {
      let bestIdx = 0;
      let bestDist = Infinity;
      metrics.forEach((m, i) => {
        const d = Math.abs(centerX - m.center);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      });
      return bestIdx;
    }

    bar.addEventListener("pointerdown", (e) => {
      if (!isDesktopBar()) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (metrics.length === 0) measure();

      const barRect = bar.getBoundingClientRect();
      const localX = e.clientX - barRect.left;

      pointerDown = true;
      isDragging = false;
      activePointerId = e.pointerId;
      dragStartX = localX;
      dragOffset = localX - (curX + curW / 2);
      if (Math.abs(dragOffset) > curW * 0.6) dragOffset = 0;

      // Lift immediately on hold/tap for tactile liquid glass feel
      if (!prefersReducedMotion) {
        targetLift = 1;
        kick();
      }
    });

    bar.addEventListener("pointermove", (e) => {
      if (!pointerDown || e.pointerId !== activePointerId || !isDesktopBar()) return;
      const barRect = bar.getBoundingClientRect();
      const localX = e.clientX - barRect.left;

      if (!isDragging && Math.abs(localX - dragStartX) > 6) {
        isDragging = true;
        bar.classList.add("is-dragging");
        try {
          bar.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if capture unsupported
        }
      }

      if (isDragging) {
        const desiredCenter = localX - dragOffset;
        const nearIdx = nearestIndex(desiredCenter);
        const w = metrics[nearIdx].width;
        const rawLeft = desiredCenter - w / 2;
        const maxLeft = maxX - w;
        if (rawLeft < minX) {
          targetX = minX + rubberBand(rawLeft - minX);
        } else if (rawLeft > maxLeft) {
          targetX = maxLeft + rubberBand(rawLeft - maxLeft);
        } else {
          targetX = rawLeft;
        }
        targetW = w;
        kick();
      }
    });

    function endPointer(e) {
      if (!pointerDown || (e.pointerId !== undefined && e.pointerId !== activePointerId)) return;
      const wasDragging = isDragging;
      pointerDown = false;
      isDragging = false;
      activePointerId = null;
      bar.classList.remove("is-dragging");
      targetLift = 0;

      if (wasDragging) {
        suppressNextClick = true;
        const snapIdx = nearestIndex(targetX + targetW / 2);
        const snapTab = headerLinks[snapIdx];
        if (snapTab) {
          switchSection(snapTab.dataset.nav);
          snapTab.focus({ preventScroll: true });
        }
        setTimeout(() => {
          suppressNextClick = false;
        }, 80);
      } else {
        kick();
      }
    }

    bar.addEventListener("pointerup", endPointer);
    bar.addEventListener("pointercancel", endPointer);

    // Prevent ghost click right after dragging
    bar.addEventListener(
      "click",
      (e) => {
        if (suppressNextClick) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    );

    // Full keyboard navigation (Left / Right / Home / End)
    bar.addEventListener("keydown", (e) => {
      if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
      const currentIdx = headerLinks.indexOf(document.activeElement);
      const baseIdx = currentIdx >= 0 ? currentIdx : activeIndex;
      let nextIdx = baseIdx;

      if (e.key === "ArrowRight") nextIdx = (baseIdx + 1) % headerLinks.length;
      else if (e.key === "ArrowLeft") nextIdx = (baseIdx - 1 + headerLinks.length) % headerLinks.length;
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = headerLinks.length - 1;

      e.preventDefault();
      const targetTab = headerLinks[nextIdx];
      targetTab.focus();
      switchSection(targetTab.dataset.nav);
    });

    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(() => {
        if (measure()) kick();
      });
      ro.observe(bar);
    }
    window.addEventListener("resize", () => {
      if (measure()) kick();
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (measure()) kick();
      });
    }

    requestAnimationFrame(() => {
      measure();
    });

    return { setActive, measure };
  })();

  let currentMood = "original";
  let detectedMood = getFallbackMoodByTime();
  let moodMode = safeStorageGet(STORAGE_KEYS.moodMode, "auto");
  let particles = [];
  let shootingStar = null;
  let canvasW = 0;
  let canvasH = 0;

  function getFallbackMoodByTime() {
    const hour = new Date().getHours();
    return hour >= 6 && hour < 18 ? "sunny" : "night";
  }

  function resizeMoodCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasW = window.innerWidth;
    canvasH = window.innerHeight;
    moodCanvas.width = Math.floor(canvasW * dpr);
    moodCanvas.height = Math.floor(canvasH * dpr);
    moodCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedMoodParticles();
  }

  function seedMoodParticles() {
    particles = [];
    shootingStar = null;
    if (currentMood === "original") { const palette = ["239, 62, 54", "23, 190, 187", "237, 184, 139", "250, 216, 214"]; const count = Math.min(58, Math.max(28, Math.floor((canvasW * canvasH) / 18000))); for (let i = 0; i < count; i++) { particles.push({ x: Math.random() * canvasW, y: Math.random() * canvasH, r: 1.3 + Math.random() * 2.6, vy: -0.14 - Math.random() * 0.28, vx: (Math.random() - 0.5) * 0.26, phase: Math.random() * Math.PI * 2, rgb: palette[i % palette.length] }); } return; }
    if (currentMood === "night") {
      const count = Math.min(110, Math.floor((canvasW * canvasH) / 11000));
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * canvasW,
          y: Math.random() * canvasH,
          r: 0.7 + Math.random() * 1.9,
          phase: Math.random() * Math.PI * 2,
          speed: 0.8 + Math.random() * 1.8,
        });
      }
    } else if (currentMood === "rain") {
      const count = Math.min(130, Math.floor(canvasW / 10));
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * canvasW,
          y: Math.random() * canvasH,
          len: 12 + Math.random() * 18,
          vy: 7 + Math.random() * 8,
          vx: -1.6 - Math.random() * 1.2,
          alpha: 0.16 + Math.random() * 0.32,
        });
      }
    } else if (currentMood === "sunny") {
      const count = 42;
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * canvasW,
          y: Math.random() * canvasH,
          r: 1.5 + Math.random() * 4,
          vy: -0.15 - Math.random() * 0.35,
          vx: (Math.random() - 0.5) * 0.25,
          alpha: 0.18 + Math.random() * 0.35,
        });
      }
    } else if (currentMood === "cloudy") {
      const count = 9;
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * (canvasW + 320) - 160,
          y: 40 + Math.random() * (canvasH * 0.65),
          r: 90 + Math.random() * 120,
          vx: 0.15 + Math.random() * 0.28,
          alpha: 0.045 + Math.random() * 0.055,
        });
      }
    }
  }

  let lastFrameTime = 0;
  function renderMoodCanvas(ts) {
    requestAnimationFrame(renderMoodCanvas);
    if (prefersReducedMotion && ts > 0) return;

    const dt = Math.min((ts - lastFrameTime) / 16.67, 2) || 1;
    lastFrameTime = ts;

    moodCtx.clearRect(0, 0, canvasW, canvasH);
    if (currentMood === "original") { for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.phase += 0.022 * dt; if (p.y < -12) { p.y = canvasH + 12; p.x = Math.random() * canvasW; } if (p.x < -12) p.x = canvasW + 12; if (p.x > canvasW + 12) p.x = -12; const a = 0.22 + (Math.sin(p.phase) * 0.5 + 0.5) * 0.42; moodCtx.fillStyle = `rgba(${p.rgb}, ${a.toFixed(3)})`; moodCtx.beginPath(); moodCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2); moodCtx.fill(); } return; }

    if (currentMood === "night") {
      for (const s of particles) {
        s.phase += 0.025 * s.speed * dt;
        const alpha = 0.25 + (Math.sin(s.phase) * 0.5 + 0.5) * 0.72;
        moodCtx.fillStyle = `rgba(235, 228, 255, ${alpha.toFixed(3)})`;
        moodCtx.beginPath();
        moodCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        moodCtx.fill();
      }

      if (!shootingStar && Math.random() < 0.0035 * dt) {
        shootingStar = {
          x: Math.random() * canvasW * 0.75,
          y: Math.random() * canvasH * 0.35,
          vx: 7.5 + Math.random() * 3,
          vy: 2.8 + Math.random() * 1.4,
          life: 1,
        };
      }
      if (shootingStar) {
        const g = moodCtx.createLinearGradient(
          shootingStar.x,
          shootingStar.y,
          shootingStar.x - shootingStar.vx * 11,
          shootingStar.y - shootingStar.vy * 11
        );
        g.addColorStop(0, `rgba(244, 240, 255, ${shootingStar.life})`);
        g.addColorStop(1, "rgba(167, 139, 250, 0)");
        moodCtx.strokeStyle = g;
        moodCtx.lineWidth = 2;
        moodCtx.beginPath();
        moodCtx.moveTo(shootingStar.x, shootingStar.y);
        moodCtx.lineTo(
          shootingStar.x - shootingStar.vx * 11,
          shootingStar.y - shootingStar.vy * 11
        );
        moodCtx.stroke();
        shootingStar.x += shootingStar.vx * dt;
        shootingStar.y += shootingStar.vy * dt;
        shootingStar.life -= 0.018 * dt;
        if (shootingStar.life <= 0) shootingStar = null;
      }
    } else if (currentMood === "rain") {
      moodCtx.strokeStyle = "rgba(165, 212, 255, 0.35)";
      moodCtx.lineWidth = 1.3;
      moodCtx.beginPath();
      for (const d of particles) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y > canvasH + 20) {
          d.y = -25;
          d.x = Math.random() * (canvasW + 120);
        }
        if (d.x < -30) d.x = canvasW + 20;
        moodCtx.moveTo(d.x, d.y);
        moodCtx.lineTo(d.x - d.vx * 2.1, d.y - d.len);
      }
      moodCtx.stroke();
    } else if (currentMood === "sunny") {
      // Subtle diagonal sunbeam wash
      const beam = moodCtx.createLinearGradient(0, 0, canvasW * 0.65, canvasH * 0.7);
      beam.addColorStop(0, "rgba(253, 224, 71, 0.14)");
      beam.addColorStop(0.5, "rgba(251, 191, 36, 0.04)");
      beam.addColorStop(1, "rgba(192, 132, 252, 0)");
      moodCtx.fillStyle = beam;
      moodCtx.fillRect(0, 0, canvasW, canvasH);

      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y < -15) {
          p.y = canvasH + 15;
          p.x = Math.random() * canvasW;
        }
        moodCtx.fillStyle = `rgba(254, 240, 138, ${p.alpha})`;
        moodCtx.beginPath();
        moodCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        moodCtx.fill();
      }
    } else if (currentMood === "cloudy") {
      for (const c of particles) {
        c.x += c.vx * dt;
        if (c.x - c.r > canvasW + 60) c.x = -c.r - 60;
        const grad = moodCtx.createRadialGradient(c.x, c.y, c.r * 0.15, c.x, c.y, c.r);
        grad.addColorStop(0, `rgba(226, 222, 255, ${c.alpha})`);
        grad.addColorStop(1, "rgba(226, 222, 255, 0)");
        moodCtx.fillStyle = grad;
        moodCtx.beginPath();
        moodCtx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        moodCtx.fill();
      }
    }
  }

  function applyMood(newMode) {
    moodMode = newMode === "original" ? "auto" : newMode;
    safeStorageSet(STORAGE_KEYS.moodMode, moodMode);
    currentMood = moodMode === "auto" ? "original" : moodMode;
    document.body.dataset.mood = currentMood;
    document.body.dataset.theme = currentMood;
    document.body.dataset.moodMode = moodMode;

    const meta = MOOD_META[currentMood] || MOOD_META.original;
    const modeLabel = moodMode === "auto" ? "" : " (Preview)";
    $("#overview-mood-label").textContent = `${meta.label}${modeLabel}`;
    $("#weather-active-mood").textContent = `${meta.label}${modeLabel}`;
    $("#corner-mood-icon").textContent = meta.icon;

    $$("[data-set-mood]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.setMood === moodMode);
    });

    seedMoodParticles();
  }

  $$("[data-set-mood]").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyMood(btn.dataset.setMood);
      $("#corner-menu").hidden = true;
      $("#corner-toggle").setAttribute("aria-expanded", "false");
    });
  });

  $("#corner-toggle").addEventListener("click", () => {
    const menu = $("#corner-menu");
    const isHidden = !menu.hidden;
    menu.hidden = isHidden;
    $("#corner-toggle").setAttribute("aria-expanded", String(!isHidden));
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest("#mood-corner-switcher")) {
      $("#corner-menu").hidden = true;
      $("#corner-toggle").setAttribute("aria-expanded", "false");
    }
  });

  /* ==================== OPEN-METEO LIVE WEATHER ==================== */
  function mapWmoCode(code, isDay) {
    if (code === 0) return { label: isDay ? "Clear Sky" : "Clear Night", mood: isDay ? "sunny" : "night", icon: isDay ? "☀️" : "🌙" };
    if ([1, 2].includes(code)) return { label: "Partly Cloudy", mood: isDay ? "cloudy" : "night", icon: isDay ? "⛅" : "☁️" };
    if (code === 3) return { label: "Overcast", mood: "cloudy", icon: "☁️" };
    if ([45, 48].includes(code)) return { label: "Hazy / Fog", mood: "cloudy", icon: "🌫️" };
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
      return { label: "Rainy", mood: "rain", icon: "🌧️" };
    }
    if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: "Snow / Cold", mood: "cloudy", icon: "❄️" };
    if ([95, 96, 99].includes(code)) return { label: "Thunderstorm", mood: "rain", icon: "⛈️" };
    return { label: "Mild Weather", mood: isDay ? "sunny" : "night", icon: isDay ? "🌤️" : "🌙" };
  }

  async function fetchRiyadhWeather() {
    const statusNote = $("#weather-status-note");
    const refreshBtn = $("#weather-refresh");
    refreshBtn.disabled = true;
    statusNote.textContent = "Fetching live conditions from Open-Meteo…";

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${WEATHER_CONFIG.latitude}&longitude=${WEATHER_CONFIG.longitude}&current=temperature_2m,weather_code,wind_speed_10m,is_day&timezone=auto`;

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const cur = data.current;
      const isDay = Number(cur.is_day) === 1;
      const info = mapWmoCode(Number(cur.weather_code), isDay);
      const temp = Math.round(cur.temperature_2m);
      const wind = Math.round(cur.wind_speed_10m);
      const updated = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      $("#weather-icon").textContent = info.icon;
      $("#weather-temp").textContent = `${temp}°C`;
      $("#weather-condition").textContent = info.label;
      $("#weather-wind").textContent = `${wind} km/h`;
      $("#weather-daynight").textContent = isDay ? "Daytime" : "Nighttime";
      $("#weather-updated").textContent = updated;
      $("#header-weather-text").textContent = `${WEATHER_CONFIG.city} ${temp}°C`;
      $("#overview-temp").textContent = `${temp}°`;
      statusNote.textContent = "Live Riyadh weather from Open-Meteo (no API key needed). Switch moods anytime.";

      detectedMood = info.mood;
      if (moodMode === "auto") applyMood("auto");
    } catch {
      const isDay = new Date().getHours() >= 6 && new Date().getHours() < 18;
      detectedMood = isDay ? "sunny" : "night";
      const fallbackIcon = isDay ? "☀️" : "🌙";
      $("#weather-icon").textContent = fallbackIcon;
      $("#weather-temp").textContent = "--°C";
      $("#weather-condition").textContent = "Offline fallback active";
      $("#weather-wind").textContent = "-- km/h";
      $("#weather-daynight").textContent = isDay ? "Local Daytime" : "Local Nighttime";
      $("#weather-updated").textContent = "Offline";
      $("#header-weather-text").textContent = "Offline Mode";
      statusNote.textContent = "Could not reach Open-Meteo right now. Using local time fallback—use Mood Preview anytime.";
      if (moodMode === "auto") applyMood("auto");
    } finally {
      refreshBtn.disabled = false;
    }
  }

  $("#weather-refresh").addEventListener("click", fetchRiyadhWeather);

  /* ==================== INTERACTIVE CALENDAR (localStorage) ==================== */
  const DEFAULT_EVENTS = {
    "2026-12-26": {
      title: "Arduino Uno Dino Game Build",
      note: "Wire OLED screen, jump button, and test collision logic.",
    },
    "2027-01-10": {
      title: "Project Due: Sunday, Jan 10, 2027",
      note: "Final profile site ready on GitHub and deployed to Vercel Hobby.",
    },
  };

  let calendarEvents = loadCalendarEvents();
  const now = new Date();
  let viewYear = now.getFullYear();
  let viewMonth = now.getMonth();
  let editingDateKey = null;

  function loadCalendarEvents() {
    const saved = safeStorageGet(STORAGE_KEYS.calendar, null);
    if (saved && typeof saved === "object") return saved;
    safeStorageSet(STORAGE_KEYS.calendar, DEFAULT_EVENTS);
    return { ...DEFAULT_EVENTS };
  }

  function saveCalendarEvents() {
    safeStorageSet(STORAGE_KEYS.calendar, calendarEvents);
    $("#overview-event-count").textContent = String(Object.keys(calendarEvents).length);
  }

  function renderCalendar() {
    const grid = $("#cal-grid");
    grid.innerHTML = "";

    const monthDate = new Date(viewYear, viewMonth, 1);
    $("#cal-month-label").textContent = monthDate.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });

    const firstDayIndex = monthDate.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
    const todayKey = toDateKey(new Date());

    let monthEventCount = 0;
    const totalCells = Math.ceil((firstDayIndex + daysInMonth) / 7) * 7;

    for (let i = 0; i < totalCells; i++) {
      let cellDate;
      let isOutside = false;

      if (i < firstDayIndex) {
        cellDate = new Date(viewYear, viewMonth - 1, daysInPrevMonth - firstDayIndex + i + 1);
        isOutside = true;
      } else if (i >= firstDayIndex + daysInMonth) {
        cellDate = new Date(viewYear, viewMonth + 1, i - (firstDayIndex + daysInMonth) + 1);
        isOutside = true;
      } else {
        cellDate = new Date(viewYear, viewMonth, i - firstDayIndex + 1);
      }

      const key = toDateKey(cellDate);
      const ev = calendarEvents[key];
      if (ev && !isOutside) monthEventCount++;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-day";
      if (isOutside) btn.classList.add("is-outside");
      if (key === todayKey) btn.classList.add("is-today");
      if (ev) btn.classList.add("has-event");
      btn.setAttribute("aria-label", `${formatDisplayDate(key)}${ev ? `: ${ev.title}` : " (add note)"}`);

      const numSpan = document.createElement("span");
      numSpan.className = "cal-day-num";
      numSpan.textContent = String(cellDate.getDate());
      btn.appendChild(numSpan);

      if (ev) {
        const chip = document.createElement("span");
        chip.className = "cal-event-chip";
        chip.textContent = ev.title;
        btn.appendChild(chip);
      }

      btn.addEventListener("click", () => openEventModal(key));
      grid.appendChild(btn);
    }

    $("#cal-event-badge").textContent = `${monthEventCount} ${monthEventCount === 1 ? "event" : "events"} this month`;
    renderMilestoneList();
    $("#overview-event-count").textContent = String(Object.keys(calendarEvents).length);
  }

  function renderMilestoneList() {
    const list = $("#milestone-list");
    list.innerHTML = "";
    const keys = Object.keys(calendarEvents).sort();

    if (keys.length === 0) {
      const li = document.createElement("li");
      li.className = "muted-small";
      li.textContent = "No notes saved yet. Click any day on the calendar to add one!";
      list.appendChild(li);
      return;
    }

    keys.forEach((key) => {
      const ev = calendarEvents[key];
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "milestone-item";

      const dateEl = document.createElement("span");
      dateEl.className = "m-date";
      dateEl.textContent = formatDisplayDate(key);

      const titleEl = document.createElement("span");
      titleEl.className = "m-title";
      titleEl.textContent = ev.title;

      btn.appendChild(dateEl);
      btn.appendChild(titleEl);

      if (ev.note) {
        const noteEl = document.createElement("span");
        noteEl.className = "m-note";
        noteEl.textContent = ev.note;
        btn.appendChild(noteEl);
      }

      btn.addEventListener("click", () => {
        const [y, m] = key.split("-").map(Number);
        viewYear = y;
        viewMonth = m - 1;
        renderCalendar();
        openEventModal(key);
      });

      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  function openEventModal(key) {
    editingDateKey = key;
    const ev = calendarEvents[key];
    $("#event-modal-date-label").textContent = formatDisplayDate(key);
    $("#event-modal-title").textContent = ev ? "Edit Event Note" : "Add Event Note";
    $("#event-title-input").value = ev ? ev.title : "";
    $("#event-note-input").value = ev && ev.note ? ev.note : "";
    $("#event-delete-btn").hidden = !ev;
    $("#event-modal").hidden = false;
    setTimeout(() => $("#event-title-input").focus(), 40);
  }

  function closeEventModal() {
    $("#event-modal").hidden = true;
    editingDateKey = null;
  }

  $("#cal-prev").addEventListener("click", () => {
    viewMonth--;
    if (viewMonth < 0) {
      viewMonth = 11;
      viewYear--;
    }
    renderCalendar();
  });

  $("#cal-next").addEventListener("click", () => {
    viewMonth++;
    if (viewMonth > 11) {
      viewMonth = 0;
      viewYear++;
    }
    renderCalendar();
  });

  $("#cal-today").addEventListener("click", () => {
    const t = new Date();
    viewYear = t.getFullYear();
    viewMonth = t.getMonth();
    renderCalendar();
  });

  $("#cal-reset-demo").addEventListener("click", () => {
    calendarEvents = { ...DEFAULT_EVENTS };
    saveCalendarEvents();
    renderCalendar();
  });

  $("#event-form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!editingDateKey) return;
    const title = $("#event-title-input").value.trim();
    const note = $("#event-note-input").value.trim();
    if (!title) return;
    calendarEvents[editingDateKey] = { title, note };
    saveCalendarEvents();
    renderCalendar();
    closeEventModal();
  });

  $("#event-delete-btn").addEventListener("click", () => {
    if (!editingDateKey) return;
    delete calendarEvents[editingDateKey];
    saveCalendarEvents();
    renderCalendar();
    closeEventModal();
  });

  $("#event-modal-close").addEventListener("click", closeEventModal);
  $("#event-cancel-btn").addEventListener("click", closeEventModal);
  $("#event-modal").addEventListener("click", (e) => {
    if (e.target.id === "event-modal") closeEventModal();
  });

  /* ==================== AI GALLERY & LIGHTBOX ==================== */
  const galleryCards = $$(".gallery-card");
  let lightboxIndex = 0;

  // Gracefully detect if optional .mp4 files are present in assets/
  $$(".video-frame video").forEach((video) => {
    const frame = video.closest(".video-frame");
    const markReady = () => frame.classList.add("has-video");
    const markMissing = () => frame.classList.remove("has-video");

    video.addEventListener("loadedmetadata", markReady);
    video.addEventListener("loadeddata", markReady);
    video.addEventListener("canplay", markReady);
    video.addEventListener("error", markMissing);

    const srcEl = video.querySelector("source");
    if (srcEl) {
      srcEl.addEventListener("error", markMissing);
    }

    if (video.readyState >= 1) markReady();
  });

  $$("[data-gallery-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.galleryFilter;
      $$("[data-gallery-filter]").forEach((b) => b.classList.toggle("is-active", b === btn));
      galleryCards.forEach((card) => {
        const match = filter === "all" || card.dataset.mediaType === filter;
        card.classList.toggle("is-hidden", !match);
      });
    });
  });

  function openLightbox(index) {
    const visible = galleryCards.filter((c) => !c.classList.contains("is-hidden"));
    if (visible.length === 0) return;
    lightboxIndex = ((index % visible.length) + visible.length) % visible.length;
    const card = visible[lightboxIndex];
    const type = card.dataset.mediaType;
    const src = card.dataset.src;
    const poster = card.dataset.poster || "";
    const title = card.dataset.title || "";
    const caption = card.dataset.caption || "";

    const container = $("#lightbox-media");
    container.innerHTML = "";

    if (type === "video") {
      const showFallback = () => {
        container.innerHTML = "";
        const wrap = document.createElement("div");
        wrap.className = "lightbox-fallback";
        if (poster) {
          const img = document.createElement("img");
          img.src = poster;
          img.alt = title;
          wrap.appendChild(img);
        }
        const note = document.createElement("div");
        note.className = "lightbox-fallback-note";
        note.textContent = `Preview poster only — add ${src} (exact lowercase path) to play video`;
        wrap.appendChild(note);
        container.appendChild(wrap);
      };

      const vid = document.createElement("video");
      vid.src = src;
      vid.controls = true;
      vid.autoplay = true;
      vid.loop = true;
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = "metadata";
      if (poster) vid.poster = poster;
      vid.addEventListener("error", showFallback);
      container.appendChild(vid);

      // Attempt autoplay safely (browsers allow muted autoplay)
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // User can click native play control if autoplay is blocked
        });
      }
    } else {
      const img = document.createElement("img");
      img.src = src;
      img.alt = title;
      container.appendChild(img);
    }

    $("#lightbox-title").textContent = title;
    $("#lightbox-caption").textContent = caption;
    $("#lightbox-modal").hidden = false;
  }

  function closeLightbox() {
    $("#lightbox-modal").hidden = true;
    const activeVideo = $("#lightbox-media video");
    if (activeVideo) {
      activeVideo.pause();
      activeVideo.removeAttribute("src");
    }
    $("#lightbox-media").innerHTML = "";
  }

  galleryCards.forEach((card) => {
    card.addEventListener("click", (e) => {
      // Allow clicking native video controls on loaded MP4s without popping the lightbox
      if (e.target.closest("video") && card.querySelector(".video-frame.has-video")) {
        return;
      }
      const visible = galleryCards.filter((c) => !c.classList.contains("is-hidden"));
      openLightbox(visible.indexOf(card));
    });
  });

  $("#lightbox-close").addEventListener("click", closeLightbox);
  $("#lightbox-prev").addEventListener("click", () => openLightbox(lightboxIndex - 1));
  $("#lightbox-next").addEventListener("click", () => openLightbox(lightboxIndex + 1));
  $("#lightbox-modal").addEventListener("click", (e) => {
    if (e.target.id === "lightbox-modal") closeLightbox();
  });

  /* ==================== CLASS NOTES SEARCH & FILTER ==================== */
  const noteCards = $$(".note-card");
  const notesSearchInput = $("#notes-search");
  const notesClearBtn = $("#notes-clear-btn");
  const notesCountBadge = $("#notes-count-badge");
  const notesEmptyEl = $("#notes-empty");
  const notesEmptyQuery = $("#notes-empty-query");
  const notesResetBtn = $("#notes-reset-btn");
  const notesFilterBtns = $$("[data-notes-filter]");
  let activeNotesFilter = "all";

  function filterClassNotes() {
    if (!notesSearchInput) return;
    const rawQuery = notesSearchInput.value.trim();
    const query = rawQuery.toLowerCase();
    notesClearBtn.hidden = rawQuery.length === 0;

    let visibleCount = 0;
    const totalCount = noteCards.length;

    noteCards.forEach((card) => {
      const catMatch = activeNotesFilter === "all" || card.dataset.noteCat === activeNotesFilter;
      const textMatch = !query || card.textContent.toLowerCase().includes(query);
      const isMatch = catMatch && textMatch;
      card.classList.toggle("is-hidden", !isMatch);
      if (isMatch) {
        visibleCount++;
        // Ensure filtered items below the fold become visible smoothly right away
        if (query || activeNotesFilter !== "all") {
          card.style.transitionDelay = "0ms";
          card.classList.add("is-visible");
        }
      }
    });

    notesCountBadge.textContent = `Showing ${visibleCount} of ${totalCount} ${visibleCount === 1 ? "note" : "notes"}`;

    if (visibleCount === 0) {
      notesEmptyEl.hidden = false;
      notesEmptyQuery.textContent = rawQuery ? `"${rawQuery}"` : "this topic filter";
    } else {
      notesEmptyEl.hidden = true;
    }
  }

  if (notesSearchInput) {
    notesSearchInput.addEventListener("input", filterClassNotes);

    notesClearBtn.addEventListener("click", () => {
      notesSearchInput.value = "";
      filterClassNotes();
      notesSearchInput.focus();
    });

    notesFilterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeNotesFilter = btn.dataset.notesFilter;
        notesFilterBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        filterClassNotes();
      });
    });

    notesResetBtn.addEventListener("click", () => {
      notesSearchInput.value = "";
      activeNotesFilter = "all";
      notesFilterBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.notesFilter === "all"));
      filterClassNotes();
    });
  }

  /* ==================== SPORTS NEWS FEED ==================== */
  function renderSports(filter = "all") {
    const grid = $("#sports-grid");
    grid.innerHTML = "";
    const items = SPORTS_CONFIG.items.filter((i) => filter === "all" || i.category === filter);

    items.forEach((item) => {
      const card = document.createElement("article");
      card.className = "glass-card sports-card";

      const meta = document.createElement("div");
      meta.className = "sports-meta";
      const league = document.createElement("span");
      league.className = "sports-league";
      league.textContent = item.league;
      const time = document.createElement("span");
      time.textContent = item.time;
      meta.appendChild(league);
      meta.appendChild(time);

      const h3 = document.createElement("h3");
      h3.textContent = item.title;

      const p = document.createElement("p");
      p.textContent = item.summary;

      const a = document.createElement("a");
      a.className = "sports-link glass-btn";
      a.href = item.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = item.linkLabel;

      card.appendChild(meta);
      card.appendChild(h3);
      card.appendChild(p);
      card.appendChild(a);
      grid.appendChild(card);
    });
  }

  $$("[data-sports-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$("[data-sports-filter]").forEach((b) => b.classList.toggle("is-active", b === btn));
      renderSports(btn.dataset.sportsFilter);
    });
  });

  /* ==================== CONTACT FORM ==================== */
  const contactForm = $("#contact-form");
  const feedbackEl = $("#contact-feedback");
  const mailtoDirect = $("#mailto-direct");
  const submitBtn = $("#contact-submit");
  const copyEmailBtn = $("#copy-email-btn");

  function setFieldError(id, msg) {
    $(`#${id}`).textContent = msg;
  }

  function buildEmailBody({ name, email, message }) {
    const lines = [];
    if (message) lines.push(message);
    if (name || email) {
      lines.push("", `— ${name || "Visitor"}${email ? ` (${email})` : ""}`);
    }
    return lines.join("\n");
  }

  function buildMailtoUrl(values) {
    const safeSubject = values.subject || "Hello from your profile website";
    const body = buildEmailBody(values);
    return `mailto:${CONTACT_FALLBACK_EMAIL}?subject=${encodeURIComponent(safeSubject)}&body=${encodeURIComponent(body)}`;
  }

  function buildGmailUrl(values) {
    const safeSubject = values.subject || "Hello from your profile website";
    const body = buildEmailBody(values);
    return (
      `https://mail.google.com/mail/?view=cm&fs=1` +
      `&to=${encodeURIComponent(CONTACT_FALLBACK_EMAIL)}` +
      `&su=${encodeURIComponent(safeSubject)}` +
      `&body=${encodeURIComponent(body)}`
    );
  }

  function getContactValues() {
    return {
      name: $("#contact-name").value.trim(),
      email: $("#contact-email").value.trim(),
      subject: $("#contact-subject").value.trim(),
      message: $("#contact-message").value.trim(),
    };
  }

  function formatCopyText({ name, email, subject, message }) {
    return [
      `To: ${CONTACT_FALLBACK_EMAIL}`,
      `From: ${name || "Visitor"}${email ? ` <${email}>` : ""}`,
      `Subject: ${subject || "Hello from your profile website"}`,
      "",
      message || "(No message entered yet)",
    ].join("\n");
  }

  function updateMailtoHref() {
    mailtoDirect.href = buildGmailUrl(getContactValues());
  }

  async function copyTextToClipboard(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fall back to execCommand below
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  function triggerMailto(href) {
    const a = document.createElement("a");
    a.href = href;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function renderFeedbackCard({ type = "success", title, bodyHtml, copyPayload = "", gmailUrl = "", mailtoUrl = "" }) {
    feedbackEl.hidden = false;
    feedbackEl.className = `form-feedback${type === "error" ? " is-error" : type === "info" ? " is-info" : ""}`;
    feedbackEl.innerHTML = "";

    const heading = document.createElement("strong");
    heading.className = "feedback-title";
    heading.textContent = title;
    feedbackEl.appendChild(heading);

    const p = document.createElement("p");
    p.innerHTML = bodyHtml;
    feedbackEl.appendChild(p);

    if (copyPayload) {
      const pre = document.createElement("pre");
      pre.className = "feedback-preview";
      pre.textContent = copyPayload;
      feedbackEl.appendChild(pre);
    }

    if (copyPayload || gmailUrl || mailtoUrl) {
      const actions = document.createElement("div");
      actions.className = "feedback-actions";

      if (gmailUrl) {
        const gmailLink = document.createElement("a");
        gmailLink.className = "btn btn-primary btn-sm glass-btn";
        gmailLink.href = gmailUrl;
        gmailLink.target = "_blank";
        gmailLink.rel = "noopener noreferrer";
        gmailLink.textContent = "Open in Gmail ↗";
        actions.appendChild(gmailLink);
      }

      if (copyPayload) {
        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = gmailUrl ? "btn btn-ghost btn-sm glass-btn" : "btn btn-primary btn-sm glass-btn";
        copyBtn.textContent = "Copy Message";
        copyBtn.addEventListener("click", async () => {
          const ok = await copyTextToClipboard(copyPayload);
          copyBtn.textContent = ok ? "Copied ✓" : "Select & Copy Above";
          setTimeout(() => {
            copyBtn.textContent = "Copy Message";
          }, 2600);
        });
        actions.appendChild(copyBtn);
      }

      if (mailtoUrl) {
        const mailLink = document.createElement("a");
        mailLink.className = "btn btn-ghost btn-sm glass-btn";
        mailLink.href = mailtoUrl;
        mailLink.textContent = "Default Mail App";
        actions.appendChild(mailLink);
      }

      feedbackEl.appendChild(actions);
    }
  }

  ["#contact-name", "#contact-email", "#contact-subject", "#contact-message"].forEach((sel) => {
    $(sel).addEventListener("input", updateMailtoHref);
  });

  mailtoDirect.addEventListener("click", () => {
    updateMailtoHref();
    const values = getContactValues();
    const gmailUrl = buildGmailUrl(values);
    const mailtoUrl = buildMailtoUrl(values);
    const copyPayload = formatCopyText(values);

    setTimeout(() => {
      renderFeedbackCard({
        type: "info",
        title: "Opening Gmail compose…",
        bodyHtml:
          `Prepared your message to <code>${escapeHtml(CONTACT_FALLBACK_EMAIL)}</code> in Gmail. ` +
          `If a popup blocker stopped the new tab, click <strong>Open in Gmail ↗</strong> or <strong>Copy Message</strong> below.`,
        copyPayload,
        gmailUrl,
        mailtoUrl,
      });
    }, 80);
  });

  copyEmailBtn.addEventListener("click", async () => {
    const ok = await copyTextToClipboard(CONTACT_FALLBACK_EMAIL);
    copyEmailBtn.textContent = ok ? "Email Copied ✓" : CONTACT_FALLBACK_EMAIL;
    setTimeout(() => {
      copyEmailBtn.textContent = "Copy Email";
    }, 2400);
  });

  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const values = getContactValues();
    const { name, email, subject, message } = values;

    let valid = true;
    setFieldError("err-name", "");
    setFieldError("err-email", "");
    setFieldError("err-subject", "");
    setFieldError("err-message", "");

    if (name.length < 2) {
      setFieldError("err-name", "Please enter at least 2 characters.");
      valid = false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError("err-email", "Please enter a valid email address.");
      valid = false;
    }
    if (subject.length < 3) {
      setFieldError("err-subject", "Please enter a short subject (3+ characters).");
      valid = false;
    }
    if (message.length < 10) {
      setFieldError("err-message", "Please write at least 10 characters.");
      valid = false;
    }

    if (!valid) {
      renderFeedbackCard({
        type: "error",
        title: "Please fix the highlighted fields",
        bodyHtml: "All four fields need valid input before sending your message.",
      });
      return;
    }

    const gmailUrl = buildGmailUrl(values);
    const mailtoUrl = buildMailtoUrl(values);
    const copyPayload = formatCopyText(values);
    mailtoDirect.href = gmailUrl;

    if (FORMSPREE_ENDPOINT) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending…";
      try {
        const res = await fetch(FORMSPREE_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ name, email, subject, message }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        renderFeedbackCard({
          type: "success",
          title: `Message sent, ${name}!`,
          bodyHtml: "Thanks for reaching out. Your note was delivered cleanly via Formspree.",
        });
        contactForm.reset();
        updateMailtoHref();
        return;
      } catch {
        renderFeedbackCard({
          type: "error",
          title: "Formspree submission failed",
          bodyHtml: "Couldn’t reach the Formspree endpoint right now. Click <strong>Open in Gmail ↗</strong> or <strong>Copy Message</strong> below so your message isn’t lost.",
          copyPayload,
          gmailUrl,
          mailtoUrl,
        });
        return;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Send via Gmail";
      }
    }

    // Zero-backend fallback: open Gmail compose in a new tab + show confirmation card
    window.open(gmailUrl, "_blank", "noopener,noreferrer");
    renderFeedbackCard({
      type: "success",
      title: `Opening Gmail for you, ${name}!`,
      bodyHtml:
        `A pre-filled Gmail compose window to <code>${escapeHtml(CONTACT_FALLBACK_EMAIL)}</code> was launched. ` +
        `If your browser blocked the new tab, click <strong>Open in Gmail ↗</strong> or <strong>Copy Message</strong> below.`,
      copyPayload,
      gmailUrl,
      mailtoUrl,
    });
  });

  function escapeHtml(str) {
    return str.replace(/[&<>"']/g, (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch])
    );
  }

  /* ==================== NEON CYBER RUNNER (THREE.JS + 2D FALLBACK) ==================== */
  const THREE_UMD_MIRRORS = [
    "https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/three.js/0.149.0/three.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
    "https://unpkg.com/three@0.149.0/build/three.min.js",
  ];
  const THREE_ESM_MIRROR = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js";

  let threeLoadPromise = null;

  function loadClassicScript(url, timeoutMs = 5500) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        s.remove();
        reject(new Error(`Timeout loading ${url}`));
      }, timeoutMs);

      s.src = url;
      s.async = true;
      s.crossOrigin = "anonymous";
      s.onload = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (window.THREE) resolve(window.THREE);
        else reject(new Error(`window.THREE missing after ${url}`));
      };
      s.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        s.remove();
        reject(new Error(`Failed loading ${url}`));
      };
      document.head.appendChild(s);
    });
  }

  function ensureThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (threeLoadPromise) return threeLoadPromise;

    threeLoadPromise = (async () => {
      for (const url of THREE_UMD_MIRRORS) {
        try {
          const lib = await loadClassicScript(url);
          if (lib) return lib;
        } catch {
          // Try next CDN mirror
        }
      }
      // Final attempt: modern ES module dynamic import
      try {
        const mod = await import(THREE_ESM_MIRROR);
        if (mod && mod.WebGLRenderer) {
          window.THREE = mod;
          return mod;
        }
      } catch {
        // All CDN mirrors unavailable — caller will activate 2D fallback canvas
      }
      return null;
    })();

    return threeLoadPromise;
  }

  /* ==================== CYBER-STRIKER 3D (NEON AIR HOCKEY — PBR & 10-SUBSTEP PHYSICS) ==================== */
  const gameController = (() => {
    // Table dimensions (world units: X = width, Z = length)
    const HALF_W = 5.0;
    const HALF_L = 8.0;
    const CORNER_R = 1.18;
    const HALF_GOAL = 1.86;
    const PUCK_R = 0.36;
    const STRIKER_R = 0.64;
    const SUBSTEPS = 10; // 10 fixed sub-steps per frame — zero tunneling up to 190+ MPH
    const MAX_PUCK_SPEED = 47.5; // ~190 MPH at MPH_SCALE = 4.0
    const MAX_STRIKER_SPEED = 36.0;
    const MPH_SCALE = 4.0;
    const WIN_SCORE = 5;

    const DIFFICULTY_CFG = {
      normal: {
        maxSpeed: 8.8,
        maxAccel: 46,
        predictBounces: 0,
        aimSpread: 0.55,
        attackBias: 0.42,
        lungeSpeed: 10.2,
      },
      pro: {
        maxSpeed: 14.4,
        maxAccel: 88,
        predictBounces: 1,
        aimSpread: 0.22,
        attackBias: 0.76,
        lungeSpeed: 16.5,
      },
      insane: {
        maxSpeed: 20.4,
        maxAccel: 148,
        predictBounces: 2,
        aimSpread: 0.05,
        attackBias: 0.96,
        lungeSpeed: 23.0,
      },
    };

    let difficulty = "normal";
    let sfxMuted = false;
    let playerScore = 0;
    let aiScore = 0;
    let streak = 0;
    let bestStreak = Number(safeStorageGet(STORAGE_KEYS.bestStreak, 0)) || 0;
    let state = "ready"; // ready | running | goalcelebrate | puckdrop | gameover
    let mode = "none"; // none | loading | 3d | 2d
    let rafId = null;
    let lastTs = 0;
    let clockTime = 0;
    let isGameInView = false;

    // Arcade feel timers & states
    let hitStopFrames = 0;
    let stateTimer = 0;
    let nextServeToPlayer = true;
    let cornerStallTimer = 0;
    let shakeTime = 0;
    let shakeDuration = 0.2;
    let shakeIntensity = 0;
    let shakeSeed = 0;
    let goalZoomTargetZ = 0;
    let goalZoomAmount = 0;
    let railStrobeTimer = 0;
    let railStrobeColor = 0x22d3ee;
    let goalFlashTimeout = null;

    // Physics bodies
    const puck = { x: 0, y: 0.09, z: 0, vy: 0, vx: 0, vz: 0, spin: 0, angle: 0 };
    const player = {
      x: 0,
      z: 5.8,
      prevX: 0,
      prevZ: 5.8,
      vx: 0,
      vz: 0,
      ax: 0,
      az: 0,
      targetX: 0,
      targetZ: 5.8,
      pulse: 0,
    };
    const ai = {
      x: 0,
      z: -6.1,
      prevX: 0,
      prevZ: -6.1,
      vx: 0,
      vz: 0,
      pulse: 0,
      aimSeed: 0,
    };

    // Trail & FX pools
    const TRAIL_LEN = 24;
    const puckTrail = [];
    const sparks = [];
    const shockwaves = [];
    const railWaves = [];

    // DOM refs
    const viewport = $("#hockey-viewport");
    const canvas3d = $("#hockey-canvas");
    const canvas2d = $("#hockey-canvas-2d");
    const ctx2d = canvas2d.getContext("2d");
    const engineBadge = $("#hockey-engine-badge");
    const overlayEl = $("#hockey-overlay");
    const overlayTitle = $("#hockey-overlay-title");
    const overlayText = $("#hockey-overlay-text");
    const startBtn = $("#hockey-start-btn");
    const restartBtn = $("#hockey-restart-btn");
    const sfxBtn = $("#hockey-sfx-btn");
    const goalFlashEl = $("#hockey-goal-flash");
    const playerScoreEl = $("#hockey-player-score");
    const aiScoreEl = $("#hockey-ai-score");
    const speedEl = $("#hockey-speed");
    const streakEl = $("#hockey-streak");
    const bestStreakEl = $("#hockey-best-streak");
    const diffBtns = $$("[data-difficulty]");

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

    /* ==================== DYNAMIC WEB AUDIO API SFX ENGINE ==================== */
    let audioCtx = null;
    let noiseBuffer = null;

    function getAudioCtx() {
      if (sfxMuted) return null;
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      if (audioCtx && !noiseBuffer) {
        const len = Math.floor(audioCtx.sampleRate * 0.35);
        noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      return audioCtx;
    }

    function playSfx(type, strength = 0.5) {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const s = clamp(strength, 0.05, 1.25);

      if (type === "wall") {
        // Pitch- & volume-scaled polycarbonate rail clack
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(540 + s * 420, now);
        osc.frequency.exponentialRampToValueAtTime(175 + s * 60, now + 0.075);
        g.gain.setValueAtTime(Math.min(0.22, 0.04 + s * 0.15), now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.085);
      } else if (type === "corner") {
        // Metallic beveled corner ping (dual inharmonic bell partials)
        [1080 + s * 320, 1690 + s * 460].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx === 0 ? "sine" : "triangle";
          osc.frequency.setValueAtTime(freq, now);
          osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.13);
          g.gain.setValueAtTime(Math.min(0.16, (0.035 + s * 0.11) * (idx === 0 ? 1 : 0.65)), now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.135);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.14);
        });
      } else if (type === "hit") {
        // Crisp acrylic striker clack + transient click
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = s > 0.6 ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(310 + s * 520, now);
        osc.frequency.exponentialRampToValueAtTime(92, now + 0.11);
        g.gain.setValueAtTime(Math.min(0.28, 0.07 + s * 0.19), now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.125);

        // Short transient snap using filtered noise
        if (noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = "bandpass";
          bp.frequency.setValueAtTime(1400 + s * 1800, now);
          bp.Q.value = 2.4;
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(Math.min(0.2, 0.04 + s * 0.14), now);
          ng.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
          src.connect(bp);
          bp.connect(ng);
          ng.connect(ctx.destination);
          src.start(now);
          src.stop(now + 0.042);
        }

        // Power-smash sub-bass thump + rising fast-shot air whoosh
        if (s > 0.56) {
          const sub = ctx.createOscillator();
          const sg = ctx.createGain();
          sub.type = "sine";
          sub.frequency.setValueAtTime(145, now);
          sub.frequency.exponentialRampToValueAtTime(38, now + 0.22);
          sg.gain.setValueAtTime(Math.min(0.34, (s - 0.45) * 0.42), now);
          sg.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
          sub.connect(sg);
          sg.connect(ctx.destination);
          sub.start(now);
          sub.stop(now + 0.24);

          if (noiseBuffer) {
            const whoosh = ctx.createBufferSource();
            whoosh.buffer = noiseBuffer;
            const wf = ctx.createBiquadFilter();
            wf.type = "bandpass";
            wf.Q.value = 3.2;
            wf.frequency.setValueAtTime(360, now);
            wf.frequency.exponentialRampToValueAtTime(2600, now + 0.2);
            const wg = ctx.createGain();
            wg.gain.setValueAtTime(0.001, now);
            wg.gain.linearRampToValueAtTime(Math.min(0.16, (s - 0.5) * 0.24), now + 0.05);
            wg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
            whoosh.connect(wf);
            wf.connect(wg);
            wg.connect(ctx.destination);
            whoosh.start(now);
            whoosh.stop(now + 0.24);
          }
        }
      } else if (type === "drop") {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(680, now);
        osc.frequency.exponentialRampToValueAtTime(320, now + 0.09);
        g.gain.setValueAtTime(0.09, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (type === "goal") {
        // Retro cyber stadium horn chord (bright major for player, dark minor for AI)
        const freqs = s >= 0.8 ? [220, 330, 440, 659.25] : [185, 220, 277.18, 370];
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(650, now);
        lp.frequency.exponentialRampToValueAtTime(3200, now + 0.18);
        lp.frequency.exponentialRampToValueAtTime(1100, now + 0.62);
        lp.connect(ctx.destination);

        freqs.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sawtooth";
          const t0 = now + idx * 0.045;
          osc.frequency.setValueAtTime(freq * 0.98, t0);
          osc.frequency.linearRampToValueAtTime(freq, t0 + 0.06);
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.11, t0 + 0.04);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.52);
          osc.connect(g);
          g.connect(lp);
          osc.start(t0);
          osc.stop(t0 + 0.55);
        });
      }
    }

    function updateEngineBadge() {
      if (mode === "3d") {
        engineBadge.textContent = "3D WebGL • PBR + 10x Physics";
        engineBadge.classList.remove("is-fallback");
      } else if (mode === "2d") {
        engineBadge.textContent = "2D Neon Fallback";
        engineBadge.classList.add("is-fallback");
      } else {
        engineBadge.textContent = "Loading Engine…";
        engineBadge.classList.remove("is-fallback");
      }
    }

    function getCurrentMph() {
      return Math.round(Math.hypot(puck.vx, puck.vz) * MPH_SCALE);
    }

    function syncHud() {
      playerScoreEl.textContent = String(playerScore);
      aiScoreEl.textContent = String(aiScore);
      streakEl.textContent = String(streak);
      bestStreakEl.textContent = String(bestStreak);
      const ovBest = $("#overview-high-score");
      if (ovBest) ovBest.textContent = String(bestStreak);
      speedEl.textContent = `${getCurrentMph()} MPH`;
    }

    function spawnSparks(x, z, colorHex, count = 14, speedScale = 1, dirX = 0, dirZ = 0) {
      if (prefersReducedMotion) return;
      const hasDir = Math.hypot(dirX, dirZ) > 0.01;
      const baseAngle = hasDir ? Math.atan2(dirZ, dirX) : 0;
      for (let i = 0; i < count; i++) {
        if (sparks.length > 110) sparks.shift();
        const spread = hasDir ? (Math.random() - 0.5) * 1.9 : Math.random() * Math.PI * 2;
        const ang = hasDir ? baseAngle + spread : spread;
        const spd = (3.4 + Math.random() * 9.8) * speedScale;
        sparks.push({
          x,
          y: 0.14 + Math.random() * 0.12,
          z,
          vx: Math.cos(ang) * spd,
          vy: 1.2 + Math.random() * 3.2,
          vz: Math.sin(ang) * spd,
          life: 1,
          decay: 2.1 + Math.random() * 1.7,
          color: colorHex,
        });
      }
    }

    function spawnShockwave(x, z, colorHex, maxR = 2.4, speed = 9.5) {
      if (prefersReducedMotion) return;
      if (shockwaves.length > 16) shockwaves.shift();
      shockwaves.push({
        x,
        z,
        r: 0.34,
        maxR,
        speed,
        life: 1,
        color: colorHex,
      });
    }

    function spawnRailWave(hitX, hitZ, colorHex, intensity = 1) {
      if (prefersReducedMotion) return;
      const side = hitX < -HALF_W * 0.65 ? -1 : hitX > HALF_W * 0.65 ? 1 : 0;
      if (side !== 0) {
        [-1, 1].forEach((dir) => {
          if (railWaves.length > 18) railWaves.shift();
          railWaves.push({
            side,
            z: clamp(hitZ, -HALF_L + CORNER_R, HALF_L - CORNER_R),
            vz: dir * (16 + intensity * 10),
            life: 1,
            color: colorHex,
          });
        });
      } else {
        // End-wall impact: send flash waves down both side rails from that end
        const startZ = hitZ < 0 ? -HALF_L + CORNER_R : HALF_L - CORNER_R;
        const dir = hitZ < 0 ? 1 : -1;
        [-1, 1].forEach((s) => {
          if (railWaves.length > 18) railWaves.shift();
          railWaves.push({
            side: s,
            z: startZ,
            vz: dir * (18 + intensity * 10),
            life: 1,
            color: colorHex,
          });
        });
      }
    }

    function triggerShake(intensity = 0.25, duration = 0.2) {
      if (prefersReducedMotion) return;
      shakeIntensity = Math.max(shakeIntensity, intensity);
      shakeDuration = Math.max(0.08, duration);
      shakeTime = Math.max(shakeTime, duration);
      shakeSeed = Math.random() * Math.PI * 2;
    }

    function preparePuckDrop(serveToPlayer = true, animateDrop = true) {
      puck.x = 0;
      puck.z = serveToPlayer ? 1.85 : -1.85;
      puck.vx = (Math.random() - 0.5) * 1.8;
      puck.vz = serveToPlayer ? 2.2 : -2.2;
      puck.spin = 0;
      puck.y = animateDrop && !prefersReducedMotion ? 1.55 : 0.09;
      puck.vy = 0;
      puckTrail.length = 0;
      cornerStallTimer = 0;

      player.x = 0;
      player.z = 5.8;
      player.prevX = 0;
      player.prevZ = 5.8;
      player.targetX = 0;
      player.targetZ = 5.8;
      player.vx = 0;
      player.vz = 0;
      player.ax = 0;
      player.az = 0;

      ai.x = 0;
      ai.z = -6.1;
      ai.prevX = 0;
      ai.prevZ = -6.1;
      ai.vx = 0;
      ai.vz = 0;
      ai.aimSeed = (Math.random() - 0.5) * 2;
    }

    /* ==================== PROCEDURAL PBR TEXTURES & THREE.JS SCENE ==================== */
    let renderer, scene, camera, raycaster, tablePlane;
    let playerMesh, playerCoreMat, playerLight;
    let aiMesh, aiCoreMat, aiLight;
    let puckMesh, puckRotor, puckCoreMat, puckLight, puckBlurMesh;
    let ribbonGeo, ribbonMesh, ribbonPositions, ribbonColors;
    let dustPoints, dustBasePositions, floorGridMat;
    let railMatCyan, railMatMag, playerPocketGlowMat, aiPocketGlowMat;
    let sparkGeo, sparkBaseMat, railWaveGeo;
    const sparkMeshes = [];
    const ringMeshes = [];
    const railWaveMeshes = [];
    const baseCamPos = { x: 0, y: 13.9, z: 13.4 };
    const camLookCurrent = { x: 0, y: 0, z: 0.35 };

    function createSubDeckTexture(maxAniso = 4) {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 1638;
      const g = c.getContext("2d");
      const W = c.width;
      const H = c.height;

      // Deep smoked midnight carbon-glass base
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0b051b");
      bg.addColorStop(0.5, "#060414");
      bg.addColorStop(1, "#050d1c");
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // Subtle etched hexagonal honeycomb pattern
      const hexR = 26;
      const hexH = Math.sqrt(3) * hexR;
      g.lineWidth = 1;
      for (let row = -1; row < H / (hexH * 0.5) + 2; row++) {
        for (let col = -1; col < W / (hexR * 3) + 2; col++) {
          const cx = col * hexR * 3 + (row % 2 ? hexR * 1.5 : 0);
          const cy = row * (hexH * 0.5);
          const isPlayerSide = cy > H * 0.5;
          g.strokeStyle = isPlayerSide ? "rgba(34, 211, 238, 0.065)" : "rgba(244, 114, 182, 0.065)";
          g.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI / 3) * k;
            const px = cx + Math.cos(a) * hexR;
            const py = cy + Math.sin(a) * hexR;
            if (k === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          }
          g.closePath();
          g.stroke();
        }
      }

      // Recessed air-hockey airflow micro-holes grid
      const step = 28;
      for (let y = step; y < H; y += step) {
        for (let x = step; x < W; x += step) {
          g.fillStyle = "rgba(1, 2, 8, 0.85)";
          g.beginPath();
          g.arc(x, y, 2.0, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = y > H * 0.5 ? "rgba(103, 232, 249, 0.16)" : "rgba(244, 114, 182, 0.15)";
          g.beginPath();
          g.arc(x + 0.6, y + 0.6, 1.1, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Attack zone lines
      const drawGlowLine = (y, color, alpha, width) => {
        g.save();
        g.strokeStyle = color;
        g.globalAlpha = alpha;
        g.lineWidth = width;
        g.shadowColor = color;
        g.shadowBlur = 18;
        g.beginPath();
        g.moveTo(28, y);
        g.lineTo(W - 28, y);
        g.stroke();
        g.restore();
      };
      drawGlowLine(H * 0.28, "#f472b6", 0.34, 3);
      drawGlowLine(H * 0.72, "#22d3ee", 0.34, 3);
      drawGlowLine(H * 0.5, "#a855f7", 0.78, 5);

      // Center faceoff rings & degree tick marks
      g.save();
      g.translate(W * 0.5, H * 0.5);
      g.strokeStyle = "#22d3ee";
      g.shadowColor = "#22d3ee";
      g.shadowBlur = 20;
      g.lineWidth = 4.5;
      g.globalAlpha = 0.72;
      g.beginPath();
      g.arc(0, 0, 152, 0, Math.PI * 2);
      g.stroke();

      g.strokeStyle = "#c084fc";
      g.lineWidth = 2;
      g.globalAlpha = 0.5;
      g.beginPath();
      g.arc(0, 0, 112, 0, Math.PI * 2);
      g.stroke();

      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.cos(a) * 124, Math.sin(a) * 124);
        g.lineTo(Math.cos(a) * 140, Math.sin(a) * 140);
        g.stroke();
      }
      g.fillStyle = "#67e8f9";
      g.globalAlpha = 0.9;
      g.beginPath();
      g.arc(0, 0, 10, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // 4 Faceoff dots
      [
        [W * 0.26, H * 0.28, "#f472b6"],
        [W * 0.74, H * 0.28, "#f472b6"],
        [W * 0.26, H * 0.72, "#22d3ee"],
        [W * 0.74, H * 0.72, "#22d3ee"],
      ].forEach(([fx, fy, col]) => {
        g.save();
        g.strokeStyle = col;
        g.fillStyle = col;
        g.globalAlpha = 0.58;
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(fx, fy, 26, 0, Math.PI * 2);
        g.stroke();
        g.beginPath();
        g.arc(fx, fy, 5, 0, Math.PI * 2);
        g.fill();
        g.restore();
      });

      // Goal creases
      const goalPxR = (HALF_GOAL / (HALF_W * 2)) * W;
      g.save();
      g.lineWidth = 5;
      g.strokeStyle = "#f472b6";
      g.shadowColor = "#f472b6";
      g.shadowBlur = 18;
      g.fillStyle = "rgba(244, 114, 182, 0.08)";
      g.beginPath();
      g.arc(W * 0.5, 0, goalPxR, 0, Math.PI);
      g.fill();
      g.stroke();

      g.strokeStyle = "#22d3ee";
      g.shadowColor = "#22d3ee";
      g.fillStyle = "rgba(34, 211, 238, 0.08)";
      g.beginPath();
      g.arc(W * 0.5, H, goalPxR, Math.PI, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = maxAniso;
      return tex;
    }

    function createMicroHoleBumpTexture(maxAniso = 4) {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const g = c.getContext("2d");
      g.fillStyle = "#c8c8c8";
      g.fillRect(0, 0, 256, 256);
      for (let y = 16; y < 256; y += 32) {
        for (let x = 16; x < 256; x += 32) {
          g.fillStyle = "#303030";
          g.beginPath();
          g.arc(x, y, 3.2, 0, Math.PI * 2);
          g.fill();
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(5, 8);
      tex.anisotropy = maxAniso;
      return tex;
    }

    function createBrushedMetalTexture() {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const g = c.getContext("2d");
      g.fillStyle = "#484d5c";
      g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y++) {
        const v = 58 + Math.floor(Math.random() * 44);
        g.fillStyle = `rgb(${v}, ${v + 3}, ${v + 12})`;
        g.fillRect(0, y, 256, 1);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(4, 6);
      return tex;
    }

    function createRadialGlowTexture(innerRgba, midRgba) {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const g = c.getContext("2d");
      const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      grad.addColorStop(0, innerRgba);
      grad.addColorStop(0.45, midRgba);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    }

    function createRoundedRectShape(hw, hl, r) {
      const s = new THREE.Shape();
      s.moveTo(-hw + r, -hl);
      s.lineTo(hw - r, -hl);
      s.absarc(hw - r, -hl + r, r, -Math.PI / 2, 0, false);
      s.lineTo(hw, hl - r);
      s.absarc(hw - r, hl - r, r, 0, Math.PI / 2, false);
      s.lineTo(-hw + r, hl);
      s.absarc(-hw + r, hl - r, r, Math.PI / 2, Math.PI, false);
      s.lineTo(-hw, -hl + r);
      s.absarc(-hw + r, -hl + r, r, Math.PI, Math.PI * 1.5, false);
      return s;
    }

    function buildNeonBumperTube(sideSign, endSign, mat) {
      // Builds a curved neon-tube bumper from mid-table (z=0) around the beveled corner to the goal post
      const pts = [];
      const y = 0.2;
      const xWall = sideSign * (HALF_W + 0.05);
      const zMid = endSign * 0.06;
      const zCornerStart = endSign * (HALF_L - CORNER_R);
      pts.push(new THREE.Vector3(xWall, y, zMid));
      pts.push(new THREE.Vector3(xWall, y, zCornerStart * 0.5));
      pts.push(new THREE.Vector3(xWall, y, zCornerStart));

      const cx = sideSign * (HALF_W - CORNER_R);
      const cz = endSign * (HALF_L - CORNER_R);
      const arcR = CORNER_R + 0.05;
      const arcSegs = 12;
      for (let i = 1; i <= arcSegs; i++) {
        const t = (i / arcSegs) * (Math.PI / 2);
        const px = cx + sideSign * Math.cos(t) * arcR;
        const pz = cz + endSign * Math.sin(t) * arcR;
        pts.push(new THREE.Vector3(px, y, pz));
      }

      const zEnd = endSign * (HALF_L + 0.05);
      pts.push(new THREE.Vector3(sideSign * (HALF_GOAL + 0.04), y, zEnd));

      const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.08);
      const tubeGeo = new THREE.TubeGeometry(curve, 44, 0.105, 14, false);
      return new THREE.Mesh(tubeGeo, mat);
    }

    function buildDetailedStriker(primaryHex, emissiveHex, domeHex) {
      const group = new THREE.Group();

      // 1. Weighted vulcanized dark rubber outer impact rim
      const rubberRim = new THREE.Mesh(
        new THREE.CylinderGeometry(STRIKER_R, STRIKER_R, 0.16, 40, 1, true),
        new THREE.MeshStandardMaterial({
          color: 0x151824,
          roughness: 0.78,
          metalness: 0.18,
          side: THREE.DoubleSide,
        })
      );
      rubberRim.position.y = 0.09;
      group.add(rubberRim);

      // 2. Chamfered glowing acrylic base body (LatheGeometry profile, bottom-to-top outward normals)
      const basePts = [
        new THREE.Vector2(0.001, 0.02),
        new THREE.Vector2(STRIKER_R - 0.02, 0.02),
        new THREE.Vector2(STRIKER_R - 0.005, 0.17),
        new THREE.Vector2(STRIKER_R - 0.08, 0.25),
        new THREE.Vector2(0.36, 0.26),
        new THREE.Vector2(0.34, 0.21),
        new THREE.Vector2(0.001, 0.21),
      ];
      const acrylicMat = THREE.MeshPhysicalMaterial
        ? new THREE.MeshPhysicalMaterial({
            color: primaryHex,
            emissive: emissiveHex,
            emissiveIntensity: 0.85,
            roughness: 0.12,
            metalness: 0.25,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
          })
        : new THREE.MeshStandardMaterial({
            color: primaryHex,
            emissive: emissiveHex,
            emissiveIntensity: 0.85,
            roughness: 0.15,
            metalness: 0.45,
          });
      const acrylicBase = new THREE.Mesh(new THREE.LatheGeometry(basePts, 40), acrylicMat);
      group.add(acrylicBase);

      // 3. Brushed metallic upper collar
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.43, 0.07, 36),
        new THREE.MeshStandardMaterial({
          color: 0x2a2f3d,
          roughness: 0.24,
          metalness: 0.9,
        })
      );
      collar.position.y = 0.26;
      group.add(collar);

      // 4. Recessed pulsing core light ring
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: primaryHex,
        emissiveIntensity: 1.45,
        roughness: 0.1,
      });
      const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 12, 36), coreMat);
      coreRing.rotation.x = Math.PI / 2;
      coreRing.position.y = 0.255;
      group.add(coreRing);

      // 5. Ergonomic contoured lathe handle & domed cap
      const handlePts = [
        new THREE.Vector2(0.001, 0.28),
        new THREE.Vector2(0.28, 0.28),
        new THREE.Vector2(0.21, 0.39),
        new THREE.Vector2(0.26, 0.5),
        new THREE.Vector2(0.24, 0.56),
        new THREE.Vector2(0.15, 0.62),
        new THREE.Vector2(0.001, 0.64),
      ];
      const handleMat = THREE.MeshPhysicalMaterial
        ? new THREE.MeshPhysicalMaterial({
            color: domeHex,
            emissive: primaryHex,
            emissiveIntensity: 0.35,
            roughness: 0.16,
            metalness: 0.45,
            clearcoat: 0.9,
          })
        : new THREE.MeshStandardMaterial({
            color: domeHex,
            emissive: primaryHex,
            emissiveIntensity: 0.35,
            roughness: 0.2,
            metalness: 0.5,
          });
      const handle = new THREE.Mesh(new THREE.LatheGeometry(handlePts, 36), handleMat);
      group.add(handle);

      return { group, coreMat };
    }

    function buildDetailedPuck(glowTex) {
      const group = new THREE.Group();

      // 1. Machined metallic outer bevel edge
      const metalEdge = new THREE.Mesh(
        new THREE.CylinderGeometry(PUCK_R, PUCK_R, 0.15, 36),
        new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          emissive: 0x0891b2,
          emissiveIntensity: 0.28,
          roughness: 0.18,
          metalness: 0.92,
        })
      );
      group.add(metalEdge);

      // 2. Dark recessed inner carbon dish
      const dish = new THREE.Mesh(
        new THREE.CylinderGeometry(PUCK_R * 0.82, PUCK_R * 0.82, 0.162, 32),
        new THREE.MeshStandardMaterial({
          color: 0x090d1a,
          roughness: 0.35,
          metalness: 0.55,
        })
      );
      group.add(dish);

      // 3. Recessed glowing cyan energy core ring + spinning turbine blades (shows Magnus spin!)
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.7,
        roughness: 0.1,
      });
      const coreTorus = new THREE.Mesh(new THREE.TorusGeometry(PUCK_R * 0.62, 0.036, 12, 32), coreMat);
      coreTorus.rotation.x = Math.PI / 2;
      coreTorus.position.y = 0.082;
      group.add(coreTorus);

      const rotor = new THREE.Group();
      rotor.position.y = 0.085;
      for (let i = 0; i < 3; i++) {
        const seg = new THREE.Mesh(
          new THREE.RingGeometry(PUCK_R * 0.24, PUCK_R * 0.56, 10, 1, (i * Math.PI * 2) / 3, Math.PI * 0.36),
          new THREE.MeshBasicMaterial({ color: 0x67e8f9, side: THREE.DoubleSide })
        );
        seg.rotation.x = -Math.PI / 2;
        rotor.add(seg);
      }
      const centerDot = new THREE.Mesh(
        new THREE.CylinderGeometry(PUCK_R * 0.17, PUCK_R * 0.17, 0.02, 18),
        coreMat
      );
      rotor.add(centerDot);
      group.add(rotor);

      // 4. Speed-reactive motion-blur glow aura under the puck
      const blurMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(PUCK_R * 3.4, PUCK_R * 3.4),
        new THREE.MeshBasicMaterial({
          map: glowTex,
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      blurMesh.rotation.x = -Math.PI / 2;
      blurMesh.position.y = -0.055;
      group.add(blurMesh);

      return { group, rotor, coreMat, blurMesh };
    }

    function init3D() {
      if (!window.THREE) return false;
      try {
        const w = Math.max(viewport.clientWidth, 300);
        const h = Math.max(viewport.clientHeight, 300);

        renderer = new THREE.WebGLRenderer({
          canvas: canvas3d,
          antialias: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        if ("toneMapping" in renderer && THREE.ACESFilmicToneMapping !== undefined) {
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.12;
        }

        const maxAniso = renderer.capabilities ? Math.min(4, renderer.capabilities.getMaxAnisotropy() || 1) : 1;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x050312);
        scene.fog = new THREE.FogExp2(0x060316, 0.017);

        camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 130);
        camera.position.set(baseCamPos.x, baseCamPos.y, baseCamPos.z);
        camera.lookAt(0, 0, 0.35);

        raycaster = new THREE.Raycaster();
        tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

        // Overhead ambient + directional metallic rim light
        scene.add(new THREE.HemisphereLight(0xe0e7ff, 0x13092b, 0.72));
        const rimDir = new THREE.DirectionalLight(0xf8fafc, 0.65);
        rimDir.position.set(6, 14, 8);
        scene.add(rimDir);

        // Arena goal accent lights
        const arenaCyan = new THREE.PointLight(0x22d3ee, 1.4, 24);
        arenaCyan.position.set(0, 5.2, 7.6);
        scene.add(arenaCyan);
        const arenaMag = new THREE.PointLight(0xf472b6, 1.4, 24);
        arenaMag.position.set(0, 5.2, -7.6);
        scene.add(arenaMag);

        // Dynamic real-time moving point lights attached to puck & both strikers!
        puckLight = new THREE.PointLight(0x67e8f9, 2.8, 7.8, 1.8);
        puckLight.position.set(0, 0.6, 0);
        scene.add(puckLight);

        playerLight = new THREE.PointLight(0x22d3ee, 2.1, 6.8, 1.8);
        playerLight.position.set(0, 0.85, 5.8);
        scene.add(playerLight);

        aiLight = new THREE.PointLight(0xf472b6, 2.1, 6.8, 1.8);
        aiLight.position.set(0, 0.85, -6.1);
        scene.add(aiLight);

        // Procedural textures
        const subDeckTex = createSubDeckTexture(maxAniso);
        const microBumpTex = createMicroHoleBumpTexture(maxAniso);
        const brushedMetalTex = createBrushedMetalTexture();
        const cyanGlowTex = createRadialGlowTexture("rgba(165, 243, 252, 0.95)", "rgba(34, 211, 238, 0.35)");

        // Layer 1: Recessed etched hex-grid + micro-hole sub-deck
        const innerShape = createRoundedRectShape(HALF_W, HALF_L, CORNER_R);
        const subDeckGeo = new THREE.PlaneGeometry(HALF_W * 2, HALF_L * 2);
        const subDeck = new THREE.Mesh(
          subDeckGeo,
          new THREE.MeshStandardMaterial({
            map: subDeckTex,
            roughness: 0.42,
            metalness: 0.35,
          })
        );
        subDeck.rotation.x = -Math.PI / 2;
        subDeck.position.y = -0.035;
        scene.add(subDeck);

        // Layer 2: Multi-layered clearcoated smoked glass top playing surface
        const glassGeo = new THREE.ShapeGeometry(innerShape, 24);
        const glassMat = THREE.MeshPhysicalMaterial
          ? new THREE.MeshPhysicalMaterial({
              color: 0x09081c,
              roughness: 0.085,
              metalness: 0.14,
              clearcoat: 1.0,
              clearcoatRoughness: 0.05,
              reflectivity: 0.95,
              bumpMap: microBumpTex,
              bumpScale: 0.0035,
              transparent: true,
              opacity: 0.56,
            })
          : new THREE.MeshStandardMaterial({
              color: 0x09081c,
              roughness: 0.12,
              metalness: 0.55,
              bumpMap: microBumpTex,
              bumpScale: 0.0035,
              transparent: true,
              opacity: 0.62,
            });
        const smokedGlass = new THREE.Mesh(glassGeo, glassMat);
        smokedGlass.rotation.x = -Math.PI / 2;
        smokedGlass.position.y = 0.004;
        scene.add(smokedGlass);

        // Brushed Metallic Outer Chassis Rails (left & right C-rails wrapping corners, leaving goal mouths open!)
        const chassisMat = new THREE.MeshStandardMaterial({
          color: 0x2a2f3f,
          roughnessMap: brushedMetalTex,
          bumpMap: brushedMetalTex,
          bumpScale: 0.008,
          roughness: 0.28,
          metalness: 0.88,
        });

        [-1, 1].forEach((s) => {
          const railShape = new THREE.Shape();
          const inW = HALF_W + 0.06;
          const inL = HALF_L + 0.06;
          const inR = CORNER_R + 0.04;
          const outW = HALF_W + 0.56;
          const outL = HALF_L + 0.56;
          const outR = CORNER_R + 0.46;
          const gX = s * HALF_GOAL;

          // Trace inner contour from -Y to +Y, then outer contour back from +Y to -Y
          railShape.moveTo(gX, -inL);
          railShape.lineTo(s * (inW - inR), -inL);
          railShape.quadraticCurveTo(s * inW, -inL, s * inW, -inL + inR);
          railShape.lineTo(s * inW, inL - inR);
          railShape.quadraticCurveTo(s * inW, inL, s * (inW - inR), inL);
          railShape.lineTo(gX, inL);
          railShape.lineTo(gX, outL);
          railShape.lineTo(s * (outW - outR), outL);
          railShape.quadraticCurveTo(s * outW, outL, s * outW, outL - outR);
          railShape.lineTo(s * outW, -outL + outR);
          railShape.quadraticCurveTo(s * outW, -outL, s * (outW - outR), -outL);
          railShape.lineTo(gX, -outL);
          railShape.closePath();

          const railGeo = new THREE.ExtrudeGeometry(railShape, {
            depth: 0.32,
            bevelEnabled: true,
            bevelThickness: 0.04,
            bevelSize: 0.035,
            bevelSegments: 2,
            curveSegments: 16,
          });
          const railMesh = new THREE.Mesh(railGeo, chassisMat);
          railMesh.rotation.x = -Math.PI / 2;
          railMesh.position.y = -0.04;
          scene.add(railMesh);
        });

        // Recessed Glowing Goal Pockets (Player @ +HALF_L, AI @ -HALF_L)
        playerPocketGlowMat = new THREE.MeshStandardMaterial({
          color: 0x67e8f9,
          emissive: 0x22d3ee,
          emissiveIntensity: 1.5,
        });
        aiPocketGlowMat = new THREE.MeshStandardMaterial({
          color: 0xf9a8d4,
          emissive: 0xf472b6,
          emissiveIntensity: 1.5,
        });

        [
          { zSign: 1, glowMat: playerPocketGlowMat },
          { zSign: -1, glowMat: aiPocketGlowMat },
        ].forEach(({ zSign, glowMat }) => {
          const pocketGroup = new THREE.Group();
          // Sunken dark goal trough
          const pit = new THREE.Mesh(
            new THREE.BoxGeometry(HALF_GOAL * 2, 0.14, 0.72),
            new THREE.MeshStandardMaterial({ color: 0x04030c, roughness: 0.6, metalness: 0.4 })
          );
          pit.position.set(0, -0.08, zSign * (HALF_L + 0.34));
          pocketGroup.add(pit);

          // Brushed metal goal hood arch
          const hood = new THREE.Mesh(
            new THREE.BoxGeometry(HALF_GOAL * 2 + 0.36, 0.12, 0.56),
            chassisMat
          );
          hood.position.set(0, 0.4, zSign * (HALF_L + 0.36));
          pocketGroup.add(hood);

          // Glowing back-pocket neon sensor bar
          const glowBar = new THREE.Mesh(
            new THREE.BoxGeometry(HALF_GOAL * 1.92, 0.2, 0.08),
            glowMat
          );
          glowBar.position.set(0, 0.15, zSign * (HALF_L + 0.6));
          pocketGroup.add(glowBar);

          // Goal line laser strip
          const goalLaser = new THREE.Mesh(
            new THREE.PlaneGeometry(HALF_GOAL * 1.96, 0.06),
            new THREE.MeshBasicMaterial({
              color: zSign > 0 ? 0x22d3ee : 0xf472b6,
              transparent: true,
              opacity: 0.75,
              side: THREE.DoubleSide,
            })
          );
          goalLaser.rotation.x = -Math.PI / 2;
          goalLaser.position.set(0, 0.012, zSign * HALF_L);
          pocketGroup.add(goalLaser);

          scene.add(pocketGroup);
        });

        // Curved Neon-Tube Bumpers with Real Corner Bevels (Cyan Player Side, Magenta AI Side)
        railMatCyan = new THREE.MeshStandardMaterial({
          color: 0x67e8f9,
          emissive: 0x06b6d4,
          emissiveIntensity: 1.45,
          roughness: 0.15,
          metalness: 0.3,
        });
        railMatMag = new THREE.MeshStandardMaterial({
          color: 0xf9a8d4,
          emissive: 0xdb2777,
          emissiveIntensity: 1.45,
          roughness: 0.15,
          metalness: 0.3,
        });

        scene.add(buildNeonBumperTube(-1, 1, railMatCyan));
        scene.add(buildNeonBumperTube(1, 1, railMatCyan));
        scene.add(buildNeonBumperTube(-1, -1, railMatMag));
        scene.add(buildNeonBumperTube(1, -1, railMatMag));

        // Translucent Acrylic Side Guardrails + Fiber-Optic Top Trim
        const guardLen = (HALF_L - CORNER_R) * 1.92;
        const guardGeo = new THREE.BoxGeometry(0.05, 0.56, guardLen);
        const guardMat = THREE.MeshPhysicalMaterial
          ? new THREE.MeshPhysicalMaterial({
              color: 0xc4b5fd,
              roughness: 0.06,
              metalness: 0.05,
              clearcoat: 1.0,
              transparent: true,
              opacity: 0.18,
            })
          : new THREE.MeshStandardMaterial({
              color: 0xc4b5fd,
              roughness: 0.1,
              transparent: true,
              opacity: 0.18,
            });
        const trimGeo = new THREE.BoxGeometry(0.06, 0.03, guardLen);
        const trimMat = new THREE.MeshBasicMaterial({
          color: 0xa78bfa,
          transparent: true,
          opacity: 0.55,
        });
        [-1, 1].forEach((s) => {
          const gx = s * (HALF_W + 0.24);
          const guard = new THREE.Mesh(guardGeo, guardMat);
          guard.position.set(gx, 0.54, 0);
          scene.add(guard);
          const trim = new THREE.Mesh(trimGeo, trimMat);
          trim.position.set(gx, 0.83, 0);
          scene.add(trim);
        });

        // Arena Environment 1: Pulsing Floor Grid Beneath the Table
        const floorCanvas = document.createElement("canvas");
        floorCanvas.width = 512;
        floorCanvas.height = 512;
        const fg = floorCanvas.getContext("2d");
        fg.fillStyle = "#03010a";
        fg.fillRect(0, 0, 512, 512);
        fg.strokeStyle = "rgba(139, 92, 246, 0.34)";
        fg.lineWidth = 2;
        for (let i = 0; i <= 512; i += 64) {
          fg.beginPath();
          fg.moveTo(i, 0);
          fg.lineTo(i, 512);
          fg.stroke();
          fg.beginPath();
          fg.moveTo(0, i);
          fg.lineTo(512, i);
          fg.stroke();
        }
        const floorTex = new THREE.CanvasTexture(floorCanvas);
        floorTex.wrapS = THREE.RepeatWrapping;
        floorTex.wrapT = THREE.RepeatWrapping;
        floorTex.repeat.set(7, 7);
        floorGridMat = new THREE.MeshBasicMaterial({
          map: floorTex,
          transparent: true,
          opacity: 0.42,
        });
        const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), floorGridMat);
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.y = -1.75;
        scene.add(floorMesh);

        // Arena Environment 2: Floating Dust / Energy Motes around the table
        const moteCount = 84;
        const moteGeo = new THREE.BufferGeometry();
        const motePos = new Float32Array(moteCount * 3);
        const moteCol = new Float32Array(moteCount * 3);
        dustBasePositions = new Float32Array(moteCount * 4);
        for (let i = 0; i < moteCount; i++) {
          const bx = (Math.random() - 0.5) * 20;
          const by = -0.4 + Math.random() * 5.6;
          const bz = (Math.random() - 0.5) * 24;
          dustBasePositions[i * 4] = bx;
          dustBasePositions[i * 4 + 1] = by;
          dustBasePositions[i * 4 + 2] = bz;
          dustBasePositions[i * 4 + 3] = Math.random() * Math.PI * 2;
          motePos[i * 3] = bx;
          motePos[i * 3 + 1] = by;
          motePos[i * 3 + 2] = bz;
          const isCyan = i % 2 === 0;
          moteCol[i * 3] = isCyan ? 0.2 : 0.95;
          moteCol[i * 3 + 1] = isCyan ? 0.88 : 0.45;
          moteCol[i * 3 + 2] = isCyan ? 0.96 : 0.75;
        }
        moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
        moteGeo.setAttribute("color", new THREE.BufferAttribute(moteCol, 3));
        dustPoints = new THREE.Points(
          moteGeo,
          new THREE.PointsMaterial({
            size: 0.14,
            map: cyanGlowTex,
            vertexColors: true,
            transparent: true,
            opacity: 0.7,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        scene.add(dustPoints);

        // Multi-Part High-Detail Strikers
        const pStriker = buildDetailedStriker(0x22d3ee, 0x0891b2, 0xe0f2fe);
        playerMesh = pStriker.group;
        playerCoreMat = pStriker.coreMat;
        scene.add(playerMesh);

        const aStriker = buildDetailedStriker(0xf472b6, 0xdb2777, 0xfce7f3);
        aiMesh = aStriker.group;
        aiCoreMat = aStriker.coreMat;
        scene.add(aiMesh);

        // High-Detail Layered Neon Puck
        const builtPuck = buildDetailedPuck(cyanGlowTex);
        puckMesh = builtPuck.group;
        puckRotor = builtPuck.rotor;
        puckCoreMat = builtPuck.coreMat;
        puckBlurMesh = builtPuck.blurMesh;
        puckMesh.position.y = 0.09;
        scene.add(puckMesh);

        // Continuous 3D Light Ribbon Trail (pre-allocated triangle strip BufferGeometry)
        ribbonGeo = new THREE.BufferGeometry();
        ribbonPositions = new Float32Array(TRAIL_LEN * 2 * 3);
        ribbonColors = new Float32Array(TRAIL_LEN * 2 * 3);
        const ribbonIndices = [];
        for (let i = 0; i < TRAIL_LEN - 1; i++) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          ribbonIndices.push(a, b, c, b, d, c);
        }
        ribbonGeo.setAttribute("position", new THREE.BufferAttribute(ribbonPositions, 3));
        ribbonGeo.setAttribute("color", new THREE.BufferAttribute(ribbonColors, 3));
        ribbonGeo.setIndex(ribbonIndices);
        ribbonMesh = new THREE.Mesh(
          ribbonGeo,
          new THREE.MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        ribbonMesh.frustumCulled = false;
        scene.add(ribbonMesh);

        // Spark & Rail Flash Wave reusable geometries
        sparkGeo = new THREE.BoxGeometry(0.065, 0.065, 0.24);
        sparkBaseMat = new THREE.MeshBasicMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 1,
          blending: THREE.AdditiveBlending,
        });
        railWaveGeo = new THREE.BoxGeometry(0.28, 0.26, 1.35);

        canvas3d.hidden = false;
        canvas2d.hidden = true;
        mode = "3d";
        updateEngineBadge();
        return true;
      } catch {
        return false;
      }
    }

    function init2D() {
      canvas3d.hidden = true;
      canvas2d.hidden = false;
      mode = "2d";
      updateEngineBadge();
      handleResize();
      render2D();
    }

    async function ensureEngine() {
      if (mode === "3d" || mode === "2d") return true;
      if (mode === "loading") return false;
      mode = "loading";
      updateEngineBadge();

      const lib = await ensureThree();
      if (lib && init3D()) {
        syncHud();
        return true;
      }
      init2D();
      syncHud();
      return true;
    }

    function handleResize() {
      if (!viewport) return;
      const w = Math.max(viewport.clientWidth, 300);
      const h = Math.max(viewport.clientHeight, 300);
      if (mode === "3d" && renderer && camera) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      } else if (mode === "2d") {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas2d.width = Math.floor(w * dpr);
        canvas2d.height = Math.floor(h * dpr);
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }

    window.addEventListener("resize", handleResize);

    // Strictly map pointer inside #hockey-viewport to table XZ coordinates (clamped to player's half)
    function updatePlayerTargetFromPointer(clientX, clientY) {
      const rect = viewport.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      let wx = 0;
      let wz = 5.8;

      if (mode === "3d" && camera && raycaster && window.THREE) {
        const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
        const hit = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(tablePlane, hit)) {
          wx = hit.x;
          wz = hit.z;
        }
      } else {
        const nx = (clientX - rect.left) / rect.width;
        const ny = (clientY - rect.top) / rect.height;
        wx = (nx - 0.5) * (HALF_W * 2);
        wz = (ny - 0.5) * (HALF_L * 2);
      }

      player.targetX = clamp(wx, -HALF_W + STRIKER_R, HALF_W - STRIKER_R);
      player.targetZ = clamp(wz, STRIKER_R + 0.08, HALF_L - STRIKER_R);
    }

    let pointerActive = false;
    viewport.addEventListener("pointerdown", (e) => {
      if (e.target.closest("#hockey-overlay button")) return;
      pointerActive = true;
      try {
        viewport.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      updatePlayerTargetFromPointer(e.clientX, e.clientY);
      if (state === "ready") startMatch();
    });

    viewport.addEventListener("pointermove", (e) => {
      if (!pointerActive && e.pointerType !== "mouse") return;
      updatePlayerTargetFromPointer(e.clientX, e.clientY);
    });

    const endViewportPointer = (e) => {
      pointerActive = false;
      try {
        if (e.pointerId !== undefined) viewport.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    viewport.addEventListener("pointerup", endViewportPointer);
    viewport.addEventListener("pointercancel", endViewportPointer);

    function startMatch() {
      playerScore = 0;
      aiScore = 0;
      streak = 0;
      hitStopFrames = 0;
      goalZoomAmount = 0;
      railStrobeTimer = 0;
      goalFlashEl.classList.remove("is-showing", "is-ai-goal");
      overlayEl.classList.add("is-hidden");
      preparePuckDrop(true, true);
      state = prefersReducedMotion ? "running" : "puckdrop";
      stateTimer = prefersReducedMotion ? 0 : 0.38;
      lastTs = performance.now();
      syncHud();
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function handleGoalScored(scorer) {
      const shotMph = Math.max(24, getCurrentMph());
      const isPlayer = scorer === "player";
      playSfx("goal", isPlayer ? 1.0 : 0.4);
      triggerShake(0.42, 0.3);

      if (isPlayer) {
        playerScore++;
        streak++;
        if (streak > bestStreak) {
          bestStreak = streak;
          safeStorageSet(STORAGE_KEYS.bestStreak, bestStreak);
        }
      } else {
        aiScore++;
        streak = 0;
      }

      const goalZ = isPlayer ? -HALF_L : HALF_L;
      const fxCol = isPlayer ? "#22d3ee" : "#f472b6";
      spawnShockwave(puck.x, goalZ, fxCol, 5.2, 11);
      spawnShockwave(0, goalZ, "#ffffff", 3.6, 14);
      spawnSparks(puck.x, goalZ, fxCol, 28, 1.35, 0, isPlayer ? 1 : -1);
      spawnRailWave(0, goalZ, fxCol, 1.4);

      railStrobeTimer = prefersReducedMotion ? 0 : 0.72;
      railStrobeColor = isPlayer ? 0x22d3ee : 0xf472b6;
      goalZoomTargetZ = isPlayer ? -3.4 : 3.4;

      // Holographic GOAL! flash with MPH & streak readout
      goalFlashEl.classList.toggle("is-ai-goal", !isPlayer);
      const subText = isPlayer
        ? `${shotMph} MPH SHOT • STREAK x${streak}`
        : `${shotMph} MPH • DEFEND YOUR CREASE`;
      goalFlashEl.innerHTML = `<span>${isPlayer ? "PLAYER GOAL!" : "AI GOAL!"}</span><small>${subText}</small>`;
      goalFlashEl.classList.add("is-showing");
      if (goalFlashTimeout) clearTimeout(goalFlashTimeout);
      goalFlashTimeout = setTimeout(() => {
        goalFlashEl.classList.remove("is-showing");
      }, 880);

      syncHud();
      nextServeToPlayer = !isPlayer;

      if (playerScore >= WIN_SCORE || aiScore >= WIN_SCORE) {
        state = "gameover";
        goalZoomAmount = 0;
        const won = playerScore >= WIN_SCORE;
        overlayTitle.textContent = won ? "Victory! You Dominated" : "AI Wins This Match";
        overlayText.textContent = `Final Score: ${playerScore} – ${aiScore} • Best Streak: ${bestStreak}`;
        startBtn.textContent = "Play Again";
        overlayEl.classList.remove("is-hidden");
      } else {
        // Slow-mo puck entry zoom inside recessed goal pocket, followed by kickoff puck drop
        state = "goalcelebrate";
        stateTimer = prefersReducedMotion ? 0.45 : 0.68;
      }
    }

    /* ==================== PREDICTIVE BANK-SHOT AI & 10-SUBSTEP SWEPT PHYSICS ==================== */
    function predictPuckXAtZ(targetZ, maxBounces) {
      if (Math.abs(puck.vz) < 0.4) return puck.x;
      const dtTravel = (targetZ - puck.z) / puck.vz;
      if (dtTravel <= 0 || dtTravel > 2.2) return puck.x;

      const minX = -HALF_W + PUCK_R;
      const maxX = HALF_W - PUCK_R;
      const span = maxX - minX;

      // Include first-order Magnus curve drift
      const curveAccelX = -puck.vz * puck.spin * 0.24;
      const rawX = puck.x + puck.vx * dtTravel + 0.5 * curveAccelX * dtTravel * dtTravel;

      if (maxBounces <= 0) {
        return clamp(rawX, minX, maxX);
      }

      // Fold trajectory across side walls up to maxBounces
      const shifted = rawX - minX;
      const bounces = Math.abs(Math.floor(shifted / span));
      if (bounces > maxBounces) {
        return clamp(puck.x + puck.vx * Math.min(dtTravel, 0.38), minX, maxX);
      }
      const mod = ((shifted % span) + span) % span;
      return bounces % 2 === 0 ? minX + mod : maxX - mod;
    }

    function updateAiStriker(dt) {
      const cfg = DIFFICULTY_CFG[difficulty] || DIFFICULTY_CFG.normal;
      let targetX = puck.x * 0.32;
      let targetZ = -6.25;
      let desiredMaxSpeed = cfg.maxSpeed;

      const puckSpeed = Math.hypot(puck.vx, puck.vz);
      const puckInAiHalf = puck.z < -0.15;
      const puckHeadingToAi = puck.vz < -0.75;

      if (puckInAiHalf) {
        const inAiCorner = Math.abs(puck.x) > HALF_W - CORNER_R - 0.55 && puck.z < -HALF_L + CORNER_R + 1.1;
        const behindAi = puck.z < ai.z - 0.18;

        if (inAiCorner) {
          // Corner-clearing logic: swing slightly wider/deeper so AI clears forward along boards, never into own net
          targetX = puck.x + Math.sign(puck.x) * 0.38;
          targetZ = Math.max(-HALF_L + STRIKER_R + 0.08, puck.z - 0.52);
        } else if (behindAi) {
          // Recover around the side of the puck without own-goaling
          const sideOffset = puck.x >= 0 ? -1.05 : 1.05;
          targetX = clamp(puck.x + sideOffset, -HALF_W + STRIKER_R, HALF_W - STRIKER_R);
          targetZ = Math.max(-HALF_L + STRIKER_R + 0.08, puck.z - 0.72);
          desiredMaxSpeed = cfg.lungeSpeed;
        } else if (puckSpeed < 17 || cfg.attackBias > 0.7) {
          // Line up behind the puck to aim away from the player's current X position
          const openGoalX = (player.x > 0 ? -0.95 : 0.95) + ai.aimSeed * cfg.aimSpread;
          const dxGoal = openGoalX - puck.x;
          const dzGoal = HALF_L - puck.z;
          const dLen = Math.hypot(dxGoal, dzGoal) || 1;
          const strikeDist = STRIKER_R + PUCK_R - 0.08;

          targetX = puck.x - (dxGoal / dLen) * (strikeDist * 0.45) + puck.vx * 0.05;
          targetZ = Math.min(-STRIKER_R - 0.12, puck.z + 0.22);
          desiredMaxSpeed = cfg.lungeSpeed;
        } else {
          // Fast incoming shot inside AI half: block on goal-puck line
          const predX = predictPuckXAtZ(-5.9, cfg.predictBounces);
          targetX = predX * 0.85;
          targetZ = -5.95;
          desiredMaxSpeed = cfg.lungeSpeed;
        }
      } else if (puckHeadingToAi) {
        // Predictive bank-shot interception at defense line
        const interceptZ = -5.85 + cfg.attackBias * 0.55;
        targetX = predictPuckXAtZ(interceptZ, cfg.predictBounces);
        targetZ = interceptZ;
      }

      targetX = clamp(targetX, -HALF_W + STRIKER_R, HALF_W - STRIKER_R);
      targetZ = clamp(targetZ, -HALF_L + STRIKER_R + 0.06, -STRIKER_R - 0.1);

      // Smooth spring-acceleration curves (no robotic instant velocity jumps)
      const toX = targetX - ai.x;
      const toZ = targetZ - ai.z;
      const dist = Math.hypot(toX, toZ);
      let desiredVx = 0;
      let desiredVz = 0;
      if (dist > 0.002) {
        const arriveScale = Math.min(1, dist / 0.65);
        const spd = desiredMaxSpeed * arriveScale;
        desiredVx = (toX / dist) * spd;
        desiredVz = (toZ / dist) * spd;
      }

      const dvx = desiredVx - ai.vx;
      const dvz = desiredVz - ai.vz;
      const dv = Math.hypot(dvx, dvz);
      const maxDeltaV = cfg.maxAccel * dt;
      if (dv > maxDeltaV && dv > 0) {
        ai.vx += (dvx / dv) * maxDeltaV;
        ai.vz += (dvz / dv) * maxDeltaV;
      } else {
        ai.vx = desiredVx;
        ai.vz = desiredVz;
      }

      ai.prevX = ai.x;
      ai.prevZ = ai.z;
      ai.x = clamp(ai.x + ai.vx * dt, -HALF_W + STRIKER_R, HALF_W - STRIKER_R);
      ai.z = clamp(ai.z + ai.vz * dt, -HALF_L + STRIKER_R + 0.06, -STRIKER_R - 0.1);
      ai.vx = (ai.x - ai.prevX) / Math.max(dt, 0.0005);
      ai.vz = (ai.z - ai.prevZ) / Math.max(dt, 0.0005);
    }

    function resolveSweptStrikerCollision(striker, subFrac, prevPuckX, prevPuckZ, colorHex, isPlayerStriker) {
      // Continuous interpolated striker position at this exact sub-step
      const sx = striker.prevX + (striker.x - striker.prevX) * subFrac;
      const sz = striker.prevZ + (striker.z - striker.prevZ) * subFrac;
      const minDist = PUCK_R + STRIKER_R;

      // Swept closest point on puck sub-step segment [prevPuck -> puck] to striker center (sx, sz)
      const segX = puck.x - prevPuckX;
      const segZ = puck.z - prevPuckZ;
      const segLenSq = segX * segX + segZ * segZ;
      let checkX = puck.x;
      let checkZ = puck.z;
      if (segLenSq > 1e-7) {
        const t = clamp(((sx - prevPuckX) * segX + (sz - prevPuckZ) * segZ) / segLenSq, 0, 1);
        const cx = prevPuckX + segX * t;
        const cz = prevPuckZ + segZ * t;
        if (Math.hypot(cx - sx, cz - sz) < minDist) {
          checkX = cx;
          checkZ = cz;
        }
      }

      let dx = checkX - sx;
      let dz = checkZ - sz;
      let dist = Math.hypot(dx, dz);
      if (dist >= minDist) return false;

      if (dist < 1e-5) {
        dx = 0;
        dz = isPlayerStriker ? -1 : 1;
        dist = 1;
      }

      const nx = dx / dist;
      const nz = dz / dist;
      puck.x = sx + nx * (minDist + 0.006);
      puck.z = sz + nz * (minDist + 0.006);

      // Effective striker velocity with subtle acceleration punch boost
      const accelBoost = isPlayerStriker ? 1 + Math.min(0.18, Math.hypot(player.ax, player.az) / 950) : 1.04;
      const svx = striker.vx * accelBoost;
      const svz = striker.vz * accelBoost;

      const relVx = puck.vx - svx;
      const relVz = puck.vz - svz;
      const velAlongNormal = relVx * nx + relVz * nz;

      if (velAlongNormal < 0) {
        const restitution = 0.94;
        const impulse = -(1 + restitution) * velAlongNormal;
        puck.vx += impulse * nx;
        puck.vz += impulse * nz;

        // Tangential slice -> Magnus spin + angled tangential bite
        const tx = -nz;
        const tz = nx;
        const relTangent = relVx * tx + relVz * tz;
        puck.vx -= relTangent * 0.16 * tx;
        puck.vz -= relTangent * 0.16 * tz;
        puck.spin = clamp(puck.spin - relTangent * 0.24, -4.8, 4.8);

        const postSpd = Math.hypot(puck.vx, puck.vz);
        if (postSpd > MAX_PUCK_SPEED) {
          puck.vx = (puck.vx / postSpd) * MAX_PUCK_SPEED;
          puck.vz = (puck.vz / postSpd) * MAX_PUCK_SPEED;
        }

        const postMph = Math.hypot(puck.vx, puck.vz) * MPH_SCALE;
        const impactNorm = clamp(Math.abs(velAlongNormal) / 28, 0.08, 1.15);

        striker.pulse = 1.0;
        if (!isPlayerStriker) ai.aimSeed = (Math.random() - 0.5) * 2;

        playSfx("hit", impactNorm);
        const contactX = sx + nx * STRIKER_R;
        const contactZ = sz + nz * STRIKER_R;
        spawnSparks(
          contactX,
          contactZ,
          colorHex,
          12 + Math.round(impactNorm * 18),
          0.85 + impactNorm * 0.85,
          puck.vx,
          puck.vz
        );
        spawnShockwave(contactX, contactZ, colorHex, 1.6 + impactNorm * 1.9, 10 + impactNorm * 5);

        // Extreme power smash (>120 MPH): 1–2 frame micro hit-stop + double shockwave + camera shake
        if (postMph >= 120 && !prefersReducedMotion) {
          hitStopFrames = Math.max(hitStopFrames, postMph >= 156 ? 2 : 1);
          spawnShockwave(contactX, contactZ, "#ffffff", 2.9 + impactNorm * 1.4, 15);
          triggerShake(0.16 + impactNorm * 0.18, 0.18);
        } else if (impactNorm > 0.48) {
          triggerShake(0.12 * impactNorm, 0.11);
        }
      }
      return true;
    }

    function stepPhysics(dt) {
      // 1. Update player striker with exact velocity + acceleration tracking (clamped for fair explosive flicks)
      player.prevX = player.x;
      player.prevZ = player.z;
      const prevVx = player.vx;
      const prevVz = player.vz;

      const follow = 1 - Math.exp(-dt * 38);
      let desiredX = player.x + (player.targetX - player.x) * follow;
      let desiredZ = player.z + (player.targetZ - player.z) * follow;

      let rawVx = (desiredX - player.prevX) / Math.max(dt, 0.0005);
      let rawVz = (desiredZ - player.prevZ) / Math.max(dt, 0.0005);
      const rawSpd = Math.hypot(rawVx, rawVz);
      if (rawSpd > MAX_STRIKER_SPEED) {
        const s = MAX_STRIKER_SPEED / rawSpd;
        rawVx *= s;
        rawVz *= s;
        desiredX = player.prevX + rawVx * dt;
        desiredZ = player.prevZ + rawVz * dt;
      }

      player.x = clamp(desiredX, -HALF_W + STRIKER_R, HALF_W - STRIKER_R);
      player.z = clamp(desiredZ, STRIKER_R + 0.08, HALF_L - STRIKER_R);
      player.vx = (player.x - player.prevX) / Math.max(dt, 0.0005);
      player.vz = (player.z - player.prevZ) / Math.max(dt, 0.0005);
      player.ax = (player.vx - prevVx) / Math.max(dt, 0.001);
      player.az = (player.vz - prevVz) / Math.max(dt, 0.001);

      // 2. Update predictive AI striker
      updateAiStriker(dt);

      // 3. Run 10 fixed sub-steps with swept checks, Magnus spin curve, wall restitution & corner anti-stall
      const subDt = dt / SUBSTEPS;
      const innerX = HALF_W - CORNER_R;
      const innerZ = HALF_L - CORNER_R;
      let wallSoundPlayedThisFrame = false;

      for (let s = 0; s < SUBSTEPS; s++) {
        const prevPuckX = puck.x;
        const prevPuckZ = puck.z;
        const subFrac = (s + 1) / SUBSTEPS;

        // Magnus aerodynamic curve perpendicular to velocity
        const magnusX = -puck.vz * puck.spin * 0.34;
        const magnusZ = puck.vx * puck.spin * 0.34;
        puck.vx += magnusX * subDt;
        puck.vz += magnusZ * subDt;
        puck.spin *= Math.pow(0.82, subDt);

        // Low-friction air-cushion glide
        const airDrag = Math.pow(0.989, subDt * 60);
        puck.vx *= airDrag;
        puck.vz *= airDrag;

        puck.x += puck.vx * subDt;
        puck.z += puck.vz * subDt;
        puck.angle += puck.spin * subDt * 5.2;

        // Beveled corner arc collisions
        if (Math.abs(puck.x) > innerX && Math.abs(puck.z) > innerZ) {
          const cx = Math.sign(puck.x) * innerX;
          const cz = Math.sign(puck.z) * innerZ;
          const cdx = puck.x - cx;
          const cdz = puck.z - cz;
          const cdist = Math.hypot(cdx, cdz);
          const maxR = CORNER_R - PUCK_R;
          if (cdist > maxR && cdist > 0) {
            const nx = -cdx / cdist;
            const nz = -cdz / cdist;
            puck.x = cx - nx * maxR;
            puck.z = cz - nz * maxR;
            const vn = puck.vx * nx + puck.vz * nz;
            if (vn < 0) {
              const cornerRest = 0.95;
              puck.vx -= (1 + cornerRest) * vn * nx;
              puck.vz -= (1 + cornerRest) * vn * nz;
              // Slight corner-kick inward bias so slow pucks deflect out cleanly
              puck.vx += nx * 0.35;
              puck.vz += nz * 0.35;
              puck.spin *= 0.85;
              if (!wallSoundPlayedThisFrame) {
                wallSoundPlayedThisFrame = true;
                const imp = clamp(Math.abs(vn) / 24, 0.08, 1);
                playSfx("corner", imp);
                const col = puck.z >= 0 ? "#22d3ee" : "#f472b6";
                spawnSparks(puck.x - nx * PUCK_R, puck.z - nz * PUCK_R, col, 10, 0.8, puck.vx, puck.vz);
                spawnRailWave(puck.x, puck.z, col, imp);
              }
            }
          }
        } else {
          // Left & Right neon rails
          if (puck.x < -HALF_W + PUCK_R) {
            puck.x = -HALF_W + PUCK_R;
            const imp = clamp(Math.abs(puck.vx) / 24, 0.08, 1);
            puck.vx = Math.abs(puck.vx) * 0.95;
            puck.vz += puck.spin * 0.22;
            if (!wallSoundPlayedThisFrame) {
              wallSoundPlayedThisFrame = true;
              const col = puck.z >= 0 ? "#22d3ee" : "#f472b6";
              playSfx("wall", imp);
              spawnSparks(-HALF_W, puck.z, col, 9, 0.75, puck.vx, puck.vz);
              spawnRailWave(-HALF_W, puck.z, col, imp);
            }
          } else if (puck.x > HALF_W - PUCK_R) {
            puck.x = HALF_W - PUCK_R;
            const imp = clamp(Math.abs(puck.vx) / 24, 0.08, 1);
            puck.vx = -Math.abs(puck.vx) * 0.95;
            puck.vz -= puck.spin * 0.22;
            if (!wallSoundPlayedThisFrame) {
              wallSoundPlayedThisFrame = true;
              const col = puck.z >= 0 ? "#22d3ee" : "#f472b6";
              playSfx("wall", imp);
              spawnSparks(HALF_W, puck.z, col, 9, 0.75, puck.vx, puck.vz);
              spawnRailWave(HALF_W, puck.z, col, imp);
            }
          }

          // Top & Bottom end rails vs Recessed Goal Pockets
          const inGoalMouth = Math.abs(puck.x) < HALF_GOAL - PUCK_R * 0.28;
          if (!inGoalMouth) {
            // Post corner edge deflection if grazing exact goal post lip
            if (Math.abs(Math.abs(puck.x) - HALF_GOAL) < PUCK_R && Math.abs(puck.z) > HALF_L - PUCK_R) {
              const postX = Math.sign(puck.x) * HALF_GOAL;
              const postZ = Math.sign(puck.z) * HALF_L;
              const pdx = puck.x - postX;
              const pdz = puck.z - postZ;
              const pdist = Math.hypot(pdx, pdz);
              if (pdist < PUCK_R && pdist > 1e-4) {
                const pnx = pdx / pdist;
                const pnz = pdz / pdist;
                puck.x = postX + pnx * (PUCK_R + 0.005);
                puck.z = postZ + pnz * (PUCK_R + 0.005);
                const pvn = puck.vx * pnx + puck.vz * pnz;
                if (pvn < 0) {
                  puck.vx -= 1.92 * pvn * pnx;
                  puck.vz -= 1.92 * pvn * pnz;
                  if (!wallSoundPlayedThisFrame) {
                    wallSoundPlayedThisFrame = true;
                    playSfx("corner", clamp(Math.abs(pvn) / 22, 0.15, 1));
                    spawnSparks(postX, postZ, "#ffffff", 14, 0.95, puck.vx, puck.vz);
                  }
                }
              }
            } else if (puck.z < -HALF_L + PUCK_R) {
              puck.z = -HALF_L + PUCK_R;
              const imp = clamp(Math.abs(puck.vz) / 24, 0.08, 1);
              puck.vz = Math.abs(puck.vz) * 0.95;
              if (!wallSoundPlayedThisFrame) {
                wallSoundPlayedThisFrame = true;
                playSfx("wall", imp);
                spawnSparks(puck.x, -HALF_L, "#f472b6", 9, 0.75, puck.vx, puck.vz);
                spawnRailWave(puck.x, -HALF_L, "#f472b6", imp);
              }
            } else if (puck.z > HALF_L - PUCK_R) {
              puck.z = HALF_L - PUCK_R;
              const imp = clamp(Math.abs(puck.vz) / 24, 0.08, 1);
              puck.vz = -Math.abs(puck.vz) * 0.95;
              if (!wallSoundPlayedThisFrame) {
                wallSoundPlayedThisFrame = true;
                playSfx("wall", imp);
                spawnSparks(puck.x, HALF_L, "#22d3ee", 9, 0.75, puck.vx, puck.vz);
                spawnRailWave(puck.x, HALF_L, "#22d3ee", imp);
              }
            }
          } else {
            // Goal line crossed!
            if (puck.z < -HALF_L - PUCK_R * 0.38) {
              handleGoalScored("player");
              return;
            }
            if (puck.z > HALF_L + PUCK_R * 0.38) {
              handleGoalScored("ai");
              return;
            }
          }
        }

        resolveSweptStrikerCollision(player, subFrac, prevPuckX, prevPuckZ, "#22d3ee", true);
        resolveSweptStrikerCollision(ai, subFrac, prevPuckX, prevPuckZ, "#f472b6", false);
      }

      // Dead-corner anti-stall air-jet kick so puck never traps permanently
      const nearBoundary = Math.abs(puck.x) > HALF_W - 1.35 || Math.abs(puck.z) > HALF_L - 1.35;
      if (nearBoundary && Math.hypot(puck.vx, puck.vz) < 1.35) {
        cornerStallTimer += dt;
        if (cornerStallTimer > 0.34) {
          const toCenterLen = Math.hypot(-puck.x, -puck.z) || 1;
          puck.vx += (-puck.x / toCenterLen) * 3.8;
          puck.vz += (-puck.z / toCenterLen) * 3.8;
          cornerStallTimer = 0;
          spawnShockwave(puck.x, puck.z, "#a78bfa", 1.1, 8);
        }
      } else {
        cornerStallTimer = 0;
      }

      // Record high-resolution ribbon trail sample
      if (
        puckTrail.length === 0 ||
        Math.hypot(puck.x - puckTrail[0].x, puck.z - puckTrail[0].z) > 0.045
      ) {
        puckTrail.unshift({ x: puck.x, z: puck.z });
        if (puckTrail.length > TRAIL_LEN) puckTrail.pop();
      } else if (puckTrail.length > 0) {
        puckTrail[0].x = puck.x;
        puckTrail[0].z = puck.z;
      }
    }

    function updateFx(dt) {
      player.pulse = Math.max(0, player.pulse - dt * 3.2);
      ai.pulse = Math.max(0, ai.pulse - dt * 3.2);
      if (railStrobeTimer > 0) railStrobeTimer = Math.max(0, railStrobeTimer - dt);

      // Update directional sparks with real wall-bounce physics & gravity
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * dt;
        sp.y = Math.max(0.03, sp.y + sp.vy * dt);
        sp.vy -= 9.5 * dt;
        if (sp.y <= 0.035 && sp.vy < 0) sp.vy *= -0.45;
        sp.z += sp.vz * dt;

        // Bounce sparks off table rails!
        if (sp.x < -HALF_W + 0.08) {
          sp.x = -HALF_W + 0.08;
          sp.vx = Math.abs(sp.vx) * 0.72;
        } else if (sp.x > HALF_W - 0.08) {
          sp.x = HALF_W - 0.08;
          sp.vx = -Math.abs(sp.vx) * 0.72;
        }
        if (sp.z < -HALF_L + 0.08 && Math.abs(sp.x) > HALF_GOAL) {
          sp.z = -HALF_L + 0.08;
          sp.vz = Math.abs(sp.vz) * 0.72;
        } else if (sp.z > HALF_L - 0.08 && Math.abs(sp.x) > HALF_GOAL) {
          sp.z = HALF_L - 0.08;
          sp.vz = -Math.abs(sp.vz) * 0.72;
        }

        sp.life -= sp.decay * dt;
        if (sp.life <= 0) sparks.splice(i, 1);
      }

      // Expanding 3D ice shockwaves
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += (sw.maxR - sw.r) * Math.min(1, dt * sw.speed);
        sw.life -= dt * 2.5;
        if (sw.life <= 0) shockwaves.splice(i, 1);
      }

      // Traveling rail flash waves along side walls
      for (let i = railWaves.length - 1; i >= 0; i--) {
        const rw = railWaves[i];
        rw.z += rw.vz * dt;
        rw.life -= dt * 2.2;
        if (rw.life <= 0 || Math.abs(rw.z) > HALF_L - CORNER_R * 0.4) {
          railWaves.splice(i, 1);
        }
      }

      if (shakeTime > 0) {
        shakeTime = Math.max(0, shakeTime - dt);
        if (shakeTime === 0) shakeIntensity = 0;
      }
    }

    function updateRibbonGeometry(spdNorm) {
      if (!ribbonGeo || !ribbonMesh) return;
      const n = puckTrail.length;
      if (n < 2) {
        ribbonMesh.visible = false;
        return;
      }
      ribbonMesh.visible = true;
      const baseHalfW = PUCK_R * (0.58 + spdNorm * 0.42);

      for (let i = 0; i < TRAIL_LEN; i++) {
        const idx = Math.min(i, n - 1);
        const pt = puckTrail[idx];
        const prev = puckTrail[Math.max(0, idx - 1)];
        const next = puckTrail[Math.min(n - 1, idx + 1)];
        let tx = prev.x - next.x;
        let tz = prev.z - next.z;
        const tLen = Math.hypot(tx, tz) || 1;
        tx /= tLen;
        tz /= tLen;
        const nx = -tz;
        const nz = tx;

        const progress = i >= n ? 1 : i / Math.max(1, n - 1);
        const fade = i >= n ? 0 : Math.pow(1 - progress, 1.35);
        const w = baseHalfW * fade;

        const v0 = i * 6;
        ribbonPositions[v0] = pt.x - nx * w;
        ribbonPositions[v0 + 1] = 0.042;
        ribbonPositions[v0 + 2] = pt.z - nz * w;

        ribbonPositions[v0 + 3] = pt.x + nx * w;
        ribbonPositions[v0 + 4] = 0.042;
        ribbonPositions[v0 + 5] = pt.z + nz * w;

        // Blend from hot ice-white/cyan at high MPH to deep violet-cyan tail
        const intensity = fade * (0.32 + spdNorm * 0.68);
        const rCol = (0.14 + spdNorm * 0.45 * (1 - progress)) * intensity;
        const gCol = (0.85 + 0.15 * (1 - progress)) * intensity;
        const bCol = 1.0 * intensity;

        ribbonColors[v0] = rCol;
        ribbonColors[v0 + 1] = gCol;
        ribbonColors[v0 + 2] = bCol;
        ribbonColors[v0 + 3] = rCol;
        ribbonColors[v0 + 4] = gCol;
        ribbonColors[v0 + 5] = bCol;
      }

      ribbonGeo.attributes.position.needsUpdate = true;
      ribbonGeo.attributes.color.needsUpdate = true;
    }

    function render3D(dt) {
      if (!renderer || !scene || !camera) return;

      // Position & subtle velocity-lean on strikers
      playerMesh.position.set(player.x, 0, player.z);
      playerMesh.rotation.z = clamp(-player.vx * 0.0045, -0.11, 0.11);
      playerMesh.rotation.x = clamp(player.vz * 0.0045, -0.11, 0.11);

      aiMesh.position.set(ai.x, 0, ai.z);
      aiMesh.rotation.z = clamp(-ai.vx * 0.0045, -0.11, 0.11);
      aiMesh.rotation.x = clamp(ai.vz * 0.0045, -0.11, 0.11);

      // Core light pulse on strikers
      const idlePulse = 1.2 + Math.sin(clockTime * 4.8) * 0.28;
      if (playerCoreMat) playerCoreMat.emissiveIntensity = idlePulse + player.pulse * 1.4;
      if (aiCoreMat) aiCoreMat.emissiveIntensity = idlePulse + ai.pulse * 1.4;

      // Puck position, spinning core rotor, and speed-stretched motion-blur glow
      const puckSpeed = Math.hypot(puck.vx, puck.vz);
      const spdNorm = clamp(puckSpeed / 34, 0, 1);
      puckMesh.position.set(puck.x, puck.y, puck.z);
      if (puckRotor) puckRotor.rotation.y = puck.angle;
      if (puckCoreMat) puckCoreMat.emissiveIntensity = 1.45 + spdNorm * 1.4;
      if (puckBlurMesh) {
        if (puckSpeed > 0.35) {
          puckBlurMesh.rotation.z = -Math.atan2(puck.vz, puck.vx) + Math.PI / 2;
        }
        puckBlurMesh.scale.set(1 - spdNorm * 0.16, 1 + spdNorm * 1.85, 1);
        puckBlurMesh.material.opacity = 0.34 + spdNorm * 0.56;
      }

      // Sync real-time moving point lights!
      if (puckLight) {
        puckLight.position.set(puck.x, puck.y + 0.48, puck.z);
        puckLight.intensity = 2.4 + spdNorm * 2.2;
      }
      if (playerLight) {
        playerLight.position.set(player.x, 0.82, player.z);
        playerLight.intensity = 2.0 + player.pulse * 1.5;
      }
      if (aiLight) {
        aiLight.position.set(ai.x, 0.82, ai.z);
        aiLight.intensity = 2.0 + ai.pulse * 1.5;
      }

      // Rail neon strobe sweep & goal pocket flare
      if (railMatCyan && railMatMag) {
        if (railStrobeTimer > 0) {
          const strobe = 1.4 + Math.abs(Math.sin(clockTime * 28)) * 1.9;
          railMatCyan.emissiveIntensity = railStrobeColor === 0x22d3ee ? strobe : 1.1;
          railMatMag.emissiveIntensity = railStrobeColor === 0xf472b6 ? strobe : 1.1;
          if (playerPocketGlowMat) playerPocketGlowMat.emissiveIntensity = railStrobeColor === 0xf472b6 ? 3.2 : 1.5;
          if (aiPocketGlowMat) aiPocketGlowMat.emissiveIntensity = railStrobeColor === 0x22d3ee ? 3.2 : 1.5;
        } else {
          railMatCyan.emissiveIntensity = 1.42;
          railMatMag.emissiveIntensity = 1.42;
          if (playerPocketGlowMat) playerPocketGlowMat.emissiveIntensity = 1.5;
          if (aiPocketGlowMat) aiPocketGlowMat.emissiveIntensity = 1.5;
        }
      }

      // Arena floor pulse & floating dust motes
      if (floorGridMat) {
        floorGridMat.opacity = 0.34 + Math.sin(clockTime * 2.1) * 0.1 + (railStrobeTimer > 0 ? 0.18 : 0);
      }
      if (dustPoints && dustBasePositions && !prefersReducedMotion) {
        const posArr = dustPoints.geometry.attributes.position.array;
        const count = dustBasePositions.length / 4;
        for (let i = 0; i < count; i++) {
          const ph = dustBasePositions[i * 4 + 3];
          posArr[i * 3] = dustBasePositions[i * 4] + Math.sin(clockTime * 0.6 + ph) * 0.35;
          posArr[i * 3 + 1] = dustBasePositions[i * 4 + 1] + Math.cos(clockTime * 0.8 + ph) * 0.28;
          posArr[i * 3 + 2] = dustBasePositions[i * 4 + 2] + Math.sin(clockTime * 0.5 + ph * 1.3) * 0.35;
        }
        dustPoints.geometry.attributes.position.needsUpdate = true;
      }

      // Damped harmonic camera shake + slow-mo goal zoom
      const targetZoom = state === "goalcelebrate" && !prefersReducedMotion ? 1 : 0;
      goalZoomAmount += (targetZoom - goalZoomAmount) * Math.min(1, dt * 6.5);

      let camX = baseCamPos.x + puck.x * 0.14 * goalZoomAmount;
      let camY = baseCamPos.y - 2.1 * goalZoomAmount;
      let camZ = baseCamPos.z + (goalZoomTargetZ * 0.22 - 1.6) * goalZoomAmount;

      if (shakeTime > 0 && !prefersReducedMotion) {
        const decay = shakeTime / shakeDuration;
        const wave = clockTime * 54 + shakeSeed;
        camX += Math.sin(wave) * shakeIntensity * decay;
        camY += Math.cos(wave * 1.3) * shakeIntensity * 0.55 * decay;
        camZ += Math.sin(wave * 0.85) * shakeIntensity * 0.75 * decay;
      }
      camera.position.set(camX, camY, camZ);

      const lookTargetZ = 0.35 + goalZoomTargetZ * 0.65 * goalZoomAmount;
      camLookCurrent.x += (puck.x * 0.28 * goalZoomAmount - camLookCurrent.x) * Math.min(1, dt * 8);
      camLookCurrent.z += (lookTargetZ - camLookCurrent.z) * Math.min(1, dt * 8);
      camera.lookAt(camLookCurrent.x, 0, camLookCurrent.z);

      // Update continuous light ribbon trail
      updateRibbonGeometry(spdNorm);

      // Sync directional 3D spark meshes
      while (sparkMeshes.length < sparks.length) {
        const m = new THREE.Mesh(sparkGeo, sparkBaseMat.clone());
        scene.add(m);
        sparkMeshes.push(m);
      }
      for (let i = 0; i < sparkMeshes.length; i++) {
        const m = sparkMeshes[i];
        const sp = sparks[i];
        if (!sp) {
          m.visible = false;
          continue;
        }
        m.visible = true;
        m.position.set(sp.x, sp.y, sp.z);
        m.rotation.y = Math.atan2(sp.vx, sp.vz);
        m.scale.set(1, 1, 0.7 + sp.life * 1.5);
        m.material.color.set(sp.color);
        m.material.opacity = clamp(sp.life, 0, 1);
      }

      // Sync expanding 3D shockwave rings
      while (ringMeshes.length < shockwaves.length) {
        const r = new THREE.Mesh(
          new THREE.RingGeometry(0.88, 1.0, 40),
          new THREE.MeshBasicMaterial({
            color: 0x22d3ee,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.75,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        r.rotation.x = -Math.PI / 2;
        r.position.y = 0.032;
        scene.add(r);
        ringMeshes.push(r);
      }
      for (let i = 0; i < ringMeshes.length; i++) {
        const m = ringMeshes[i];
        const sw = shockwaves[i];
        if (!sw) {
          m.visible = false;
          continue;
        }
        m.visible = true;
        m.position.set(sw.x, 0.032, sw.z);
        m.scale.setScalar(sw.r);
        m.material.color.set(sw.color);
        m.material.opacity = clamp(sw.life * 0.82, 0, 1);
      }

      // Sync traveling rail flash wave meshes
      while (railWaveMeshes.length < railWaves.length) {
        const rwMesh = new THREE.Mesh(
          railWaveGeo,
          new THREE.MeshBasicMaterial({
            color: 0x22d3ee,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        scene.add(rwMesh);
        railWaveMeshes.push(rwMesh);
      }
      for (let i = 0; i < railWaveMeshes.length; i++) {
        const m = railWaveMeshes[i];
        const rw = railWaves[i];
        if (!rw) {
          m.visible = false;
          continue;
        }
        m.visible = true;
        m.position.set(rw.side * (HALF_W + 0.06), 0.22, rw.z);
        m.scale.set(1, 1, 0.65 + (1 - rw.life) * 1.3);
        m.material.color.set(rw.color);
        m.material.opacity = clamp(rw.life * 0.85, 0, 1);
      }

      renderer.render(scene, camera);
    }

    /* ==================== UPGRADED 2D CANVAS FALLBACK ==================== */
    function render2D() {
      const w = canvas2d.clientWidth || 640;
      const h = canvas2d.clientHeight || 420;
      ctx2d.clearRect(0, 0, w, h);

      const pad = 18;
      const scale = Math.min((w - pad * 2) / (HALF_W * 2), (h - pad * 2) / (HALF_L * 2));
      const ox = w / 2;
      const oy = h / 2;
      const toX = (x) => ox + x * scale;
      const toY = (z) => oy + z * scale;

      ctx2d.save();
      if (shakeTime > 0 && !prefersReducedMotion) {
        const decay = shakeTime / shakeDuration;
        ctx2d.translate(
          Math.sin(clockTime * 50) * shakeIntensity * 22 * decay,
          Math.cos(clockTime * 62) * shakeIntensity * 22 * decay
        );
      }

      const tw = HALF_W * 2 * scale;
      const th = HALF_L * 2 * scale;
      const cr = CORNER_R * scale;

      // Brushed outer chassis + smoked glass surface
      ctx2d.fillStyle = "#1e2230";
      ctx2d.beginPath();
      ctx2d.roundRect(ox - tw / 2 - 8, oy - th / 2 - 8, tw + 16, th + 16, cr + 6);
      ctx2d.fill();

      ctx2d.fillStyle = "#080618";
      ctx2d.beginPath();
      ctx2d.roundRect(ox - tw / 2, oy - th / 2, tw, th, cr);
      ctx2d.fill();

      // Airflow micro-holes
      ctx2d.fillStyle = "rgba(103, 232, 249, 0.12)";
      for (let gx = -HALF_W + 0.8; gx < HALF_W; gx += 0.9) {
        for (let gz = -HALF_L + 0.8; gz < HALF_L; gz += 0.9) {
          ctx2d.fillRect(toX(gx) - 1, toY(gz) - 1, 2, 2);
        }
      }

      // Neon rails (Magenta top half, Cyan bottom half)
      ctx2d.lineWidth = 3.5;
      ctx2d.strokeStyle = "#f472b6";
      ctx2d.beginPath();
      ctx2d.roundRect(ox - tw / 2, oy - th / 2, tw, th, cr);
      ctx2d.stroke();

      // Center line & circle
      ctx2d.strokeStyle = "rgba(168, 85, 247, 0.65)";
      ctx2d.lineWidth = 2;
      ctx2d.beginPath();
      ctx2d.moveTo(ox - tw / 2, oy);
      ctx2d.lineTo(ox + tw / 2, oy);
      ctx2d.stroke();
      ctx2d.beginPath();
      ctx2d.arc(ox, oy, 1.5 * scale, 0, Math.PI * 2);
      ctx2d.stroke();

      // Goal pockets
      ctx2d.lineWidth = 5;
      ctx2d.strokeStyle = "#f472b6";
      ctx2d.beginPath();
      ctx2d.moveTo(toX(-HALF_GOAL), toY(-HALF_L));
      ctx2d.lineTo(toX(HALF_GOAL), toY(-HALF_L));
      ctx2d.stroke();

      ctx2d.strokeStyle = "#22d3ee";
      ctx2d.beginPath();
      ctx2d.moveTo(toX(-HALF_GOAL), toY(HALF_L));
      ctx2d.lineTo(toX(HALF_GOAL), toY(HALF_L));
      ctx2d.stroke();

      // Rail flash waves
      railWaves.forEach((rw) => {
        ctx2d.strokeStyle = rw.color;
        ctx2d.globalAlpha = clamp(rw.life, 0, 1);
        ctx2d.lineWidth = 5;
        ctx2d.beginPath();
        const rx = toX(rw.side * HALF_W);
        ctx2d.moveTo(rx, toY(rw.z - 0.55));
        ctx2d.lineTo(rx, toY(rw.z + 0.55));
        ctx2d.stroke();
      });
      ctx2d.globalAlpha = 1;

      // Speed-scaled puck ribbon trail
      for (let i = 1; i < puckTrail.length; i++) {
        const a = 1 - i / puckTrail.length;
        ctx2d.strokeStyle = `rgba(34, 211, 238, ${(a * 0.62).toFixed(3)})`;
        ctx2d.lineWidth = PUCK_R * 1.7 * scale * a;
        ctx2d.lineCap = "round";
        ctx2d.beginPath();
        ctx2d.moveTo(toX(puckTrail[i - 1].x), toY(puckTrail[i - 1].z));
        ctx2d.lineTo(toX(puckTrail[i].x), toY(puckTrail[i].z));
        ctx2d.stroke();
      }

      // Shockwaves & Sparks
      shockwaves.forEach((sw) => {
        ctx2d.strokeStyle = sw.color;
        ctx2d.globalAlpha = clamp(sw.life * 0.72, 0, 1);
        ctx2d.lineWidth = 2.2;
        ctx2d.beginPath();
        ctx2d.arc(toX(sw.x), toY(sw.z), sw.r * scale, 0, Math.PI * 2);
        ctx2d.stroke();
      });
      sparks.forEach((sp) => {
        ctx2d.fillStyle = sp.color;
        ctx2d.globalAlpha = clamp(sp.life, 0, 1);
        ctx2d.beginPath();
        ctx2d.arc(toX(sp.x), toY(sp.z), 2.8, 0, Math.PI * 2);
        ctx2d.fill();
      });
      ctx2d.globalAlpha = 1;

      // Multi-ring Strikers & Spinning Puck
      const drawDetailedStriker2D = (x, z, outerCol, coreCol) => {
        const px = toX(x);
        const py = toY(z);
        const r = STRIKER_R * scale;
        ctx2d.shadowColor = outerCol;
        ctx2d.shadowBlur = 16;
        ctx2d.fillStyle = "#151824";
        ctx2d.beginPath();
        ctx2d.arc(px, py, r, 0, Math.PI * 2);
        ctx2d.fill();
        ctx2d.shadowBlur = 0;

        ctx2d.fillStyle = outerCol;
        ctx2d.beginPath();
        ctx2d.arc(px, py, r * 0.84, 0, Math.PI * 2);
        ctx2d.fill();

        ctx2d.strokeStyle = "#ffffff";
        ctx2d.lineWidth = 2;
        ctx2d.beginPath();
        ctx2d.arc(px, py, r * 0.56, 0, Math.PI * 2);
        ctx2d.stroke();

        ctx2d.fillStyle = coreCol;
        ctx2d.beginPath();
        ctx2d.arc(px, py, r * 0.34, 0, Math.PI * 2);
        ctx2d.fill();
      };

      drawDetailedStriker2D(ai.x, ai.z, "#f472b6", "#fce7f3");
      drawDetailedStriker2D(player.x, player.z, "#22d3ee", "#e0f2fe");

      // Layered Puck
      const pkX = toX(puck.x);
      const pkY = toY(puck.z);
      const pkR = PUCK_R * scale * (1 + (puck.y - 0.09) * 0.25);
      ctx2d.shadowColor = "#22d3ee";
      ctx2d.shadowBlur = 18;
      ctx2d.fillStyle = "#94a3b8";
      ctx2d.beginPath();
      ctx2d.arc(pkX, pkY, pkR, 0, Math.PI * 2);
      ctx2d.fill();
      ctx2d.shadowBlur = 0;

      ctx2d.fillStyle = "#090d1a";
      ctx2d.beginPath();
      ctx2d.arc(pkX, pkY, pkR * 0.78, 0, Math.PI * 2);
      ctx2d.fill();

      ctx2d.strokeStyle = "#67e8f9";
      ctx2d.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const a0 = puck.angle + (i * Math.PI * 2) / 3;
        ctx2d.beginPath();
        ctx2d.arc(pkX, pkY, pkR * 0.52, a0, a0 + 1.0);
        ctx2d.stroke();
      }

      ctx2d.restore();
    }

    /* ==================== MAIN 60 FPS GAME LOOP ==================== */
    function loop(ts) {
      if (!isGameInView && state !== "running" && state !== "goalcelebrate" && state !== "puckdrop") {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(loop);

      const dt = Math.min((ts - lastTs) / 1000, 0.033) || 0.016;
      lastTs = ts;
      clockTime += dt;

      if (hitStopFrames > 0) {
        // 1–2 frame micro hit-stop on >120 MPH power smashes: freeze puck/strikers briefly while rendering glow/sparks
        hitStopFrames--;
        updateFx(dt * 0.35);
      } else if (state === "running") {
        stepPhysics(dt);
        syncHud();
        updateFx(dt);
      } else if (state === "goalcelebrate") {
        // Slow-mo puck entry glide inside the recessed goal pocket
        const slowDt = dt * 0.22;
        puck.x = clamp(puck.x + puck.vx * slowDt, -HALF_GOAL + PUCK_R, HALF_GOAL - PUCK_R);
        puck.z = clamp(puck.z + puck.vz * slowDt, -HALF_L - 0.52, HALF_L + 0.52);
        puck.vx *= 0.92;
        puck.vz *= 0.92;
        updateFx(dt);
        stateTimer -= dt;
        if (stateTimer <= 0) {
          preparePuckDrop(nextServeToPlayer, true);
          if (prefersReducedMotion) {
            puck.y = 0.09;
            state = "running";
          } else {
            state = "puckdrop";
            stateTimer = 0.42;
          }
        }
      } else if (state === "puckdrop") {
        // Clean kickoff puck drop-in animation with air-cushion bounce
        player.prevX = player.x;
        player.prevZ = player.z;
        const follow = 1 - Math.exp(-dt * 24);
        player.x += (player.targetX - player.x) * follow;
        player.z += (player.targetZ - player.z) * follow;

        puck.vy -= 26 * dt;
        puck.y += puck.vy * dt;
        if (puck.y <= 0.09) {
          puck.y = 0.09;
          if (Math.abs(puck.vy) > 1.8) {
            puck.vy = -puck.vy * 0.32;
            playSfx("drop", 0.6);
            spawnShockwave(puck.x, puck.z, "#67e8f9", 1.5, 11);
          } else {
            puck.vy = 0;
          }
        }
        updateFx(dt);
        stateTimer -= dt;
        if (stateTimer <= 0) {
          puck.y = 0.09;
          puck.vy = 0;
          state = "running";
        }
      } else {
        updateFx(dt);
      }

      if (mode === "3d") render3D(dt);
      else if (mode === "2d") render2D();
    }

    startBtn.addEventListener("click", startMatch);
    restartBtn.addEventListener("click", startMatch);

    sfxBtn.addEventListener("click", () => {
      sfxMuted = !sfxMuted;
      sfxBtn.textContent = sfxMuted ? "🔇 SFX: Muted" : "🔊 SFX: On";
      sfxBtn.setAttribute("aria-pressed", String(sfxMuted));
      if (sfxMuted && audioCtx && audioCtx.state === "running") {
        audioCtx.suspend().catch(() => {});
      }
    });

    diffBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        difficulty = btn.dataset.difficulty;
        diffBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      });
    });

    syncHud();
    ensureThree();

    return {
      onEnter() {
        isGameInView = true;
        ensureEngine().then(() => {
          handleResize();
          lastTs = performance.now();
          if (!rafId) rafId = requestAnimationFrame(loop);
        });
      },
      onLeave() {
        isGameInView = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      },
    };
  })();

  /* ==================== SCROLL-SPY & SCROLL-DRIVEN 60 FPS FX ==================== */
  /* ==================== SCROLL-SPY ==================== */
  let scrollFxRaf = null;

  function updateScrollEffects() {
    scrollFxRaf = null;
    const vh = window.innerHeight || 800;

    // Scroll-spy: highlight the section nearest the upper reading band
    if (!isProgrammaticScroll && navSections.length > 0) {
      const probeY = Math.min(220, vh * 0.28);
      let currentId = navSections[0].dataset.section;
      for (const sec of navSections) {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= probeY) {
          currentId = sec.dataset.section;
        }
      }
      if (window.scrollY < 40) currentId = "overview";
      setActiveNavOnly(currentId, false);
    }
  }

  function requestScrollEffects() {
    if (!scrollFxRaf) {
      scrollFxRaf = requestAnimationFrame(updateScrollEffects);
    }
  }

  window.addEventListener("scroll", requestScrollEffects, { passive: true });
  window.addEventListener("resize", requestScrollEffects, { passive: true });

  // Activate 3D Game engine only when #section-game is near/in viewport
  const gameSectionEl = $("#section-game");
  if (gameSectionEl && "IntersectionObserver" in window) {
    const gameObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) gameController.onEnter();
          else gameController.onLeave();
        });
      },
      { rootMargin: "120px 0px" }
    );
    gameObserver.observe(gameSectionEl);
  }

  /* ==================== GLOBAL KEYBOARD ESCAPE ==================== */
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!$("#event-modal").hidden) closeEventModal();
      if (!$("#lightbox-modal").hidden) closeLightbox();
    }
  });

  /* ==================== SLIDING LIQUID GLASS INDICATOR FOR PILL TRACKS ==================== */
  function initLiquidPillSliders() {
    $$(".filter-pills").forEach((track) => {
      const pills = Array.from(track.querySelectorAll(".pill"));
      if (pills.length < 2) return;

      const slider = document.createElement("span");
      slider.className = "lg-pill-slider";
      slider.setAttribute("aria-hidden", "true");
      track.prepend(slider);
      track.classList.add("has-pill-slider");

      const syncSlider = (instant = false) => {
        const active = track.querySelector(".pill.is-active") || pills[0];
        if (!active || active.offsetWidth === 0) {
          slider.style.opacity = "0";
          return;
        }
        if (instant) slider.style.transition = "none";
        slider.style.opacity = "1";
        slider.style.width = `${active.offsetWidth}px`;
        slider.style.height = `${active.offsetHeight}px`;
        slider.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
        if (instant) {
          // Force reflow before restoring spring transition
          void slider.offsetWidth;
          slider.style.transition = "";
        }
      };

      pills.forEach((pill) => {
        pill.addEventListener("click", () => {
          requestAnimationFrame(() => syncSlider(false));
        });
      });

      if ("MutationObserver" in window) {
        new MutationObserver(() => syncSlider(false)).observe(track, {
          subtree: true,
          attributes: true,
          attributeFilter: ["class"],
        });
      }

      if ("ResizeObserver" in window) {
        new ResizeObserver(() => syncSlider(true)).observe(track);
      } else {
        window.addEventListener("resize", () => syncSlider(true), { passive: true });
      }

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => syncSlider(true));
      }

      requestAnimationFrame(() => syncSlider(true));
    });
  }

  /* ==================== INIT ==================== */
  $("#footer-year").textContent = String(new Date().getFullYear());
  window.addEventListener("resize", resizeMoodCanvas);
  resizeMoodCanvas();
  requestAnimationFrame(renderMoodCanvas);

  applyMood(moodMode);
  renderCalendar();
  renderSports("all");
  initLiquidPillSliders();
  fetchRiyadhWeather();
  triggerReveals(document);
  requestScrollEffects();

  const initialHash = location.hash.replace("#", "");
  if (initialHash && initialHash !== "overview") {
    switchSection(initialHash, { scroll: true });
  } else {
    setActiveNavOnly("overview", false);
  }
})();
