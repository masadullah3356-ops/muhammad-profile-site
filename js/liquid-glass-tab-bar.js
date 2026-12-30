/* ==========================================================================
   LiquidGlassTabBar — Unified Grid-Aligned Spring Optical Glass Engine
   Exact CSS grid slot alignment, clamped lens inside [padX, barW - padX],
   synced evenodd cutout & inner magnified layer, rubber-band overscroll,
   velocity stretch/squash, keyboard nav, ResizeObserver & reduced motion.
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

  function rubberBandClamp(val, min, max) {
    if (val < min) {
      return min - 24 * (1 - Math.exp(-(min - val) / 48));
    }
    if (val > max) {
      return max + 24 * (1 - Math.exp(-(val - max) / 48));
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

    // Dynamic equal-width CSS Grid columns for exact track & slot alignment
    containerEl.style.setProperty("--lgtb-cols", String(items.length));

    const baseTabsEl = document.createElement("div");
    baseTabsEl.className = "lgtb-base-tabs";
    items.forEach((it) => baseTabsEl.appendChild(it.button));

    const lensEl = document.createElement("div");
    lensEl.className = "lgtb-lens";
    lensEl.setAttribute("aria-hidden", "true");
    const lensRimEl = document.createElement("span");
    lensRimEl.className = "lgtb-lens-rim";
    lensEl.appendChild(lensRimEl);

    const MAG_PAD_X = 0;
    const MAG_PAD_Y = 14;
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

    let slots = [];
    let barW = 0;
    let barH = 0;
    let padX = 4;
    let padY = 4;
    let minLeft = 4;
    let maxRight = 100;
    let hasMeasured = false;

    let x = 4;
    let vx = 0;
    let targetX = 4;

    let w = 72;
    let vw = 0;
    let targetW = 72;

    let lift = 0;
    let vLift = 0;
    let targetLift = 0;

    let rafId = null;
    let lastTs = 0;
    let tapFlightTimer = null;

    let pointerActive = false;
    let dragging = false;
    let activePointerId = null;
    let downTime = 0;
    let downClientX = 0;
    let downLocalX = 0;
    let startLensX = 0;
    let maxDragDist = 0;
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

      const cs = window.getComputedStyle(containerEl);
      padX = parseFloat(cs.paddingLeft) || 4;
      padY = parseFloat(cs.paddingTop) || 4;

      // Prefer layout offsetWidth/offsetHeight so parent 3D transforms never skew slot metrics
      barW = containerEl.clientWidth;
      barH = containerEl.clientHeight;
      if (barW <= 0 || barH <= 0) return false;

      magTrackEl.style.width = `${barW.toFixed(2)}px`;
      magTrackEl.style.height = `${barH.toFixed(2)}px`;

      const baseLeft = baseTabsEl.offsetLeft;
      const baseTop = baseTabsEl.offsetTop;

      slots = items.map((it, idx) => {
        const left = baseLeft + it.button.offsetLeft;
        const top = baseTop + it.button.offsetTop;
        const width = it.button.offsetWidth;
        const height = it.button.offsetHeight;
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
      minLeft = Math.max(padX, slots[0].left);
      const last = slots[slots.length - 1];
      maxRight = Math.min(barW - padX, last.left + last.width);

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
      const liftRatio = visualLift / 1.15;

      // Exaggerated velocity stretch & squash + dramatic lift expansion
      const velNorm = isReduced ? 0 : Math.min(1, Math.abs(vx) / 1050);
      const velStretchX = 1 + velNorm * 0.42 * visualLift;
      const velSquashY = 1 - velNorm * 0.22 * visualLift;

      const restH = Math.max(20, barH - padY * 2);
      const liftedH = barH + 22;
      const rawLensW = (w + 32 * liftRatio) * velStretchX;
      const rawLensH = (restH + (liftedH - restH) * liftRatio) * velSquashY;

      // Flush inside [padX, barW - padX] at rest; symmetric overscroll during lift/drag
      const overscrollPad = dragging || pointerActive ? 24 : 18 * visualLift;
      const maxInnerW = Math.max(20, barW - padX * 2 + overscrollPad * 2);
      const lensW = Math.max(20, Math.min(rawLensW, maxInnerW));
      const lensH = Math.max(20, rawLensH);

      const cx = x + w / 2;
      const minBx = padX - overscrollPad;
      const maxBx = barW - padX + overscrollPad - lensW;
      const bx = Math.max(minBx, Math.min(maxBx, cx - lensW / 2));
      const by = (barH - lensH) / 2;

      lensEl.style.width = `${lensW.toFixed(2)}px`;
      lensEl.style.height = `${lensH.toFixed(2)}px`;
      lensEl.style.transform = `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0)`;
      lensEl.style.setProperty("--lift", visualLift.toFixed(3));

      // Sync exact evenodd base cutout to the same clamped (bx, by, lensW, lensH)
      const outerCover = `M-80,-60 H${(barW + 80).toFixed(1)} V${(barH + 60).toFixed(1)} H-80 Z`;
      const cutoutPill = roundedRectPath(bx, by, lensW, lensH, lensH / 2);
      const baseClip = `path(evenodd, "${outerCover} ${cutoutPill}")`;
      baseTabsEl.style.clipPath = baseClip;
      baseTabsEl.style.webkitClipPath = baseClip;

      // Sync magnified inner active layer to the exact same clamped (bx, by, lensW, lensH)
      const magPill = roundedRectPath(bx + MAG_PAD_X, by + MAG_PAD_Y, lensW, lensH, lensH / 2);
      const magClip = `path("${magPill}")`;
      magLayerEl.style.clipPath = magClip;
      magLayerEl.style.webkitClipPath = magClip;

      const magScale = isReduced ? 1 : 1 + 0.24 * visualLift;
      const magOriginX = bx + lensW / 2;
      const magOriginY = by + lensH / 2;
      magTrackEl.style.transformOrigin = `${magOriginX.toFixed(2)}px ${magOriginY.toFixed(2)}px`;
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

      // Juicy position spring with looser damping for organic rebound
      const stiffX = dragging ? 420 : 240;
      const dampX = dragging ? 24 : 16.5;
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
      if (!frame || containerEl.offsetWidth <= frame.clientWidth + 2) return;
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
      targetLift = 1.15;
      clearTimeout(tapFlightTimer);
      tapFlightTimer = setTimeout(() => {
        if (!pointerActive) {
          targetLift = 0;
          kick();
        }
      }, 260);
    }

    function selectIndex(nextIdx, { silent = false, quickTapLift = false, focusTab = false } = {}) {
      if (nextIdx < 0 || nextIdx >= items.length) return;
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

      if (!silent && typeof onChange === "function") {
        onChange(items[nextIdx].id, nextIdx);
      }
    }

    containerEl.addEventListener("pointerdown", (e) => {
      if (!enabled()) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      measure();
      if (slots.length === 0) return;

      const rect = baseTabsEl.getBoundingClientRect();
      const trackWidth = Math.max(1, baseTabsEl.offsetWidth || rect.width);
      const localX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * trackWidth + baseTabsEl.offsetLeft;

      pointerActive = true;
      dragging = false;
      activePointerId = e.pointerId;
      downTime = performance.now();
      downClientX = e.clientX;
      downLocalX = localX;
      maxDragDist = 0;
      clearTimeout(tapFlightTimer);

      const lensCenter = x + w / 2;
      const insideLens = Math.abs(localX - lensCenter) <= w * 0.58;
      const maxStartLeft = Math.max(minLeft, maxRight - w);
      startLensX = insideLens
        ? x
        : Math.max(minLeft, Math.min(maxStartLeft, localX - w / 2));

      try {
        containerEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      if (!reducedMotionQuery.matches) {
        targetLift = 1.15;
      }
      kick();
    });

    containerEl.addEventListener("pointermove", (e) => {
      if (!pointerActive || e.pointerId !== activePointerId || !enabled()) return;
      const rect = baseTabsEl.getBoundingClientRect();
      const trackWidth = Math.max(1, baseTabsEl.offsetWidth || rect.width);
      const scaleX = trackWidth / Math.max(1, rect.width);
      const deltaX = (e.clientX - downClientX) * scaleX;
      const dist = Math.abs(deltaX);
      if (dist > maxDragDist) maxDragDist = dist;

      if (!dragging && maxDragDist >= 3) {
        dragging = true;
        containerEl.classList.add("is-dragging");
      }

      if (dragging) {
        // Non-inverted drag math: deltaX < 0 moves left, deltaX > 0 moves right
        const rawLeft = startLensX + deltaX;
        const nearIdx = nearestSlotIndex(rawLeft + w / 2);
        const slotW = slots[nearIdx] ? slots[nearIdx].width : w;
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

      const rect = baseTabsEl.getBoundingClientRect();
      const trackWidth = Math.max(1, baseTabsEl.offsetWidth || rect.width);
      const upLocalX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * trackWidth + baseTabsEl.offsetLeft;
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
        const projectedX = targetX + vx * 0.03;
        const snapIdx = nearestSlotIndex(projectedX + targetW / 2);
        targetLift = 0;
        selectIndex(snapIdx, { silent: false, quickTapLift: false, focusTab: true });
      } else {
        const heldIdx = slotIndexAtPoint(upLocalX);
        targetLift = 0;
        selectIndex(heldIdx, { silent: false, quickTapLift: false, focusTab: false });
      }
    }

    containerEl.addEventListener("pointerup", (e) => finishPointer(e, false));
    containerEl.addEventListener("pointercancel", (e) => finishPointer(e, true));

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

    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(() => {
        if (pointerActive || dragging) return;
        if (measure()) kick();
      });
      ro.observe(containerEl);
    }
    window.addEventListener(
      "resize",
      () => {
        if (pointerActive || dragging) return;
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
        if (pointerActive || dragging) return;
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
      isDragging() {
        return pointerActive || dragging;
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

  // Delegated expanding glass ripple on pointerdown for standalone .lg-glass-btn controls
  const GLASS_BTN_SELECTOR =
    ".lg-glass-btn, .glass-btn, .btn, .text-btn, .live-mood-chip, .mobile-menu-btn, .notes-clear-btn, .corner-mood-list button, .icon-close, .sports-link, .corner-toggle.shiny-btn";

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (reducedMotionQuery.matches) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const btn = e.target && typeof e.target.closest === "function" && e.target.closest(GLASS_BTN_SELECTOR);
      if (!btn || btn.disabled || btn.getAttribute("aria-disabled") === "true") return;
      const r = btn.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const size = Math.max(r.width, r.height) * 2.1;
      const ripple = document.createElement("span");
      ripple.className = "lg-btn-ripple";
      ripple.style.width = `${size.toFixed(1)}px`;
      ripple.style.height = `${size.toFixed(1)}px`;
      ripple.style.left = `${(e.clientX - r.left - size / 2).toFixed(1)}px`;
      ripple.style.top = `${(e.clientY - r.top - size / 2).toFixed(1)}px`;
      btn.appendChild(ripple);
      const cleanup = () => ripple.remove();
      ripple.addEventListener("animationend", cleanup, { once: true });
      setTimeout(cleanup, 540);
    },
    { passive: true }
  );

  // Delegated cursor-tracked optical sheen (--mx, --my)
  document.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      const el =
        e.target &&
        typeof e.target.closest === "function" &&
        e.target.closest(`${GLASS_BTN_SELECTOR}, .lgtb-track`);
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
