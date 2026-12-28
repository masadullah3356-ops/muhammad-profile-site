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

  let currentMood = "night";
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
    moodMode = newMode;
    safeStorageSet(STORAGE_KEYS.moodMode, moodMode);
    currentMood = moodMode === "auto" ? detectedMood : moodMode;
    document.body.dataset.mood = currentMood;
    document.body.dataset.moodMode = moodMode;

    const meta = MOOD_META[currentMood] || MOOD_META.night;
    const modeLabel = moodMode === "auto" ? " (Auto)" : " (Preview)";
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
      statusNote.textContent = "Live data from Open-Meteo (no API key needed). Auto mood follows Riyadh.";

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
      a.className = "sports-link";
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
        gmailLink.className = "btn btn-primary btn-sm";
        gmailLink.href = gmailUrl;
        gmailLink.target = "_blank";
        gmailLink.rel = "noopener noreferrer";
        gmailLink.textContent = "Open in Gmail ↗";
        actions.appendChild(gmailLink);
      }

      if (copyPayload) {
        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = gmailUrl ? "btn btn-ghost btn-sm" : "btn btn-primary btn-sm";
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
        mailLink.className = "btn btn-ghost btn-sm";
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

  /* ==================== CYBER-STRIKER 3D (NEON AIR HOCKEY) ==================== */
  const gameController = (() => {
    // Table dimensions (world units: X = width, Z = length)
    const HALF_W = 5.0;
    const HALF_L = 8.0;
    const CORNER_R = 1.15;
    const HALF_GOAL = 1.85;
    const PUCK_R = 0.36;
    const STRIKER_R = 0.64;
    const SUBSTEPS = 6;
    const MAX_PUCK_SPEED = 32;
    const WIN_SCORE = 5;

    const DIFFICULTY_CFG = {
      normal: { maxSpeed: 7.5, reaction: 0.12, attackBias: 0.4 },
      pro: { maxSpeed: 12.2, reaction: 0.22, attackBias: 0.72 },
      insane: { maxSpeed: 17.8, reaction: 0.38, attackBias: 0.95 },
    };

    let difficulty = "normal";
    let sfxMuted = false;
    let playerScore = 0;
    let aiScore = 0;
    let streak = 0;
    let bestStreak = Number(safeStorageGet(STORAGE_KEYS.bestStreak, 0)) || 0;
    let state = "ready"; // ready | running | goalpause | gameover
    let mode = "none"; // none | loading | 3d | 2d
    let rafId = null;
    let lastTs = 0;
    let isGameInView = false;
    let goalPauseTimer = 0;
    let shakeTime = 0;
    let shakeIntensity = 0;

    // Physics state
    const puck = { x: 0, z: 0, vx: 0, vz: 0, spin: 0 };
    const player = { x: 0, z: 5.8, vx: 0, vz: 0, targetX: 0, targetZ: 5.8 };
    const ai = { x: 0, z: -6.1, vx: 0, vz: 0 };

    // Trail & FX pools
    const TRAIL_LEN = 18;
    const puckTrail = [];
    const sparks = [];
    const shockwaves = [];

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

    // Web Audio API Synthesizer
    let audioCtx = null;
    function getAudioCtx() {
      if (sfxMuted) return null;
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    }

    function playSfx(type, strength = 0.5) {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.connect(ctx.destination);

      if (type === "wall") {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(520 + strength * 240, now);
        osc.frequency.exponentialRampToValueAtTime(180, now + 0.08);
        gain.gain.setValueAtTime(Math.min(0.18, 0.05 + strength * 0.12), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        osc.connect(gain);
        osc.start(now);
        osc.stop(now + 0.09);
      } else if (type === "hit") {
        const osc = ctx.createOscillator();
        osc.type = strength > 0.65 ? "sawtooth" : "sine";
        osc.frequency.setValueAtTime(240 + strength * 320, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.13);
        gain.gain.setValueAtTime(Math.min(0.28, 0.09 + strength * 0.18), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(gain);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (type === "goal") {
        [220, 330, 440].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(freq, now + idx * 0.07);
          osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + idx * 0.07 + 0.25);
          g.gain.setValueAtTime(0.12, now + idx * 0.07);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.34);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now + idx * 0.07);
          osc.stop(now + idx * 0.07 + 0.35);
        });
      }
    }

    function updateEngineBadge() {
      if (mode === "3d") {
        engineBadge.textContent = "3D WebGL • Three.js";
        engineBadge.classList.remove("is-fallback");
      } else if (mode === "2d") {
        engineBadge.textContent = "2D Neon Fallback";
        engineBadge.classList.add("is-fallback");
      } else {
        engineBadge.textContent = "Loading Engine…";
        engineBadge.classList.remove("is-fallback");
      }
    }

    function syncHud() {
      playerScoreEl.textContent = String(playerScore);
      aiScoreEl.textContent = String(aiScore);
      streakEl.textContent = String(streak);
      bestStreakEl.textContent = String(bestStreak);
      const ovBest = $("#overview-high-score");
      if (ovBest) ovBest.textContent = String(bestStreak);
      const mph = Math.round(Math.hypot(puck.vx, puck.vz) * 3.8);
      speedEl.textContent = `${mph} MPH`;
    }

    function spawnSparks(x, z, colorHex, count = 12, speedScale = 1) {
      if (prefersReducedMotion) return;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (2.5 + Math.random() * 7.5) * speedScale;
        sparks.push({
          x,
          z,
          vx: Math.cos(ang) * spd,
          vz: Math.sin(ang) * spd,
          life: 1,
          decay: 2.2 + Math.random() * 1.8,
          color: colorHex,
        });
      }
    }

    function spawnShockwave(x, z, colorHex, maxR = 2.2) {
      if (prefersReducedMotion) return;
      shockwaves.push({
        x,
        z,
        r: 0.35,
        maxR,
        life: 1,
        color: colorHex,
      });
    }

    function triggerShake(intensity = 0.25, duration = 0.18) {
      if (prefersReducedMotion) return;
      shakeIntensity = Math.max(shakeIntensity, intensity);
      shakeTime = Math.max(shakeTime, duration);
    }

    function resetRound(serveToPlayer = true) {
      puck.x = 0;
      puck.z = serveToPlayer ? 1.8 : -1.8;
      puck.vx = (Math.random() - 0.5) * 2.2;
      puck.vz = serveToPlayer ? 2.4 : -2.4;
      puck.spin = 0;
      puckTrail.length = 0;

      player.x = 0;
      player.z = 5.8;
      player.targetX = 0;
      player.targetZ = 5.8;
      player.vx = 0;
      player.vz = 0;

      ai.x = 0;
      ai.z = -6.1;
      ai.vx = 0;
      ai.vz = 0;
    }

    // Three.js scene objects
    let renderer, scene, camera, raycaster, tablePlane;
    let playerMesh, aiMesh, puckMesh, trailMesh;
    let sparkGeo, sparkMat, trailGeo, trailMat;
    const sparkMeshes = [];
    const ringMeshes = [];
    const trailMeshes = [];
    const baseCamPos = { x: 0, y: 14.2, z: 13.6 };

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

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x070417);
        scene.fog = new THREE.FogExp2(0x09051d, 0.018);

        camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 120);
        camera.position.set(baseCamPos.x, baseCamPos.y, baseCamPos.z);
        camera.lookAt(0, 0, 0.3);

        raycaster = new THREE.Raycaster();
        tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

        // Lighting
        scene.add(new THREE.AmbientLight(0xd8b4fe, 0.85));
        const cyanLight = new THREE.PointLight(0x22d3ee, 2.4, 24);
        cyanLight.position.set(0, 4.5, 6.5);
        scene.add(cyanLight);
        const magLight = new THREE.PointLight(0xf472b6, 2.4, 24);
        magLight.position.set(0, 4.5, -6.5);
        scene.add(magLight);

        // Dark Glass Table Surface
        const surfaceGeo = new THREE.PlaneGeometry(HALF_W * 2, HALF_L * 2);
        const surfaceMat = new THREE.MeshStandardMaterial({
          color: 0x0b0720,
          roughness: 0.18,
          metalness: 0.65,
        });
        const surface = new THREE.Mesh(surfaceGeo, surfaceMat);
        surface.rotation.x = -Math.PI / 2;
        scene.add(surface);

        // Subtle Grid
        const grid = new THREE.GridHelper(HALF_L * 2, 16, 0x8b5cf6, 0x1e1646);
        grid.position.y = 0.01;
        grid.scale.x = HALF_W / HALF_L;
        scene.add(grid);

        // Center Line & Circle
        const lineMat = new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.55 });
        const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, 0.08), lineMat);
        centerLine.rotation.x = -Math.PI / 2;
        centerLine.position.y = 0.02;
        scene.add(centerLine);

        const centerRing = new THREE.Mesh(
          new THREE.RingGeometry(1.45, 1.54, 48),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
        );
        centerRing.rotation.x = -Math.PI / 2;
        centerRing.position.y = 0.02;
        scene.add(centerRing);

        // Goal Creases
        const playerCrease = new THREE.Mesh(
          new THREE.RingGeometry(HALF_GOAL - 0.06, HALF_GOAL, 32, 1, 0, Math.PI),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
        );
        playerCrease.rotation.x = -Math.PI / 2;
        playerCrease.rotation.z = Math.PI;
        playerCrease.position.set(0, 0.02, HALF_L);
        scene.add(playerCrease);

        const aiCrease = new THREE.Mesh(
          new THREE.RingGeometry(HALF_GOAL - 0.06, HALF_GOAL, 32, 1, 0, Math.PI),
          new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
        );
        aiCrease.rotation.x = -Math.PI / 2;
        aiCrease.position.set(0, 0.02, -HALF_L);
        scene.add(aiCrease);

        // Neon Side Rails (cyan-to-magenta gradient feel)
        const railMatCyan = new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.9,
        });
        const railMatMag = new THREE.MeshStandardMaterial({
          color: 0xf472b6,
          emissive: 0xdb2777,
          emissiveIntensity: 0.9,
        });
        const sideWallGeo = new THREE.BoxGeometry(0.18, 0.42, HALF_L);
        [-HALF_W - 0.09, HALF_W + 0.09].forEach((x) => {
          const bot = new THREE.Mesh(sideWallGeo, railMatCyan);
          bot.position.set(x, 0.21, HALF_L / 2);
          scene.add(bot);
          const top = new THREE.Mesh(sideWallGeo, railMatMag);
          top.position.set(x, 0.21, -HALF_L / 2);
          scene.add(top);
        });

        // End Goal Posts (outside goal opening)
        const postW = HALF_W - HALF_GOAL;
        const postGeo = new THREE.BoxGeometry(postW, 0.42, 0.18);
        [-1, 1].forEach((side) => {
          const cx = side * (HALF_GOAL + postW / 2);
          const pPost = new THREE.Mesh(postGeo, railMatCyan);
          pPost.position.set(cx, 0.21, HALF_L + 0.09);
          scene.add(pPost);
          const aPost = new THREE.Mesh(postGeo, railMatMag);
          aPost.position.set(cx, 0.21, -HALF_L - 0.09);
          scene.add(aPost);
        });

        // Player Striker (Cyan Glass)
        playerMesh = new THREE.Group();
        const pBase = new THREE.Mesh(
          new THREE.CylinderGeometry(STRIKER_R, STRIKER_R, 0.24, 32),
          new THREE.MeshStandardMaterial({
            color: 0x22d3ee,
            emissive: 0x0891b2,
            emissiveIntensity: 0.95,
            roughness: 0.15,
            metalness: 0.6,
          })
        );
        pBase.position.y = 0.12;
        const pKnob = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.28, 0.36, 24),
          new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x22d3ee, emissiveIntensity: 0.5 })
        );
        pKnob.position.y = 0.36;
        playerMesh.add(pBase, pKnob);
        scene.add(playerMesh);

        // AI Striker (Pink / Magenta)
        aiMesh = new THREE.Group();
        const aBase = new THREE.Mesh(
          new THREE.CylinderGeometry(STRIKER_R, STRIKER_R, 0.24, 32),
          new THREE.MeshStandardMaterial({
            color: 0xf472b6,
            emissive: 0xdb2777,
            emissiveIntensity: 0.95,
            roughness: 0.15,
            metalness: 0.6,
          })
        );
        aBase.position.y = 0.12;
        const aKnob = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.28, 0.36, 24),
          new THREE.MeshStandardMaterial({ color: 0xfce7f3, emissive: 0xf472b6, emissiveIntensity: 0.5 })
        );
        aKnob.position.y = 0.36;
        aiMesh.add(aBase, aKnob);
        scene.add(aiMesh);

        // Electric Cyan Puck
        puckMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(PUCK_R, PUCK_R, 0.18, 28),
          new THREE.MeshStandardMaterial({
            color: 0x67e8f9,
            emissive: 0x22d3ee,
            emissiveIntensity: 1.25,
            roughness: 0.12,
            metalness: 0.5,
          })
        );
        puckMesh.position.y = 0.09;
        scene.add(puckMesh);

        // Trail & Spark geometry helpers
        sparkGeo = new THREE.SphereGeometry(0.08, 8, 8);
        sparkMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
        trailGeo = new THREE.CylinderGeometry(PUCK_R * 0.78, PUCK_R * 0.78, 0.06, 20);
        trailMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.45 });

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

    // Strictly map pointer inside #hockey-viewport to table XZ coordinates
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

      // Clamp strictly within player's bottom half
      player.targetX = Math.max(-HALF_W + STRIKER_R, Math.min(HALF_W - STRIKER_R, wx));
      player.targetZ = Math.max(STRIKER_R + 0.08, Math.min(HALF_L - STRIKER_R, wz));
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
      resetRound(true);
      state = "running";
      overlayEl.classList.add("is-hidden");
      lastTs = performance.now();
      syncHud();
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function handleGoalScored(scorer) {
      playSfx("goal", 1);
      triggerShake(0.45, 0.28);
      goalFlashEl.textContent = scorer === "player" ? "PLAYER GOAL!" : "AI GOAL!";
      goalFlashEl.classList.add("is-showing");
      setTimeout(() => goalFlashEl.classList.remove("is-showing"), 650);

      if (scorer === "player") {
        playerScore++;
        streak++;
        if (streak > bestStreak) {
          bestStreak = streak;
          safeStorageSet(STORAGE_KEYS.bestStreak, bestStreak);
        }
        spawnShockwave(0, -HALF_L, "#22d3ee", 4.5);
        spawnSparks(puck.x, -HALF_L, "#22d3ee", 22, 1.3);
      } else {
        aiScore++;
        streak = 0;
        spawnShockwave(0, HALF_L, "#f472b6", 4.5);
        spawnSparks(puck.x, HALF_L, "#f472b6", 22, 1.3);
      }

      syncHud();

      if (playerScore >= WIN_SCORE || aiScore >= WIN_SCORE) {
        state = "gameover";
        const won = playerScore >= WIN_SCORE;
        overlayTitle.textContent = won ? "Victory! You Dominated" : "AI Wins This Round";
        overlayText.textContent = `Final Score: ${playerScore} – ${aiScore} • Best Streak: ${bestStreak}`;
        startBtn.textContent = "Play Again";
        overlayEl.classList.remove("is-hidden");
      } else {
        state = "goalpause";
        goalPauseTimer = 0.85;
        resetRound(scorer === "ai");
      }
    }

    function resolveStrikerCollision(striker, colorHex) {
      const dx = puck.x - striker.x;
      const dz = puck.z - striker.z;
      const dist = Math.hypot(dx, dz);
      const minDist = PUCK_R + STRIKER_R;
      if (dist >= minDist || dist === 0) return;

      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = minDist - dist;
      puck.x += nx * (overlap + 0.01);
      puck.z += nz * (overlap + 0.01);

      const relVx = puck.vx - striker.vx;
      const relVz = puck.vz - striker.vz;
      const velAlongNormal = relVx * nx + relVz * nz;

      if (velAlongNormal < 0) {
        const restitution = 1.06;
        puck.vx -= (1 + restitution) * velAlongNormal * nx;
        puck.vz -= (1 + restitution) * velAlongNormal * nz;

        // Tangential spin transfer
        const tangentVel = striker.vx * -nz + striker.vz * nx;
        puck.spin = Math.max(-2.4, Math.min(2.4, puck.spin + tangentVel * 0.14));

        const spd = Math.hypot(puck.vx, puck.vz);
        if (spd > MAX_PUCK_SPEED) {
          puck.vx = (puck.vx / spd) * MAX_PUCK_SPEED;
          puck.vz = (puck.vz / spd) * MAX_PUCK_SPEED;
        }

        const impactNorm = Math.min(1, Math.abs(velAlongNormal) / 22);
        playSfx("hit", impactNorm);
        spawnSparks(puck.x - nx * PUCK_R, puck.z - nz * PUCK_R, colorHex, 10 + Math.round(impactNorm * 10), 0.8 + impactNorm * 0.7);
        spawnShockwave(puck.x, puck.z, colorHex, 1.5 + impactNorm * 1.4);
        if (impactNorm > 0.55) triggerShake(0.18 * impactNorm, 0.12);
      }
    }

    function stepPhysics(dt) {
      // Smoothly move player striker toward clamped target & measure velocity
      const prevPx = player.x;
      const prevPz = player.z;
      const follow = Math.min(1, dt * 26);
      player.x += (player.targetX - player.x) * follow;
      player.z += (player.targetZ - player.z) * follow;
      player.vx = (player.x - prevPx) / Math.max(dt, 0.001);
      player.vz = (player.z - prevPz) / Math.max(dt, 0.001);

      // Smart AI movement (tracks, defends, clears corners without getting stuck)
      const cfg = DIFFICULTY_CFG[difficulty] || DIFFICULTY_CFG.normal;
      let aiTargetX = 0;
      let aiTargetZ = -6.2;

      if (puck.z < 0.4) {
        // Puck in AI half: attack or clear corners cleanly
        const inCorner = Math.abs(puck.x) > 3.2 && puck.z < -5.6;
        if (inCorner) {
          aiTargetX = puck.x - Math.sign(puck.x) * 0.55;
          aiTargetZ = Math.max(-HALF_L + STRIKER_R + 0.1, puck.z - 0.6);
        } else {
          aiTargetX = puck.x + puck.vx * cfg.reaction * 0.45;
          aiTargetZ = Math.min(-STRIKER_R - 0.15, puck.z - (1 - cfg.attackBias) * 1.1);
        }
      } else if (puck.vz < -1.5) {
        // Incoming shot: intercept along predicted X
        const tToGoal = Math.abs((-5.8 - puck.z) / puck.vz);
        aiTargetX = puck.x + puck.vx * Math.min(tToGoal, 0.6) * cfg.reaction * 2.6;
        aiTargetZ = -6.2;
      }

      aiTargetX = Math.max(-HALF_W + STRIKER_R, Math.min(HALF_W - STRIKER_R, aiTargetX));
      aiTargetZ = Math.max(-HALF_L + STRIKER_R, Math.min(-STRIKER_R - 0.1, aiTargetZ));

      const adx = aiTargetX - ai.x;
      const adz = aiTargetZ - ai.z;
      const adist = Math.hypot(adx, adz);
      const prevAx = ai.x;
      const prevAz = ai.z;
      if (adist > 0.001) {
        const stepDist = Math.min(adist, cfg.maxSpeed * dt);
        ai.x += (adx / adist) * stepDist;
        ai.z += (adz / adist) * stepDist;
      }
      ai.vx = (ai.x - prevAx) / Math.max(dt, 0.001);
      ai.vz = (ai.z - prevAz) / Math.max(dt, 0.001);

      // Sub-stepped puck physics (prevents tunneling at extreme speeds)
      const subDt = dt / SUBSTEPS;
      for (let s = 0; s < SUBSTEPS; s++) {
        // Magnus spin curve + subtle air table friction
        const spinFx = -puck.vz * puck.spin * 0.25;
        const spinFz = puck.vx * puck.spin * 0.25;
        puck.vx += spinFx * subDt;
        puck.vz += spinFz * subDt;
        puck.spin *= Math.pow(0.75, subDt);

        const drag = Math.pow(0.985, subDt * 60);
        puck.vx *= drag;
        puck.vz *= drag;

        puck.x += puck.vx * subDt;
        puck.z += puck.vz * subDt;

        // Curved corner collisions
        const innerX = HALF_W - CORNER_R;
        const innerZ = HALF_L - CORNER_R;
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
              puck.vx -= 1.94 * vn * nx;
              puck.vz -= 1.94 * vn * nz;
              if (s === 0) {
                playSfx("wall", Math.min(1, Math.abs(vn) / 18));
                spawnSparks(puck.x, puck.z, "#a78bfa", 7, 0.7);
              }
            }
          }
        } else {
          // Side walls
          if (puck.x < -HALF_W + PUCK_R) {
            puck.x = -HALF_W + PUCK_R;
            puck.vx = Math.abs(puck.vx) * 0.96;
            playSfx("wall", Math.min(1, Math.abs(puck.vx) / 18));
            spawnSparks(puck.x, puck.z, "#22d3ee", 7, 0.7);
          } else if (puck.x > HALF_W - PUCK_R) {
            puck.x = HALF_W - PUCK_R;
            puck.vx = -Math.abs(puck.vx) * 0.96;
            playSfx("wall", Math.min(1, Math.abs(puck.vx) / 18));
            spawnSparks(puck.x, puck.z, "#22d3ee", 7, 0.7);
          }

          // Top & bottom walls outside goal opening
          const inGoalX = Math.abs(puck.x) < HALF_GOAL - PUCK_R * 0.25;
          if (!inGoalX) {
            if (puck.z < -HALF_L + PUCK_R) {
              puck.z = -HALF_L + PUCK_R;
              puck.vz = Math.abs(puck.vz) * 0.96;
              playSfx("wall", Math.min(1, Math.abs(puck.vz) / 18));
              spawnSparks(puck.x, puck.z, "#f472b6", 7, 0.7);
            } else if (puck.z > HALF_L - PUCK_R) {
              puck.z = HALF_L - PUCK_R;
              puck.vz = -Math.abs(puck.vz) * 0.96;
              playSfx("wall", Math.min(1, Math.abs(puck.vz) / 18));
              spawnSparks(puck.x, puck.z, "#22d3ee", 7, 0.7);
            }
          } else {
            // Goal check
            if (puck.z < -HALF_L - PUCK_R * 0.4) {
              handleGoalScored("player");
              return;
            }
            if (puck.z > HALF_L + PUCK_R * 0.4) {
              handleGoalScored("ai");
              return;
            }
          }
        }

        resolveStrikerCollision(player, "#22d3ee");
        resolveStrikerCollision(ai, "#f472b6");
      }

      // Record trail
      puckTrail.unshift({ x: puck.x, z: puck.z });
      if (puckTrail.length > TRAIL_LEN) puckTrail.pop();
    }

    function updateFx(dt) {
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * dt;
        sp.z += sp.vz * dt;
        sp.life -= sp.decay * dt;
        if (sp.life <= 0) sparks.splice(i, 1);
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 9);
        sw.life -= dt * 2.6;
        if (sw.life <= 0) shockwaves.splice(i, 1);
      }
      if (shakeTime > 0) {
        shakeTime = Math.max(0, shakeTime - dt);
        if (shakeTime === 0) shakeIntensity = 0;
      }
    }

    function render3D() {
      if (!renderer || !scene || !camera) return;
      playerMesh.position.set(player.x, 0, player.z);
      aiMesh.position.set(ai.x, 0, ai.z);
      puckMesh.position.set(puck.x, 0.09, puck.z);

      // Camera micro-shake
      if (shakeTime > 0 && !prefersReducedMotion) {
        camera.position.set(
          baseCamPos.x + (Math.random() - 0.5) * shakeIntensity,
          baseCamPos.y + (Math.random() - 0.5) * shakeIntensity * 0.6,
          baseCamPos.z + (Math.random() - 0.5) * shakeIntensity
        );
      } else {
        camera.position.set(baseCamPos.x, baseCamPos.y, baseCamPos.z);
      }

      // Sync speed-scaled 3D puck ribbon trail
      const spdNorm = Math.min(1, Math.hypot(puck.vx, puck.vz) / 22);
      const activeTrailCount = Math.max(3, Math.round(puckTrail.length * (0.35 + spdNorm * 0.65)));
      while (trailMeshes.length < TRAIL_LEN) {
        const tm = new THREE.Mesh(trailGeo, trailMat.clone());
        scene.add(tm);
        trailMeshes.push(tm);
      }
      trailMeshes.forEach((tm, i) => {
        const pt = puckTrail[i];
        if (!pt || i >= activeTrailCount) {
          tm.visible = false;
          return;
        }
        const fade = 1 - i / activeTrailCount;
        tm.visible = true;
        tm.position.set(pt.x, 0.04, pt.z);
        tm.scale.set(fade * (0.8 + spdNorm * 0.3), 1, fade * (0.8 + spdNorm * 0.3));
        tm.material.opacity = fade * (0.25 + spdNorm * 0.4);
      });

      // Sync spark meshes
      while (sparkMeshes.length < sparks.length) {
        const m = new THREE.Mesh(sparkGeo, sparkMat.clone());
        scene.add(m);
        sparkMeshes.push(m);
      }
      sparkMeshes.forEach((m, i) => {
        const sp = sparks[i];
        if (!sp) {
          m.visible = false;
          return;
        }
        m.visible = true;
        m.position.set(sp.x, 0.14, sp.z);
        m.scale.setScalar(Math.max(0.05, sp.life));
        m.material.color.set(sp.color);
      });

      // Sync shockwave rings
      while (ringMeshes.length < shockwaves.length) {
        const r = new THREE.Mesh(
          new THREE.RingGeometry(0.9, 1.0, 32),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
        );
        r.rotation.x = -Math.PI / 2;
        r.position.y = 0.03;
        scene.add(r);
        ringMeshes.push(r);
      }
      ringMeshes.forEach((m, i) => {
        const sw = shockwaves[i];
        if (!sw) {
          m.visible = false;
          return;
        }
        m.visible = true;
        m.position.set(sw.x, 0.03, sw.z);
        m.scale.setScalar(sw.r);
        m.material.color.set(sw.color);
        m.material.opacity = Math.max(0, sw.life * 0.75);
      });

      renderer.render(scene, camera);
    }

    function render2D() {
      const w = canvas2d.clientWidth || 640;
      const h = canvas2d.clientHeight || 420;
      ctx2d.clearRect(0, 0, w, h);

      const pad = 16;
      const scale = Math.min((w - pad * 2) / (HALF_W * 2), (h - pad * 2) / (HALF_L * 2));
      const ox = w / 2;
      const oy = h / 2;
      const toX = (x) => ox + x * scale;
      const toY = (z) => oy + z * scale;

      ctx2d.save();
      if (shakeTime > 0 && !prefersReducedMotion) {
        ctx2d.translate((Math.random() - 0.5) * shakeIntensity * 24, (Math.random() - 0.5) * shakeIntensity * 24);
      }

      // Table frame
      const tw = HALF_W * 2 * scale;
      const th = HALF_L * 2 * scale;
      const cr = CORNER_R * scale;
      ctx2d.fillStyle = "#0b0720";
      ctx2d.strokeStyle = "#8b5cf6";
      ctx2d.lineWidth = 3;
      ctx2d.beginPath();
      ctx2d.roundRect(ox - tw / 2, oy - th / 2, tw, th, cr);
      ctx2d.fill();
      ctx2d.stroke();

      // Center line & circle
      ctx2d.strokeStyle = "rgba(139, 92, 246, 0.5)";
      ctx2d.lineWidth = 2;
      ctx2d.beginPath();
      ctx2d.moveTo(ox - tw / 2, oy);
      ctx2d.lineTo(ox + tw / 2, oy);
      ctx2d.stroke();
      ctx2d.beginPath();
      ctx2d.arc(ox, oy, 1.5 * scale, 0, Math.PI * 2);
      ctx2d.stroke();

      // Goal openings
      ctx2d.lineWidth = 4;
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

      // Speed-scaled puck ribbon trail
      for (let i = 1; i < puckTrail.length; i++) {
        const a = 1 - i / puckTrail.length;
        ctx2d.strokeStyle = `rgba(34, 211, 238, ${(a * 0.55).toFixed(3)})`;
        ctx2d.lineWidth = PUCK_R * 1.6 * scale * a;
        ctx2d.lineCap = "round";
        ctx2d.beginPath();
        ctx2d.moveTo(toX(puckTrail[i - 1].x), toY(puckTrail[i - 1].z));
        ctx2d.lineTo(toX(puckTrail[i].x), toY(puckTrail[i].z));
        ctx2d.stroke();
      }

      // Shockwaves & Sparks
      shockwaves.forEach((sw) => {
        ctx2d.strokeStyle = sw.color;
        ctx2d.globalAlpha = Math.max(0, sw.life * 0.65);
        ctx2d.lineWidth = 2;
        ctx2d.beginPath();
        ctx2d.arc(toX(sw.x), toY(sw.z), sw.r * scale, 0, Math.PI * 2);
        ctx2d.stroke();
      });
      sparks.forEach((sp) => {
        ctx2d.fillStyle = sp.color;
        ctx2d.globalAlpha = Math.max(0, sp.life);
        ctx2d.beginPath();
        ctx2d.arc(toX(sp.x), toY(sp.z), 3, 0, Math.PI * 2);
        ctx2d.fill();
      });
      ctx2d.globalAlpha = 1;

      // Strikers & Puck
      const drawDisk = (x, z, r, fill, glow) => {
        ctx2d.fillStyle = fill;
        ctx2d.shadowColor = glow;
        ctx2d.shadowBlur = 16;
        ctx2d.beginPath();
        ctx2d.arc(toX(x), toY(z), r * scale, 0, Math.PI * 2);
        ctx2d.fill();
        ctx2d.shadowBlur = 0;
      };
      drawDisk(ai.x, ai.z, STRIKER_R, "#f472b6", "#f472b6");
      drawDisk(player.x, player.z, STRIKER_R, "#22d3ee", "#22d3ee");
      drawDisk(puck.x, puck.z, PUCK_R, "#67e8f9", "#22d3ee");

      ctx2d.restore();
    }

    function loop(ts) {
      if (!isGameInView && state !== "running") {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(loop);

      const dt = Math.min((ts - lastTs) / 1000, 0.04) || 0.016;
      lastTs = ts;

      if (state === "running") {
        stepPhysics(dt);
        syncHud();
      } else if (state === "goalpause") {
        goalPauseTimer -= dt;
        if (goalPauseTimer <= 0) state = "running";
      }

      updateFx(dt);

      if (mode === "3d") render3D();
      else if (mode === "2d") render2D();
    }

    startBtn.addEventListener("click", startMatch);
    restartBtn.addEventListener("click", startMatch);

    sfxBtn.addEventListener("click", () => {
      sfxMuted = !sfxMuted;
      sfxBtn.textContent = sfxMuted ? "🔇 SFX: Muted" : "🔊 SFX: On";
      sfxBtn.setAttribute("aria-pressed", String(sfxMuted));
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
  /* ==================== WHOLE-SITE SKIPER31 SCROLL & 3D NOTE TILT ==================== */
  if (!prefersReducedMotion) {
    $$(".note-card.note-3d").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / Math.max(1, r.width);
        const py = (e.clientY - r.top) / Math.max(1, r.height);
        const rx = ((0.5 - py) * 10).toFixed(2);
        const ry = ((px - 0.5) * 10).toFixed(2);
        card.style.setProperty("--rx", `${rx}deg`);
        card.style.setProperty("--ry", `${ry}deg`);
        card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      });
      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
  }

  const wholeSiteHeadings = $$(
    ".section-heading-row h2, .section-header h2"
  ).map((h2) => {
    h2.classList.add("s31-head-anim");
    const text = h2.textContent.trim();
    h2.setAttribute("aria-label", text);
    h2.innerHTML = "";
    const chars = [];
    const words = text.split(/\s+/);
    words.forEach((word, wIdx) => {
      const wordSpan = document.createElement("span");
      wordSpan.className = "s31-head-word";
      wordSpan.setAttribute("aria-hidden", "true");
      for (const ch of word) {
        const cSpan = document.createElement("span");
        cSpan.className = "s31-head-char";
        cSpan.textContent = ch;
        wordSpan.appendChild(cSpan);
        chars.push(cSpan);
      }
      h2.appendChild(wordSpan);
      if (wIdx < words.length - 1) {
        h2.appendChild(document.createTextNode(" "));
      }
    });
    return { el: h2, chars };
  });

  const techStage = $("#tech-stack-stage");
  const techChips = $$(".tech-chip");
  const s31StageV1 = $('[data-s31-block="v1"]');
  const s31CharsV1 = s31StageV1 ? $$(".char", s31StageV1) : [];
  const s31StageV2 = $('[data-s31-block="v2"]');
  const s31IconsV2 = s31StageV2 ? $$(".s31-icon-tile", s31StageV2) : [];
  const s31StageV3 = $('[data-s31-block="v3"]');
  const s31IconsV3 = s31StageV3 ? $$(".s31-icon-tile", s31StageV3) : [];
  let scrollFxRaf = null;

  function updateScrollEffects() {
    scrollFxRaf = null;
    const vh = window.innerHeight || 800;

    // 1. Scroll-spy: highlight the section nearest the upper reading band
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

    // 1B. Whole-Site Section Heading Skiper31 Convergence
    wholeSiteHeadings.forEach(({ el, chars }) => {
      if (chars.length === 0) return;
      if (prefersReducedMotion) {
        chars.forEach((ch) => {
          ch.style.transform = "";
          ch.style.opacity = "1";
        });
        return;
      }
      const r = el.getBoundingClientRect();
      const raw = (vh * 0.96 - r.top) / (vh * 0.36);
      const t = Math.max(0, Math.min(1, raw));
      if (t >= 0.995) {
        chars.forEach((ch) => {
          ch.style.transform = "translate3d(0, 0, 0) rotateX(0deg)";
          ch.style.opacity = "1";
        });
        return;
      }
      const u = 1 - t;
      const center = (chars.length - 1) / 2;
      chars.forEach((ch, i) => {
        const d = (i - center) / Math.max(1, center);
        const tx = d * 24 * u;
        const ty = Math.abs(d) * 10 * u;
        const rx = d * 36 * u;
        const op = Math.max(0.2, Math.min(1, t * 1.3));
        ch.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotateX(${rx.toFixed(1)}deg)`;
        ch.style.opacity = op.toFixed(3);
      });
    });

    // 2. Tech Stack Scatter animation tied to scroll progress
    if (techStage && techChips.length > 0) {
      if (prefersReducedMotion) {
        techChips.forEach((chip) => {
          chip.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
        });
      } else {
        const r = techStage.getBoundingClientRect();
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

    // 3. Skiper31 Scroll-Driven Slideshow (CharacterV1, CharacterV2, CharacterV3)
    const getStageProgress = (el) => {
      const r = el.getBoundingClientRect();
      const raw = (vh - r.top) / Math.max(1, r.height);
      return Math.max(0, Math.min(1, raw));
    };

    // Block 1 (CharacterV1): translateX(d * 50px -> 0) & rotateX(d * 50deg -> 0) over 0 -> 0.5
    if (s31StageV1 && s31CharsV1.length > 0) {
      if (prefersReducedMotion) {
        s31CharsV1.forEach((ch) => {
          ch.style.transform = "translate3d(0, 0, 0) rotateX(0deg)";
          ch.style.opacity = "1";
        });
      } else {
        const p = getStageProgress(s31StageV1);
        const t = Math.max(0, Math.min(1, p / 0.5));
        const u = 1 - t;
        const center = (s31CharsV1.length - 1) / 2;
        s31CharsV1.forEach((ch, i) => {
          const d = i - center;
          const tx = d * 50 * u;
          const rx = d * 50 * u;
          const op = Math.max(0.15, Math.min(1, t * 1.35));
          ch.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0) rotateX(${rx.toFixed(1)}deg)`;
          ch.style.opacity = op.toFixed(3);
        });
      }
    }

    // Block 2 (CharacterV2): translateX(d * 50px -> 0), translateY(|d| * 50px -> 0), scale(0.75 -> 1)
    if (s31StageV2 && s31IconsV2.length > 0) {
      if (prefersReducedMotion) {
        s31IconsV2.forEach((icon) => {
          icon.style.transform = "translate3d(0, 0, 0) scale(1)";
          icon.style.opacity = "1";
        });
      } else {
        const p = getStageProgress(s31StageV2);
        const t = Math.max(0, Math.min(1, p / 0.5));
        const u = 1 - t;
        const center = (s31IconsV2.length - 1) / 2;
        s31IconsV2.forEach((icon, i) => {
          const d = i - center;
          const tx = d * 50 * u;
          const ty = Math.abs(d) * 50 * u;
          const sc = 0.75 + 0.25 * t;
          const op = Math.max(0.15, Math.min(1, t * 1.35));
          icon.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
          icon.style.opacity = op.toFixed(3);
        });
      }
    }

    // Block 3 (CharacterV3): translateX(d * 90px -> 0), translateY(-|d| * 20px -> 0), rotate(d * 50deg -> 0), scale(0.75 -> 1)
    if (s31StageV3 && s31IconsV3.length > 0) {
      if (prefersReducedMotion) {
        s31IconsV3.forEach((icon) => {
          icon.style.transform = "translate3d(0, 0, 0) rotate(0deg) scale(1)";
          icon.style.opacity = "1";
        });
      } else {
        const p = getStageProgress(s31StageV3);
        const t = Math.max(0, Math.min(1, p / 0.5));
        const u = 1 - t;
        const center = (s31IconsV3.length - 1) / 2;
        s31IconsV3.forEach((icon, i) => {
          const d = i - center;
          const tx = d * 90 * u;
          const ty = -Math.abs(d) * 20 * u;
          const rot = d * 50 * u;
          const sc = 0.75 + 0.25 * t;
          const op = Math.max(0.15, Math.min(1, t * 1.35));
          icon.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
          icon.style.opacity = op.toFixed(3);
        });
      }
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

  /* ==================== INIT ==================== */
  $("#footer-year").textContent = String(new Date().getFullYear());
  window.addEventListener("resize", resizeMoodCanvas);
  resizeMoodCanvas();
  requestAnimationFrame(renderMoodCanvas);

  applyMood(moodMode);
  renderCalendar();
  renderSports("all");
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
