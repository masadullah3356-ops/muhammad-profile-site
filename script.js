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
    highScore: "muhammad_runner_highscore_v1",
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

  const gameController = (() => {
    const LANES = [-2.5, 0, 2.5];
    let highScore = Number(safeStorageGet(STORAGE_KEYS.highScore, 0)) || 0;
    let score = 0;
    let speed = 15;
    let laneIndex = 1;
    let playerX = 0; // smooth x in lane units (-2.5 .. 2.5)
    let playerY = 0;
    let velY = 0;
    let isGrounded = true;
    let state = "ready"; // ready | running | paused | gameover
    let mode = "none"; // none | loading | 3d | 2d
    let rafId = null;
    let lastTs = 0;
    let spawnTimer = 0;
    let orbTimer = 0;
    let scrollOffset = 0;

    // 3D objects
    let renderer, scene, camera, player, gridHelper1, gridHelper2;
    const obstacles3d = [];
    const orbs3d = [];

    // 2D fallback objects (shared state: lane, z, height)
    const obstacles2d = [];
    const orbs2d = [];
    const canvas3d = $("#game-canvas");
    const canvas2d = $("#game-canvas-2d");
    const ctx2d = canvas2d.getContext("2d");

    const scoreEl = $("#game-score");
    const bestEl = $("#game-highscore");
    const speedEl = $("#game-speed");
    const statusEl = $("#game-status");
    const engineBadge = $("#game-engine-badge");
    const overlayEl = $("#game-overlay");
    const overlayTitle = $("#overlay-title");
    const overlayText = $("#overlay-text");
    const overlayBtn = $("#overlay-play-btn");
    const startBtn = $("#game-start");
    const pauseBtn = $("#game-pause");
    const restartBtn = $("#game-restart");

    function updateEngineBadge() {
      if (mode === "3d") {
        engineBadge.textContent = "3D WebGL • Three.js";
        engineBadge.classList.remove("is-fallback");
      } else if (mode === "2d") {
        engineBadge.textContent = "2D Perspective Fallback";
        engineBadge.classList.add("is-fallback");
      } else {
        engineBadge.textContent = "Loading Engine…";
        engineBadge.classList.remove("is-fallback");
      }
    }

    function syncHud() {
      scoreEl.textContent = String(Math.floor(score));
      bestEl.textContent = String(highScore);
      $("#overview-high-score").textContent = String(highScore);
      speedEl.textContent = `${(speed / 15).toFixed(1)}x`;
      statusEl.textContent =
        state === "running"
          ? "Playing"
          : state === "paused"
          ? "Paused"
          : state === "gameover"
          ? "Game Over"
          : mode === "loading"
          ? "Loading…"
          : "Ready";
      pauseBtn.disabled = state !== "running" && state !== "paused";
      pauseBtn.textContent = state === "paused" ? "Resume" : "Pause";
    }

    function init3D() {
      if (!window.THREE) return false;
      try {
        const viewport = $("#game-viewport");
        const w = Math.max(viewport.clientWidth, 300);
        const h = Math.max(viewport.clientHeight, 260);

        renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x070417);
        scene.fog = new THREE.FogExp2(0x0e0828, 0.022);

        camera = new THREE.PerspectiveCamera(62, w / h, 0.1, 140);
        camera.position.set(0, 4.6, 8.6);
        camera.lookAt(0, 1.1, -6);

        const amb = new THREE.AmbientLight(0xc4b5fd, 0.9);
        scene.add(amb);
        const dir = new THREE.DirectionalLight(0x22d3ee, 1.6);
        dir.position.set(5, 12, 6);
        scene.add(dir);
        const pinkLight = new THREE.PointLight(0xf472b6, 2.2, 40);
        pinkLight.position.set(-4, 4, -12);
        scene.add(pinkLight);

        gridHelper1 = new THREE.GridHelper(60, 24, 0x22d3ee, 0x7c3aed);
        gridHelper1.position.set(0, 0, -15);
        scene.add(gridHelper1);

        gridHelper2 = new THREE.GridHelper(60, 24, 0x22d3ee, 0x7c3aed);
        gridHelper2.position.set(0, 0, -75);
        scene.add(gridHelper2);

        const railGeo = new THREE.BoxGeometry(0.08, 0.06, 90);
        const railMat = new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.5 });
        [-3.75, 3.75].forEach((x) => {
          const rail = new THREE.Mesh(railGeo, railMat);
          rail.position.set(x, 0.03, -30);
          scene.add(rail);
        });

        const playerGeo = new THREE.BoxGeometry(1.15, 0.9, 1.4);
        const playerMat = new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x0891b2,
          emissiveIntensity: 0.85,
          roughness: 0.2,
          metalness: 0.7,
        });
        player = new THREE.Mesh(playerGeo, playerMat);
        player.position.set(0, 0.55, 1.2);
        scene.add(player);

        const sunGeo = new THREE.CircleGeometry(7.5, 32);
        const sunMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.35 });
        const sun = new THREE.Mesh(sunGeo, sunMat);
        sun.position.set(0, 6.5, -62);
        scene.add(sun);

        canvas3d.hidden = false;
        canvas2d.hidden = true;
        mode = "3d";
        updateEngineBadge();
        return true;
      } catch {
        // WebGL disabled or unavailable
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
      syncHud();

      const lib = await ensureThree();
      if (lib && init3D()) {
        overlayTitle.textContent = "Neon Cyber Runner 3D";
        overlayText.textContent = "Press Start (or Space) to launch down the 3D neon track. Dodge obstacles and grab cyan orbs for +25 bonus points.";
        overlayBtn.style.display = "inline-flex";
        syncHud();
        return true;
      }

      init2D();
      overlayTitle.textContent = "Neon Cyber Runner";
      overlayText.textContent = "3D WebGL wasn’t available, so the smooth 2D perspective fallback runner is ready! Dodge obstacles and grab cyan orbs (+25).";
      overlayBtn.style.display = "inline-flex";
      syncHud();
      return true;
    }

    function handleResize() {
      const viewport = $("#game-viewport");
      if (!viewport) return;
      const w = Math.max(viewport.clientWidth, 300);
      const h = Math.max(viewport.clientHeight, 260);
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

    function clearEntities() {
      if (scene) {
        while (obstacles3d.length) scene.remove(obstacles3d.pop());
        while (orbs3d.length) scene.remove(orbs3d.pop());
      }
      obstacles2d.length = 0;
      orbs2d.length = 0;
    }

    function spawnObstacle() {
      const lane = Math.floor(Math.random() * 3);
      const h = 1.25 + Math.random() * 0.75;
      if (mode === "3d" && scene) {
        const geo = new THREE.BoxGeometry(1.35, h, 1.2);
        const mat = new THREE.MeshStandardMaterial({
          color: 0xf43f5e,
          emissive: 0xbe123c,
          emissiveIntensity: 0.85,
          roughness: 0.25,
          metalness: 0.4,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(LANES[lane], h / 2, -62);
        mesh.userData = { lane, height: h };
        scene.add(mesh);
        obstacles3d.push(mesh);
      } else {
        obstacles2d.push({ lane, x: LANES[lane], z: 62, height: h });
      }
    }

    function spawnOrb() {
      const lane = Math.floor(Math.random() * 3);
      if (mode === "3d" && scene) {
        const geo = new THREE.OctahedronGeometry(0.45, 0);
        const mat = new THREE.MeshStandardMaterial({
          color: 0x67e8f9,
          emissive: 0x22d3ee,
          emissiveIntensity: 1.0,
        });
        const orb = new THREE.Mesh(geo, mat);
        orb.position.set(LANES[lane], 1.15, -62);
        scene.add(orb);
        orbs3d.push(orb);
      } else {
        orbs2d.push({ lane, x: LANES[lane], z: 62, y: 1.15, spin: 0 });
      }
    }

    async function startGame() {
      if (mode === "none" || mode === "loading") {
        await ensureEngine();
      }
      clearEntities();
      score = 0;
      speed = 15;
      laneIndex = 1;
      playerX = 0;
      playerY = 0;
      velY = 0;
      isGrounded = true;
      spawnTimer = 0.6;
      orbTimer = 1.4;
      if (player) {
        player.position.set(0, 0.55, 1.2);
        player.rotation.set(0, 0, 0);
      }
      state = "running";
      overlayEl.classList.add("is-hidden");
      lastTs = performance.now();
      syncHud();
      if (!rafId) rafId = requestAnimationFrame(loop);
    }

    function togglePause() {
      if (state === "running") {
        state = "paused";
        overlayTitle.textContent = "Paused";
        overlayText.textContent = "Take a breather! Press Resume or P to jump back in.";
        overlayBtn.textContent = "Resume";
        overlayEl.classList.remove("is-hidden");
        syncHud();
      } else if (state === "paused") {
        state = "running";
        overlayEl.classList.add("is-hidden");
        lastTs = performance.now();
        syncHud();
      }
    }

    function gameOver() {
      state = "gameover";
      const finalScore = Math.floor(score);
      if (finalScore > highScore) {
        highScore = finalScore;
        safeStorageSet(STORAGE_KEYS.highScore, highScore);
      }
      overlayTitle.textContent = "Crash! Game Over";
      overlayText.textContent = `Final score: ${finalScore}  •  High score: ${highScore}`;
      overlayBtn.textContent = "Play Again";
      overlayEl.classList.remove("is-hidden");
      syncHud();
    }

    function moveLane(dir) {
      if (state !== "running") return;
      laneIndex = Math.max(0, Math.min(2, laneIndex + dir));
    }

    function jump() {
      if (state === "ready" || state === "gameover") {
        startGame();
        return;
      }
      if (state !== "running" || !isGrounded) return;
      velY = 12.2;
      isGrounded = false;
    }

    function render2D() {
      const w = canvas2d.clientWidth || 640;
      const h = canvas2d.clientHeight || 380;
      const horizonY = h * 0.42;
      const vpX = w * 0.5;
      const fov = h * 0.85;

      // Sky gradient
      const sky = ctx2d.createLinearGradient(0, 0, 0, horizonY);
      sky.addColorStop(0, "#070417");
      sky.addColorStop(0.65, "#1d0f4a");
      sky.addColorStop(1, "#4c1d95");
      ctx2d.fillStyle = sky;
      ctx2d.fillRect(0, 0, w, horizonY);

      // Synthwave sun
      const sunR = Math.min(w, h) * 0.16;
      const sunGrad = ctx2d.createLinearGradient(vpX, horizonY - sunR, vpX, horizonY + sunR * 0.4);
      sunGrad.addColorStop(0, "#f472b6");
      sunGrad.addColorStop(0.55, "#a855f7");
      sunGrad.addColorStop(1, "#22d3ee");
      ctx2d.fillStyle = sunGrad;
      ctx2d.beginPath();
      ctx2d.arc(vpX, horizonY - sunR * 0.15, sunR, Math.PI, 0, false);
      ctx2d.closePath();
      ctx2d.fill();

      // Ground plane
      const ground = ctx2d.createLinearGradient(0, horizonY, 0, h);
      ground.addColorStop(0, "#1c1042");
      ground.addColorStop(1, "#05030e");
      ctx2d.fillStyle = ground;
      ctx2d.fillRect(0, horizonY, w, h - horizonY);

      const project = (worldX, worldY, distZ) => {
        const z = Math.max(distZ, 1.2);
        const scale = fov / (z + 6);
        return {
          x: vpX + worldX * scale * 0.9,
          y: horizonY + (3.8 - worldY) * scale * 0.9,
          scale,
        };
      };

      // Perspective lane lines
      ctx2d.strokeStyle = "rgba(167, 139, 250, 0.55)";
      ctx2d.lineWidth = 1.6;
      [-3.75, -1.25, 1.25, 3.75].forEach((lx) => {
        const p1 = project(lx, 0, 62);
        const p2 = project(lx, 0, 0);
        ctx2d.beginPath();
        ctx2d.moveTo(p1.x, p1.y);
        ctx2d.lineTo(p2.x, p2.y);
        ctx2d.stroke();
      });

      // Moving horizontal grid bars
      ctx2d.strokeStyle = "rgba(34, 211, 238, 0.35)";
      ctx2d.lineWidth = 1.3;
      const step = 4;
      for (let z = 0; z < 64; z += step) {
        const gz = z + (step - (scrollOffset % step));
        const l = project(-3.75, 0, gz);
        const r = project(3.75, 0, gz);
        ctx2d.beginPath();
        ctx2d.moveTo(l.x, l.y);
        ctx2d.lineTo(r.x, r.y);
        ctx2d.stroke();
      }

      // Horizon neon line
      ctx2d.strokeStyle = "#22d3ee";
      ctx2d.lineWidth = 2.4;
      ctx2d.beginPath();
      ctx2d.moveTo(0, horizonY);
      ctx2d.lineTo(w, horizonY);
      ctx2d.stroke();

      // Draw far-to-near entities
      const drawables = [];
      obstacles2d.forEach((ob) => drawables.push({ kind: "ob", z: ob.z, item: ob }));
      orbs2d.forEach((orb) => drawables.push({ kind: "orb", z: orb.z, item: orb }));
      drawables.sort((a, b) => b.z - a.z);

      for (const d of drawables) {
        if (d.kind === "ob") {
          const ob = d.item;
          const base = project(ob.x, 0, ob.z);
          const top = project(ob.x, ob.height, ob.z);
          const bw = Math.max(8, 1.35 * base.scale * 0.9);
          const bh = Math.max(8, base.y - top.y);
          ctx2d.fillStyle = "rgba(244, 63, 94, 0.88)";
          ctx2d.strokeStyle = "#fecdd3";
          ctx2d.lineWidth = 1.8;
          ctx2d.fillRect(base.x - bw / 2, top.y, bw, bh);
          ctx2d.strokeRect(base.x - bw / 2, top.y, bw, bh);
        } else {
          const orb = d.item;
          const p = project(orb.x, orb.y, orb.z);
          const r = Math.max(5, 0.48 * p.scale * 0.9);
          ctx2d.fillStyle = "#67e8f9";
          ctx2d.strokeStyle = "#cffafe";
          ctx2d.lineWidth = 2;
          ctx2d.beginPath();
          ctx2d.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx2d.fill();
          ctx2d.stroke();
        }
      }

      // Draw player hover craft
      const pb = project(playerX, playerY, 0.8);
      const pw = Math.max(24, 1.25 * pb.scale * 0.9);
      const ph = Math.max(18, 0.85 * pb.scale * 0.9);
      // Ground shadow
      const sh = project(playerX, 0, 0.8);
      ctx2d.fillStyle = "rgba(34, 211, 238, 0.25)";
      ctx2d.beginPath();
      ctx2d.ellipse(sh.x, sh.y + 4, pw * 0.55, 8, 0, 0, Math.PI * 2);
      ctx2d.fill();

      ctx2d.save();
      ctx2d.translate(pb.x, pb.y - ph * 0.5);
      ctx2d.rotate(-(LANES[laneIndex] - playerX) * 0.08);
      ctx2d.fillStyle = "#22d3ee";
      ctx2d.strokeStyle = "#e0f2fe";
      ctx2d.lineWidth = 2;
      ctx2d.fillRect(-pw / 2, -ph / 2, pw, ph);
      ctx2d.strokeRect(-pw / 2, -ph / 2, pw, ph);
      ctx2d.restore();
    }

    let isGameInView = false;

    function loop(ts) {
      if (!isGameInView && state !== "running") {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(loop);

      const dt = Math.min((ts - lastTs) / 1000, 0.05) || 0.016;
      lastTs = ts;

      if (state === "running") {
        speed = Math.min(34, speed + dt * 0.65);
        score += dt * (speed * 0.68);
        const dz = speed * dt;
        scrollOffset += dz;

        const targetX = LANES[laneIndex];
        const dx = targetX - playerX;
        playerX += dx * Math.min(1, dt * 14);

        if (!isGrounded || playerY > 0) {
          velY -= 32 * dt;
          playerY += velY * dt;
          if (playerY <= 0) {
            playerY = 0;
            velY = 0;
            isGrounded = true;
          }
        }

        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnObstacle();
          spawnTimer = Math.max(0.55, 1.35 - (speed - 15) * 0.04);
        }
        orbTimer -= dt;
        if (orbTimer <= 0) {
          spawnOrb();
          orbTimer = 2.0 + Math.random() * 1.4;
        }

        if (mode === "3d" && scene) {
          gridHelper1.position.z += dz;
          gridHelper2.position.z += dz;
          if (gridHelper1.position.z > 45) gridHelper1.position.z = gridHelper2.position.z - 60;
          if (gridHelper2.position.z > 45) gridHelper2.position.z = gridHelper1.position.z - 60;

          player.position.x = playerX;
          player.position.y = 0.55 + playerY;
          player.rotation.z = -dx * 0.14;

          for (let i = obstacles3d.length - 1; i >= 0; i--) {
            const ob = obstacles3d[i];
            ob.position.z += dz;
            if (
              Math.abs(ob.position.z - player.position.z) < 1.05 &&
              Math.abs(ob.position.x - player.position.x) < 1.0 &&
              playerY < ob.userData.height - 0.18
            ) {
              gameOver();
              break;
            }
            if (ob.position.z > 10) {
              scene.remove(ob);
              obstacles3d.splice(i, 1);
            }
          }

          for (let i = orbs3d.length - 1; i >= 0; i--) {
            const orb = orbs3d[i];
            orb.position.z += dz;
            orb.rotation.y += dt * 3.2;
            if (
              Math.abs(orb.position.z - player.position.z) < 1.15 &&
              Math.abs(orb.position.x - player.position.x) < 1.1 &&
              Math.abs(orb.position.y - player.position.y) < 1.25
            ) {
              score += 25;
              scene.remove(orb);
              orbs3d.splice(i, 1);
              continue;
            }
            if (orb.position.z > 10) {
              scene.remove(orb);
              orbs3d.splice(i, 1);
            }
          }
        } else {
          for (let i = obstacles2d.length - 1; i >= 0; i--) {
            const ob = obstacles2d[i];
            ob.z -= dz;
            if (
              ob.z < 1.8 &&
              ob.z > -0.2 &&
              Math.abs(ob.x - playerX) < 1.05 &&
              playerY < ob.height - 0.18
            ) {
              gameOver();
              break;
            }
            if (ob.z < -4) obstacles2d.splice(i, 1);
          }

          for (let i = orbs2d.length - 1; i >= 0; i--) {
            const orb = orbs2d[i];
            orb.z -= dz;
            if (
              orb.z < 2.0 &&
              orb.z > -0.3 &&
              Math.abs(orb.x - playerX) < 1.15 &&
              Math.abs(orb.y - (0.55 + playerY)) < 1.25
            ) {
              score += 25;
              orbs2d.splice(i, 1);
              continue;
            }
            if (orb.z < -4) orbs2d.splice(i, 1);
          }
        }

        syncHud();
      } else if (state === "ready" && mode === "3d" && player) {
        player.rotation.y += dt * 0.8;
      }

      if (mode === "3d" && renderer && scene && camera) {
        renderer.render(scene, camera);
      } else if (mode === "2d") {
        render2D();
      }
    }

    startBtn.addEventListener("click", startGame);
    restartBtn.addEventListener("click", startGame);
    pauseBtn.addEventListener("click", togglePause);
    overlayBtn.addEventListener("click", () => {
      if (state === "paused") togglePause();
      else startGame();
    });

    const bindTouch = (id, fn) => {
      const btn = $(id);
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        fn();
      });
    };
    bindTouch("#touch-left", () => moveLane(-1));
    bindTouch("#touch-right", () => moveLane(1));
    bindTouch("#touch-jump", jump);

    window.addEventListener("keydown", (e) => {
      if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
      if (state !== "running" && !(state === "paused" && ["p", "P"].includes(e.key))) return;
      if (["ArrowLeft", "a", "A"].includes(e.key)) {
        e.preventDefault();
        moveLane(-1);
      } else if (["ArrowRight", "d", "D"].includes(e.key)) {
        e.preventDefault();
        moveLane(1);
      } else if (["ArrowUp", "w", "W", " "].includes(e.key)) {
        e.preventDefault();
        jump();
      } else if (["p", "P"].includes(e.key)) {
        togglePause();
      }
    });

    syncHud();
    // Preload Three.js quietly in background so switching to 3D Game is fast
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
        if (state === "running") togglePause();
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      },
    };
  })();

  /* ==================== SCROLL-SPY & SCROLL-DRIVEN 60 FPS FX ==================== */
  const techStage = $("#tech-stack-stage");
  const techChips = $$(".tech-chip");
  const kineticCard = $("#kinetic-banner-card");
  const kineticChars = $$(".k-char");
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

    // 2. Tech Stack Scatter animation tied to scroll progress
    if (techStage && techChips.length > 0) {
      if (prefersReducedMotion) {
        techChips.forEach((chip) => {
          chip.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
        });
      } else {
        const r = techStage.getBoundingClientRect();
        // 0 when centered, fans out as user scrolls past/around center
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

    // 3. Kinetic Letter-Distortion / Stretch Text Animation
    if (kineticCard && kineticChars.length > 0) {
      if (prefersReducedMotion) {
        kineticChars.forEach((ch) => {
          ch.style.transform = "translate3d(0, 0, 0)";
          ch.style.opacity = "1";
        });
      } else {
        const r = kineticCard.getBoundingClientRect();
        // Progress 0 (below fold) -> 1 (settled comfortably in viewport)
        const raw = (vh * 0.94 - r.top) / (vh * 0.52);
        const p = Math.max(0, Math.min(1, raw));
        const inv = 1 - p;
        const count = kineticChars.length;

        kineticChars.forEach((ch, i) => {
          const norm = (i / Math.max(1, count - 1)) - 0.5;
          const ty = inv * (36 + Math.abs(norm) * 44);
          const rx = inv * 52;
          const ry = inv * norm * 65;
          const sx = 1 + inv * 0.42;
          const sy = Math.max(0.45, 1 - inv * 0.46);
          const op = Math.min(1, p * 1.35);
          ch.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
          ch.style.opacity = op.toFixed(3);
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
