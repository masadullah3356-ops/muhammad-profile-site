/* ==========================================================================
   HoloMosaic — Scoped WebGL2 Holographic Tile Mosaic Background (js/holo-mosaic.js)
   Active ONLY when body[data-mood="original"] is active.
   - WebGL2 shader: MAX_WAVES = 6, MAX_RENDER_DIM = 2400, TILE_PX = 52
   - KHR_parallel_shader_compile, DPR <= 2, ResizeObserver, IntersectionObserver
   - webglcontextlost / webglcontextrestored handling & reduced-motion support
   - Original Palette: #2E282A base, #FAD8D6 metalColor, #17BEBB / #EF3E36 / #EDB88B
   ========================================================================== */

(() => {
  "use strict";

  const MAX_WAVES = 6;
  const MAX_RENDER_DIM = 2400;
  const TILE_PX = 52;

  const UNIFORMS = {
    color: [46 / 255, 40 / 255, 42 / 255],          // #2E282A Shadow Grey
    metalColor: [250 / 255, 216 / 255, 214 / 255], // #FAD8D6 Soft Blush
    intensity: 1.1,
    glitter: 0.65,
    sheen: 0.75,
    speed: 0.45,
    opacity: 0.85,
  };

  const IGNORE_INTERACTIVE = 'a, button, input, textarea, select, label, [role="button"], #hockey-viewport, #hockey-canvas, #hockey-canvas-2d';

  const VERT_SRC = `#version 300 es
    in vec2 aPos;
    out vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `#version 300 es
    precision highp float;
    in vec2 vUv;
    out vec4 fragColor;

    uniform vec2 uResolution;
    uniform float uTime;
    uniform vec2 uPointer;
    uniform float uPointerActive;
    uniform vec3 uBaseColor;
    uniform vec3 uMetalColor;
    uniform float uIntensity;
    uniform float uGlitter;
    uniform float uSheen;
    uniform float uOpacity;
    uniform float uTilePx;
    uniform vec4 uWaves[${MAX_WAVES}]; // xy = uv pos, z = startTime, w = strength

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 px = vUv * uResolution;
      vec2 tileId = floor(px / uTilePx);
      vec2 tileUv = fract(px / uTilePx);

      float rnd = hash21(tileId);
      float rnd2 = hash21(tileId + 19.37);

      // Subtle beveled mosaic seam
      vec2 edgeDist = min(tileUv, 1.0 - tileUv);
      float seam = smoothstep(0.0, 0.055, min(edgeDist.x, edgeDist.y));

      // Ripple waves (up to MAX_WAVES = 6)
      float waveEnergy = 0.0;
      vec2 tileCenter = (tileId + 0.5) * uTilePx / uResolution;
      float aspect = uResolution.x / max(1.0, uResolution.y);

      for (int i = 0; i < ${MAX_WAVES}; i++) {
        vec4 wv = uWaves[i];
        if (wv.w > 0.001) {
          float age = max(0.0, uTime - wv.z);
          vec2 delta = (tileCenter - wv.xy) * vec2(aspect, 1.0);
          float dist = length(delta);
          float radius = age * 0.65;
          float ring = exp(-pow((dist - radius) * 14.0, 2.0)) * exp(-age * 1.45);
          waveEnergy += ring * wv.w;
        }
      }

      // Pointer proximity sheen
      float hoverGlow = 0.0;
      if (uPointerActive > 0.5) {
        vec2 pDelta = (tileCenter - uPointer) * vec2(aspect, 1.0);
        float pDist = length(pDelta);
        hoverGlow = exp(-pDist * 4.5) * 0.65;
      }

      // Holographic phase per tile
      float phase = rnd * 6.28318 + uTime * 0.65 + waveEnergy * 3.2 + hoverGlow * 1.8;
      vec3 teal = vec3(0.090, 0.745, 0.733);     // #17BEBB
      vec3 cinnabar = vec3(0.937, 0.243, 0.212); // #EF3E36
      vec3 sandy = vec3(0.929, 0.722, 0.545);    // #EDB88B

      vec3 holoMix = mix(teal, cinnabar, 0.5 + 0.5 * sin(phase));
      holoMix = mix(holoMix, sandy, 0.25 + 0.25 * cos(phase * 1.37 + rnd2 * 4.0));

      // Diagonal metallic sheen across tiles
      float diag = sin((tileCenter.x * 3.2 + tileCenter.y * 2.1) - uTime * 0.9 + rnd * 1.4);
      float sheenMask = smoothstep(0.35, 0.98, diag) * uSheen * 0.22;

      // Micro glitter sparkles
      float sparkle = pow(max(0.0, sin(uTime * 2.4 + rnd * 31.4) * cos(uTime * 1.7 + rnd2 * 23.1)), 12.0) * uGlitter;

      vec3 col = uBaseColor * (0.86 + 0.14 * rnd);
      col = mix(col, uMetalColor, sheenMask * 0.45);
      col += holoMix * (0.045 + waveEnergy * 0.26 + hoverGlow * 0.14 + sparkle * 0.24) * uIntensity;
      col *= mix(0.74, 1.0, seam);

      float alpha = uOpacity * (0.34 + waveEnergy * 0.25 + hoverGlow * 0.14);
      fragColor = vec4(col, clamp(alpha, 0.0, 0.92));
    }
  `;

  let initialized = false;

  function initHoloMosaic() {
    if (initialized) return;
    const container = document.getElementById("holo-mosaic-layer");
    const canvas = document.getElementById("holo-mosaic-canvas");
    if (!container || !canvas) return;
    initialized = true;

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let gl = null;
    let program = null;
    let vao = null;
    let extParallel = null;
    let compileWait = false;
    let uniformsLoc = {};

    let width = 0;
    let height = 0;
    let inView = true;
    let rafId = null;
    let startTime = performance.now();
    let lastHoverWaveAt = 0;

    const pointer = { active: 0, x: 0.5, y: 0.5 };
    const waves = Array.from({ length: MAX_WAVES }, () => [0.5, 0.5, -99, 0]);
    let waveCursor = 0;

    const isOriginalActive = () =>
      (document.body.dataset.mood || document.body.dataset.theme) === "original";

    function pushWave(uvX, uvY, strength) {
      const nowSec = (performance.now() - startTime) * 0.001 * UNIFORMS.speed;
      waves[waveCursor] = [uvX, uvY, nowSec, strength];
      waveCursor = (waveCursor + 1) % MAX_WAVES;
    }

    function compileShader(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    }

    function setupGL() {
      gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: "low-power",
      });
      if (!gl) {
        container.hidden = true;
        return false;
      }

      extParallel = gl.getExtension("KHR_parallel_shader_compile");
      const vs = compileShader(gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl.FRAGMENT_SHADER, FRAG_SRC);
      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      compileWait = Boolean(extParallel);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
      );

      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      cacheLocations();
      return true;
    }

    function cacheLocations() {
      if (!gl || !program) return;
      uniformsLoc = {
        uResolution: gl.getUniformLocation(program, "uResolution"),
        uTime: gl.getUniformLocation(program, "uTime"),
        uPointer: gl.getUniformLocation(program, "uPointer"),
        uPointerActive: gl.getUniformLocation(program, "uPointerActive"),
        uBaseColor: gl.getUniformLocation(program, "uBaseColor"),
        uMetalColor: gl.getUniformLocation(program, "uMetalColor"),
        uIntensity: gl.getUniformLocation(program, "uIntensity"),
        uGlitter: gl.getUniformLocation(program, "uGlitter"),
        uSheen: gl.getUniformLocation(program, "uSheen"),
        uOpacity: gl.getUniformLocation(program, "uOpacity"),
        uTilePx: gl.getUniformLocation(program, "uTilePx"),
        uWaves: gl.getUniformLocation(program, "uWaves[0]"),
      };
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 800;
      width = Math.min(MAX_RENDER_DIM, Math.max(1, Math.round(vw * dpr)));
      height = Math.min(MAX_RENDER_DIM, Math.max(1, Math.round(vh * dpr)));
      canvas.width = width;
      canvas.height = height;
      if (gl) {
        gl.viewport(0, 0, width, height);
      }
    }

    function renderFrame(now) {
      if (!gl || !program || !isOriginalActive() || !inView || document.visibilityState === "hidden") {
        rafId = null;
        return;
      }

      if (compileWait && extParallel) {
        const done = gl.getProgramParameter(program, extParallel.COMPLETION_STATUS_KHR);
        if (!done) {
          rafId = requestAnimationFrame(renderFrame);
          return;
        }
        compileWait = false;
        cacheLocations();
      }

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        rafId = null;
        return;
      }

      const tSec = reducedMotionQuery.matches
        ? 0
        : (now - startTime) * 0.001 * UNIFORMS.speed;

      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.uniform2f(uniformsLoc.uResolution, width, height);
      gl.uniform1f(uniformsLoc.uTime, tSec);
      gl.uniform2f(uniformsLoc.uPointer, pointer.x, pointer.y);
      gl.uniform1f(uniformsLoc.uPointerActive, reducedMotionQuery.matches ? 0 : pointer.active);
      gl.uniform3fv(uniformsLoc.uBaseColor, UNIFORMS.color);
      gl.uniform3fv(uniformsLoc.uMetalColor, UNIFORMS.metalColor);
      gl.uniform1f(uniformsLoc.uIntensity, UNIFORMS.intensity);
      gl.uniform1f(uniformsLoc.uGlitter, UNIFORMS.glitter);
      gl.uniform1f(uniformsLoc.uSheen, UNIFORMS.sheen);
      gl.uniform1f(uniformsLoc.uOpacity, UNIFORMS.opacity);
      gl.uniform1f(uniformsLoc.uTilePx, TILE_PX * Math.min(window.devicePixelRatio || 1, 2));

      const flatWaves = new Float32Array(MAX_WAVES * 4);
      for (let i = 0; i < MAX_WAVES; i++) {
        flatWaves[i * 4 + 0] = waves[i][0];
        flatWaves[i * 4 + 1] = waves[i][1];
        flatWaves[i * 4 + 2] = waves[i][2];
        flatWaves[i * 4 + 3] = reducedMotionQuery.matches ? 0 : waves[i][3];
      }
      gl.uniform4fv(uniformsLoc.uWaves, flatWaves);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (!reducedMotionQuery.matches) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        rafId = null;
      }
    }

    function syncVisibilityAndLoop() {
      const active = isOriginalActive();
      container.hidden = !active;
      container.style.display = active ? "block" : "none";
      if (!active) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        return;
      }
      if (gl && rafId === null && inView && document.visibilityState !== "hidden") {
        rafId = requestAnimationFrame(renderFrame);
      }
    }

    if (!setupGL()) return;
    resize();
    syncVisibilityAndLoop();

    // Forward hover & click ripples while ignoring interactive UI elements
    document.addEventListener(
      "pointermove",
      (e) => {
        if (!isOriginalActive() || reducedMotionQuery.matches || e.pointerType !== "mouse") return;
        if (e.target && typeof e.target.closest === "function" && e.target.closest(IGNORE_INTERACTIVE)) {
          pointer.active = 0;
          return;
        }
        const vw = Math.max(1, window.innerWidth);
        const vh = Math.max(1, window.innerHeight);
        pointer.x = e.clientX / vw;
        pointer.y = 1 - e.clientY / vh;
        pointer.active = 1;

        const now = performance.now();
        if (now - lastHoverWaveAt > 260) {
          lastHoverWaveAt = now;
          pushWave(pointer.x, pointer.y, 0.45);
        }
      },
      { passive: true }
    );

    document.addEventListener(
      "pointerdown",
      (e) => {
        if (!isOriginalActive() || reducedMotionQuery.matches) return;
        if (e.target && typeof e.target.closest === "function" && e.target.closest(IGNORE_INTERACTIVE)) {
          return;
        }
        const vw = Math.max(1, window.innerWidth);
        const vh = Math.max(1, window.innerHeight);
        pushWave(e.clientX / vw, 1 - e.clientY / vh, 1.0);
      },
      { passive: true }
    );

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    });

    canvas.addEventListener("webglcontextrestored", () => {
      if (setupGL()) {
        resize();
        syncVisibilityAndLoop();
      }
    });

    if ("ResizeObserver" in window) {
      new ResizeObserver(() => {
        resize();
        if (reducedMotionQuery.matches && isOriginalActive()) {
          requestAnimationFrame(renderFrame);
        }
      }).observe(document.documentElement);
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            inView = entry.isIntersecting;
            syncVisibilityAndLoop();
          });
        },
        { threshold: 0 }
      ).observe(container);
    }

    new MutationObserver(syncVisibilityAndLoop).observe(document.body, {
      attributes: true,
      attributeFilter: ["data-mood", "data-theme"],
    });

    document.addEventListener("visibilitychange", syncVisibilityAndLoop);

    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", () => {
        syncVisibilityAndLoop();
      });
    }
  }

  window.initHoloMosaic = initHoloMosaic;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initHoloMosaic, { once: true });
  } else {
    initHoloMosaic();
  }
})();
