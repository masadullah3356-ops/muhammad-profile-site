/* ==========================================================================
   LiquidGlassTabBar — Vanilla JS Port of @pedro21062014 LiquidGlassTabBar
   Spring-physics sliding & lifting optical glass lens with rubber-band
   overscroll, velocity stretch/squash, evenodd base cutout, and 1 + 0.16*lift
   inner optical magnification. Zero dependencies, 60 FPS GPU-composited.
   ========================================================================== */

(() => {
  "use strict";

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  function roundedRectPath(x, y, w, h, r) {
    if (w <= 0 || h <= 0) return "";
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

  // Exact rubber-band overscroll formula at both ends
  function rubberBandClamp(val, min, max) {
    if (val < min) {
      return min - 14 * (1 - Math.exp(-(min - val) / 42));
    }
    if (val > max) {
      return max + 14 * (1 - Math.exp(-(val - max) / 42));
    }
    return val;
  }

  function extractButtonId(btn, fallbackIdx) {
    return (
      btn.dataset.tabId ||
      btn.dataset.nav ||
      btn.dataset.setMood ||
      btn.dataset.difficulty ||
      btn.dataset.notesFilter ||
      btn.dataset.galleryFilter ||
      btn.dataset.sportsFilter ||
      String(fallbackIdx)
    );
  }

  function initLiquidGlassTabBar(containerEl, options = {}) {
    if (!containerEl) return null;
    if (containerEl.__lgtbInstance) return containerEl.__lgtbInstance;

    const { items: passedItems = null, initialId = null, onChange = null, isEnabled = null } = options;
    const enabled = () => (typeof isEnabled === "function" ? Boolean(isEnabled()) : true);

    containerEl.classList.add("lgtb-track");
    if (!containerEl.getAttribute("role")) {
      containerEl.setAttribute("role", "tablist");
    }

    // Hydrate existing <button> tabs or build from items
    let tabButtons = Array.from(containerEl.querySelectorAll("button"));
    if (tabButtons.length === 0 && Array.isArray(passedItems) && passedItems.length > 0) {
      tabButtons = passedItems.map((item) => {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.tabId = String(item.id);
        b.textContent = item.label;
        return b;
      });
    }

    if (tabButtons.length === 0) return null;

    const items = tabButtons.map((btn, idx) => {
      const spec = Array.isArray(passedItems) && passedItems[idx] ? passedItems[idx] : null;
      const id = spec && spec.id !== undefined ? String(spec.id) : extractButtonId(btn, idx);
      const labelHtml = spec && spec.label !== undefined ? spec.label : btn.innerHTML.trim();
      btn.dataset.tabId = id;
      btn.classList.add("lgtb-tab");
      btn.setAttribute("role", "tab");
      if (spec && spec.label !== undefined && btn.textContent.trim() === "") {
        btn.textContent = spec.label;
      }
      return { id, labelHtml, button: btn };
    });

    // Clear container and mount the 3 optical layers:
    // 1. .lgtb-base-tabs (inactive labels punched out under lens with evenodd clip-path)
    // 2. .lgtb-lens (physical lifting/stretching frosted optical lens with specular & chromatic rim)
    // 3. .lgtb-mag-layer (clipped active labels magnified by 1 + 0.16 * visualLift)
    const baseTabsEl = document.createElement("div");
    baseTabsEl.className = "lgtb-base-tabs";
    items.forEach((it) => baseTabsEl.appendChild(it.button));

    const lensEl = document.createElement("div");
    lensEl.className = "lgtb-lens";
    lensEl.setAttribute("aria-hidden", "true");
    const lensRimEl = document.createElement("span");
    lensRimEl.className = "lgtb-lens-rim";
    lensEl.appendChild(lensRimEl);

    const MAG_PAD = 28;
    const magLayerEl = document.createElement("div");
    magLayerEl.className = "lgtb-mag-layer";
    magLayerEl.setAttribute("aria-hidden", "true");

    const magTrackEl = document.createElement("div");
    magTrackEl.className = "lgtb-mag-track";
    const magLabels = items.map((it) => {
      const span = document.createElement("span");
      span.className = "lgtb-mag-label";
      span.innerHTML = it.button.innerHTML;
      magTrackEl.appendChild(span);
      return span;
    });
    magLayerEl.appendChild(magTrackEl);

    containerEl.innerHTML = "";
    containerEl.appendChild(baseTabsEl);
    containerEl.appendChild(lensEl);
    containerEl.appendChild(magLayerEl);

    // Determine initial active index
    let activeIdx = 0;
    if (initialId !== null && initialId !== undefined) {
      const found = items.findIndex((it) => it.id === String(initialId));
      if (found >= 0) activeIdx = found;
    } else {
      const domActive = items.findIndex((it) => it.button.classList.contains("is-active"));
      if (domActive >= 0) activeIdx = domActive;
    }

    function syncAriaStates() {
      items.forEach((it, idx) => {
        const isAct = idx === activeIdx;
        it.button.classList.toggle("is-active", isAct);
        it.button.setAttribute("aria-selected", String(isAct));
        it.button.setAttribute("tabindex", isAct ? "0" : "-1");
        if (magLabels[idx]) {
          magLabels[idx].classList.toggle("is-current", isAct);
        }
      });
    }
    syncAriaStates();

    // Layout & Spring Physics State
    let slots = [];
    let barW = 0;
    let barH = 0;
    let minLeft = 4;
    let maxRight = 100;
    let hasMeasured = false;

    let x = 0;
    let vx = 0;
    let targetX = 0;

    let w = 72;
    let vw = 0;
    let targetW = 72;

    let lift = 0;
    let vLift = 0;
    let targetLift = 0;

    let rafId = null;
    let lastTs = 0;
    let tapFlightTimer = null;

    // Pointer / Drag State
    let pointerActive = false;
    let dragging = false;
    let activePointerId = null;
    let downTime = 0;
    let downLocalX = 0;
    let maxDragDist = 0;
    let grabOffset = 0;
    let suppressSyntheticClick = false;

    function clearDisabledInlineStyles() {
      containerEl.classList.remove("is-ready", "is-dragging");
      baseTabsEl.style.clipPath = "";
      baseTabsEl.style.webkitClipPath = "";
      magLayerEl.style.clipPath = "";
      magLayerEl.style.webkitClipPath = "";
    }

    function measure() {
      if (!enabled() || containerEl.offsetWidth === 0 || containerEl.offsetHeight === 0) {
        clearDisabledInlineStyles();
        return false;
      }

      const barRect = containerEl.getBoundingClientRect();
      barW = barRect.width;
      barH = barRect.height;
      if (barW <= 0 || barH <= 0) return false;

      magTrackEl.style.width = `${barW.toFixed(2)}px`;
      magTrackEl.style.height = `${barH.toFixed(2)}px`;

      slots = items.map((it, idx) => {
        const r = it.button.getBoundingClientRect();
        const left = r.left - barRect.left;
        const top = r.top - barRect.top;
        const width = r.width;
        const height = r.height;
        const ml = magLabels[idx];
        if (ml) {
          ml.style.left = `${left.toFixed(2)}px`;
          ml.style.top = `${top.toFixed(2)}px`;
          ml.style.width = `${width.toFixed(2)}px`;
          ml.style.height = `${height.toFixed(2)}px`;
        }
        return {
          id: it.id,
          left,
          width,
          center: left + width / 2,
        };
      });

      if (slots.length === 0) return false;
      minLeft = slots[0].left;
      const last = slots[slots.length - 1];
      maxRight = last.left + last.width;

      const curSlot = slots[activeIdx] || slots[0];
      if (!dragging) {
        targetX = curSlot.left;
        targetW = curSlot.width;
      }

      if (!hasMeasured) {
        x = targetX;
        w = targetW;
        vx = 0;
        vw = 0;
        hasMeasured = true;
      }

      containerEl.classList.add("is-ready");
      renderVisuals();
      return true;
    }

    function renderVisuals() {
      if (!enabled() || slots.length === 0 || barW <= 0 || barH <= 0) return;

      const isReduced = reducedMotionQuery.matches;
      const visualLift = isReduced ? 0 : Math.max(0, lift);

      // Velocity Stretch & Squash + Lifted Size Growth
      // Rest: (slotWidth, barHeight - 8) -> Lifted: (slotWidth + 24, barHeight + 18)
      const velNorm = isReduced ? 0 : Math.min(1, Math.abs(vx) / 1150);
      const velStretchX = 1 + velNorm * 0.28 * visualLift;
      const velSquashY = 1 - velNorm * 0.14 * visualLift;

      const restH = Math.max(20, barH - 8);
      const liftedH = barH + 18;
      const baseW = w + 24 * visualLift;
      const baseH = restH + (liftedH - restH) * visualLift;

      const lensW = Math.max(24, baseW * velStretchX);
      const lensH = Math.max(20, baseH * velSquashY);

      const cx = x + w / 2;
      const cy = barH / 2;
      const lx = cx - lensW / 2;
      const ly = cy - lensH / 2;

      lensEl.style.width = `${lensW.toFixed(2)}px`;
      lensEl.style.height = `${lensH.toFixed(2)}px`;
      lensEl.style.transform = `translate3d(${lx.toFixed(2)}px, ${ly.toFixed(2)}px, 0)`;
      lensEl.style.setProperty("--lift", visualLift.toFixed(3));

      // Punch out resting base labels directly beneath the moving optical lens
      const outerCover = `M-80,-60 H${(barW + 80).toFixed(1)} V${(barH + 60).toFixed(1)} H-80 Z`;
      const cutoutPill = roundedRectPath(lx, ly, lensW, lensH, lensH / 2);
      const baseClip = `path(evenodd, "${outerCover} ${cutoutPill}")`;
      baseTabsEl.style.clipPath = baseClip;
      baseTabsEl.style.webkitClipPath = baseClip;

      // Clip & optically magnify inner active labels by (1 + 0.16 * visualLift)
      const magPill = roundedRectPath(lx + MAG_PAD, ly + MAG_PAD, lensW, lensH, lensH / 2);
      const magClip = `path("${magPill}")`;
      magLayerEl.style.clipPath = magClip;
      magLayerEl.style.webkitClipPath = magClip;

      const magScale = isReduced ? 1 : 1 + 0.16 * visualLift;
      magTrackEl.style.transformOrigin = `${cx.toFixed(2)}px ${cy.toFixed(2)}px`;
      magTrackEl.style.transform = `scale(${magScale.toFixed(4)})`;
    }

    function stepSpring(ts) {
      if (!enabled()) {
        rafId = null;
        clearDisabledInlineStyles();
        return;
      }

      const dt = Math.min((ts - lastTs) / 1000, 0.032) || 0.016;
      lastTs = ts;

      if (reducedMotionQuery.matches) {
        x = targetX;
        w = targetW;
        lift = 0;
        vx = 0;
        vw = 0;
        vLift = 0;
        renderVisuals();
        rafId = null;
        return;
      }

      // Position spring: stiffness = dragging ? 540 : 280, damping = dragging ? 31 : 20.5
      const stiffX = dragging ? 540 : 280;
      const dampX = dragging ? 31 : 20.5;
      const ax = (targetX - x) * stiffX - vx * dampX;
      vx += ax * dt;
      x += vx * dt;

      const aw = (targetW - w) * stiffX - vw * dampX;
      vw += aw * dt;
      w += vw * dt;

      // Lift spring: stiffness = targetLift > lift ? 420 : 280, damping = targetLift > lift ? 23 : 22
      const rising = targetLift > lift;
      const stiffL = rising ? 420 : 280;
      const dampL = rising ? 23 : 22;
      const al = (targetLift - lift) * stiffL - vLift * dampL;
      vLift += al * dt;
      lift += vLift * dt;

      renderVisuals();

      const settled =
        !pointerActive &&
        Math.abs(targetX - x) < 0.08 &&
        Math.abs(vx) < 0.35 &&
        Math.abs(targetW - w) < 0.08 &&
        Math.abs(vw) < 0.35 &&
        Math.abs(targetLift - lift) < 0.004 &&
        Math.abs(vLift) < 0.02;

      if (!settled) {
        rafId = requestAnimationFrame(stepSpring);
      } else {
        x = targetX;
        w = targetW;
        lift = targetLift;
        vx = 0;
        vw = 0;
        vLift = 0;
        renderVisuals();
        rafId = null;
      }
    }

    function kick() {
      if (!enabled()) return;
      if (slots.length === 0) measure();
      if (rafId === null) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(stepSpring);
      }
    }

    function nearestSlotIndex(centerX) {
      let best = 0;
      let bestDist = Infinity;
      for (let i = 0; i < slots.length; i++) {
        const d = Math.abs(centerX - slots[i].center);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
      return best;
    }

    function slotIndexAtPoint(localX) {
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        if (localX >= s.left - 2 && localX <= s.left + s.width + 2) {
          return i;
        }
      }
      return nearestSlotIndex(localX);
    }

    function ensureActiveTabVisibleInScrollFrame(idx) {
      const frame = containerEl.closest(".lgtb-scroll-frame");
      if (!frame || frame.scrollWidth <= frame.clientWidth + 2) return;
      const slot = slots[idx];
      if (!slot) return;
      const desiredScroll = slot.center - frame.clientWidth / 2;
      frame.scrollTo({
        left: Math.max(0, desiredScroll),
        behavior: reducedMotionQuery.matches ? "auto" : "smooth",
      });
    }

    function triggerQuickTapLift() {
      if (reducedMotionQuery.matches) {
        targetLift = 0;
        return;
      }
      targetLift = 1;
      clearTimeout(tapFlightTimer);
      tapFlightTimer = setTimeout(() => {
        if (!pointerActive) {
          targetLift = 0;
          kick();
        }
      }, 210);
    }

    function selectIndex(nextIdx, { silent = false, quickTapLift = false, focusTab = false } = {}) {
      if (nextIdx < 0 || nextIdx >= items.length) return;
      const changed = nextIdx !== activeIdx;
      activeIdx = nextIdx;
      syncAriaStates();

      if (enabled()) {
        if (slots.length === 0) measure();
        const slot = slots[nextIdx];
        if (slot) {
          targetX = slot.left;
          targetW = slot.width;
        }
        if (quickTapLift) {
          triggerQuickTapLift();
        } else if (!pointerActive) {
          targetLift = 0;
        }
        ensureActiveTabVisibleInScrollFrame(nextIdx);
        kick();
      }

      if (focusTab && items[nextIdx]) {
        items[nextIdx].button.focus({ preventScroll: true });
      }

      if (!silent && typeof onChange === "function" && (changed || !silent)) {
        onChange(items[nextIdx].id, nextIdx);
      }
    }

    // Pointer Capture & Real-Time Drag-to-Slide
    containerEl.addEventListener("pointerdown", (e) => {
      if (!enabled()) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      measure();
      if (slots.length === 0) return;

      const rect = containerEl.getBoundingClientRect();
      const localX = e.clientX - rect.left;

      pointerActive = true;
      dragging = false;
      activePointerId = e.pointerId;
      downTime = performance.now();
      downLocalX = localX;
      maxDragDist = 0;
      clearTimeout(tapFlightTimer);

      const lensCenter = x + w / 2;
      const insideLens = Math.abs(localX - lensCenter) <= w * 0.58;
      grabOffset = insideLens ? localX - lensCenter : 0;

      try {
        containerEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if environment lacks pointer capture
      }

      if (!reducedMotionQuery.matches) {
        targetLift = 1;
      }
      kick();
    });

    containerEl.addEventListener("pointermove", (e) => {
      if (!pointerActive || e.pointerId !== activePointerId || !enabled()) return;
      const rect = containerEl.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const dist = Math.abs(localX - downLocalX);
      if (dist > maxDragDist) maxDragDist = dist;

      if (!dragging && maxDragDist >= 3) {
        dragging = true;
        containerEl.classList.add("is-dragging");
      }

      if (dragging) {
        const desiredCenter = localX - grabOffset;
        const nearIdx = nearestSlotIndex(desiredCenter);
        const slotW = slots[nearIdx] ? slots[nearIdx].width : w;
        const rawLeft = desiredCenter - slotW / 2;
        const maxLeft = Math.max(minLeft, maxRight - slotW);

        targetX = rubberBandClamp(rawLeft, minLeft, maxLeft);
        targetW = slotW;
        kick();
      }
    });

    function finishPointer(e, isCancel) {
      if (!pointerActive || (e.pointerId !== undefined && e.pointerId !== activePointerId)) return;

      try {
        if (e.pointerId !== undefined && containerEl.hasPointerCapture(e.pointerId)) {
          containerEl.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }

      const rect = containerEl.getBoundingClientRect();
      const upLocalX = e.clientX - rect.left;
      const elapsed = performance.now() - downTime;
      const wasQuickTap = !isCancel && elapsed < 240 && maxDragDist < 3;
      const wasDragging = dragging;

      pointerActive = false;
      dragging = false;
      activePointerId = null;
      containerEl.classList.remove("is-dragging");

      suppressSyntheticClick = true;
      setTimeout(() => {
        suppressSyntheticClick = false;
      }, 90);

      if (isCancel) {
        const curSlot = slots[activeIdx] || slots[0];
        if (curSlot) {
          targetX = curSlot.left;
          targetW = curSlot.width;
        }
        targetLift = 0;
        kick();
        return;
      }

      if (wasQuickTap) {
        const tappedIdx = slotIndexAtPoint(upLocalX);
        selectIndex(tappedIdx, { silent: false, quickTapLift: true, focusTab: false });
      } else if (wasDragging) {
        // Velocity-projected snap to nearest slot: projectedX = targetX + vx * 0.03
        const projectedX = targetX + vx * 0.03;
        const snapIdx = nearestSlotIndex(projectedX + targetW / 2);
        targetLift = 0;
        selectIndex(snapIdx, { silent: false, quickTapLift: false, focusTab: true });
      } else {
        // Long press without drag (>240ms, <3px): select slot under pointer and settle lift
        const heldIdx = slotIndexAtPoint(upLocalX);
        targetLift = 0;
        selectIndex(heldIdx, { silent: false, quickTapLift: false, focusTab: false });
      }
    }

    containerEl.addEventListener("pointerup", (e) => finishPointer(e, false));
    containerEl.addEventListener("pointercancel", (e) => finishPointer(e, true));

    // Handle keyboard Enter/Space, programmatic .click(), and mobile vertical drawer (!enabled())
    items.forEach((it, idx) => {
      it.button.addEventListener("click", (e) => {
        if (suppressSyntheticClick && enabled()) {
          e.preventDefault();
          return;
        }
        selectIndex(idx, {
          silent: false,
          quickTapLift: enabled(),
          focusTab: false,
        });
      });
    });

    // Keyboard navigation: ArrowLeft, ArrowRight, Home, End
    containerEl.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      const focusedIdx = items.findIndex((it) => it.button === document.activeElement);
      const base = focusedIdx >= 0 ? focusedIdx : activeIdx;
      let next = base;
      if (e.key === "ArrowRight") next = (base + 1) % items.length;
      else if (e.key === "ArrowLeft") next = (base - 1 + items.length) % items.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = items.length - 1;

      e.preventDefault();
      selectIndex(next, { silent: false, quickTapLift: true, focusTab: true });
    });

    // ResizeObserver & font-load re-measurement for 1280px+ and 390px
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(() => {
        if (measure()) kick();
      });
      ro.observe(containerEl);
    }
    window.addEventListener(
      "resize",
      () => {
        if (measure()) kick();
      },
      { passive: true }
    );

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (measure()) kick();
      });
    }

    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", () => {
        if (measure()) kick();
      });
    }

    requestAnimationFrame(() => {
      measure();
    });

    const api = {
      setActive(id, { silent = true, pulseLift = false } = {}) {
        const idx = items.findIndex((it) => it.id === String(id));
        if (idx === -1) return;
        const changed = idx !== activeIdx;
        if (!changed && hasMeasured) return;
        selectIndex(idx, {
          silent,
          quickTapLift: pulseLift && changed,
          focusTab: false,
        });
      },
      getActiveId() {
        return items[activeIdx] ? items[activeIdx].id : null;
      },
      refreshLabels() {
        items.forEach((it, idx) => {
          if (magLabels[idx]) magLabels[idx].innerHTML = it.button.innerHTML;
        });
        measure();
      },
      measure,
    };

    containerEl.__lgtbInstance = api;
    return api;
  }

  // Delegated cursor-tracked optical sheen (--mx, --my) for every .lg-glass-btn and .lgtb-track
  document.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      const el =
        e.target &&
        typeof e.target.closest === "function" &&
        e.target.closest(".lg-glass-btn, .lgtb-track");
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      el.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(1)}px`);
      el.style.setProperty("--my", `${(e.clientY - r.top).toFixed(1)}px`);
    },
    { passive: true }
  );

  window.initLiquidGlassTabBar = initLiquidGlassTabBar;
})();
