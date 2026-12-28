"use client";

import { useEffect, useRef, type RefObject } from "react";

export type ParticleController = {
  move: (x: number, y: number) => void;
  release: () => void;
  pulse: () => void;
};

const TRAIL = 6;
const LIFE = 0.8;

const photoVertex = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 corners[4] = vec2[4](vec2(0,0), vec2(1,0), vec2(0,1), vec2(1,1));
  vUv = corners[gl_VertexID];
  gl_Position = vec4(vUv.x * 2.0 - 1.0, 1.0 - vUv.y * 2.0, 0, 1);
}`;
const photoFragment = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uTrail[6];
uniform float uRevealRadius;
uniform sampler2D uPhoto;
in vec2 vUv;
out vec4 outColor;
void main() {
  float reveal = 0.0;
  for (int i = 0; i < 6; i++) {
    float age = 1.0 - smoothstep(0.02, 0.42, uTrail[i].z);
    float d = length(vUv * uResolution - uTrail[i].xy);
    reveal = max(reveal, age * (1.0 - smoothstep(uRevealRadius * 0.18, uRevealRadius, d)));
  }
  vec4 photo = texture(uPhoto, vUv);
  outColor = vec4(photo.rgb, photo.a * reveal);
}`;
const grainVertex = `#version 300 es
precision highp float;
in vec2 aPosition;
in vec3 aGrain;
uniform vec2 uResolution;
uniform float uDpr;
uniform float uScale;
uniform float uArrival;
out vec2 vToneAlpha;
void main() {
  vec2 p = aPosition / uResolution * vec2(2,-2) + vec2(-1,1);
  gl_Position = vec4(p, 0, 1);
  // Make each stipple easier to see while lowering alpha to keep local detail.
  float size = aGrain.y * uScale * uDpr * 1.35;
  gl_PointSize = max(1.25, size);
  float arrival = smoothstep(aGrain.z, aGrain.z + 0.6, uArrival);
  vToneAlpha = vec2(aGrain.x, min(1.0, size * size * 0.54) * arrival);
}`;
const grainFragment = `#version 300 es
precision highp float;
in vec2 vToneAlpha;
out vec4 outColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float alpha = (1.0 - smoothstep(0.30, 0.5, d)) * vToneAlpha.y;
  outColor = vec4(vec3(vToneAlpha.x), alpha);
}`;

type Props = {
  pointsSrc: string;
  photoSrc: string;
  controller: RefObject<ParticleController | null>;
  onReady: (ready: boolean) => void;
};

export function PortraitParticles({ pointsSrc, photoSrc, controller, onReady }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;
    let disposed = false, raf = 0, width = 0, height = 0, dpr = 1, sourceHeight = 974, count = 0;
    let visible = false, started = false, startTime = 0, lastFrame = 0, assetsStarted = false;
    let loadController: AbortController | null = null;
    let loadedPhoto: HTMLImageElement | null = null;
    let source: DataView | null = null;
    let home = new Float32Array(0), pos = new Float32Array(0), vel = new Float32Array(0);
    const pointer = { x: 0, y: 0, px: 0, py: 0, speed: 0, last: 0, inside: false };
    const trail: { x: number; y: number; time: number }[] = [];
    const uniforms = new Float32Array(TRAIL * 3);
    const programs: WebGLProgram[] = [], buffers: WebGLBuffer[] = [], shaders: WebGLShader[] = [];
    const texture = gl.createTexture(), vao = gl.createVertexArray();
    const compile = (type: number, code: string) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("Unable to create shader");
      shaders.push(shader); gl.shaderSource(shader, code); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error("Unable to compile shader");
      return shader;
    };
    const program = (vertex: string, fragment: string) => {
      const p = gl.createProgram();
      if (!p) throw new Error("Unable to create program");
      programs.push(p);
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vertex));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fragment));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("Unable to link program");
      return p;
    };
    const cleanup = () => {
      cancelAnimationFrame(raf);
      programs.forEach((p) => gl.deleteProgram(p)); shaders.forEach((s) => gl.deleteShader(s));
      buffers.forEach((b) => gl.deleteBuffer(b)); gl.deleteTexture(texture); gl.deleteVertexArray(vao);
    };
    let photoProgram: WebGLProgram, grainProgram: WebGLProgram;
    try {
      photoProgram = program(photoVertex, photoFragment);
      grainProgram = program(grainVertex, grainFragment);
    } catch { cleanup(); return; }
    const posBuffer = gl.createBuffer(), grainBuffer = gl.createBuffer();
    if (!posBuffer || !grainBuffer || !texture || !vao) { cleanup(); return; }
    buffers.push(posBuffer, grainBuffer);
    const radius = () => Math.min(100, Math.max(45, Math.min(width, height) * 0.24))
      * (1 + Math.min(1, pointer.speed / 2500));
    const revealRadius = () => Math.min(54, Math.max(30, Math.min(width, height) * 0.11))
      * (1 + Math.min(0.25, pointer.speed / 7000));

    const draw = (now: number) => {
      const time = started ? (now - startTime) / 1000 : 0;
      for (let i = 0; i < TRAIL; i++) {
        const point = trail[i];
        uniforms[i * 3] = point ? point.x * width : 0;
        uniforms[i * 3 + 1] = point ? point.y * height : 0;
        uniforms[i * 3 + 2] = point ? (pointer.inside && i === 0 ? 0 : (now - point.time) / 1000) : LIFE + 1;
      }
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(vao);
      gl.useProgram(photoProgram);
      gl.uniform2f(gl.getUniformLocation(photoProgram, "uResolution"), width, height);
      gl.uniform1f(gl.getUniformLocation(photoProgram, "uRevealRadius"), revealRadius());
      gl.uniform3fv(gl.getUniformLocation(photoProgram, "uTrail[0]"), uniforms);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(gl.getUniformLocation(photoProgram, "uPhoto"), 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.useProgram(grainProgram);
      gl.uniform2f(gl.getUniformLocation(grainProgram, "uResolution"), width, height);
      gl.uniform1f(gl.getUniformLocation(grainProgram, "uDpr"), dpr);
      gl.uniform1f(gl.getUniformLocation(grainProgram, "uScale"), height / sourceHeight);
      gl.uniform1f(gl.getUniformLocation(grainProgram, "uArrival"), time);
      const position = gl.getAttribLocation(grainProgram, "aPosition");
      const grain = gl.getAttribLocation(grainProgram, "aGrain");
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
      gl.enableVertexAttribArray(position); gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, grainBuffer);
      gl.enableVertexAttribArray(grain); gl.vertexAttribPointer(grain, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.disableVertexAttribArray(position); gl.disableVertexAttribArray(grain);
    };

    // The original demo integrates a damped spring for each grain on the CPU.
    const tick = (now: number) => {
      raf = 0;
      if (disposed || !visible || !count || !width || !height) return;
      const dt = Math.min(0.033, Math.max(0, (now - lastFrame) / 1000));
      lastFrame = now;
      const time = (now - startTime) / 1000;
      pointer.speed *= Math.exp(-dt * 5);
      const reach = radius(), reach2 = reach * reach;
      const push = 5200 * (0.4 + Math.min(1.6, pointer.speed / 1200));
      let energy = 0;
      for (let i = 0; i < count; i++) {
        const ix = i * 2, iy = ix + 1;
        let ax = (home[ix] - pos[ix]) * 16 - vel[ix] * 6.2;
        let ay = (home[iy] - pos[iy]) * 16 - vel[iy] * 6.2;
        if (pointer.inside) {
          const dx = pos[ix] - pointer.x, dy = pos[iy] - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < reach2 && d2 > 0.01) {
            const d = Math.sqrt(d2), f = push * (1 - d / reach) * (1 - d / reach);
            ax += (dx / d) * f - (dy / d) * f * 0.55;
            ay += (dy / d) * f + (dx / d) * f * 0.55;
          }
        }
        const off = Math.abs(home[ix] - pos[ix]) + Math.abs(home[iy] - pos[iy]);
        if (off > 2) {
          const flicker = Math.min(600, off * 9);
          ax += (Math.random() - 0.5) * flicker;
          ay += (Math.random() - 0.5) * flicker;
        }
        vel[ix] += ax * dt; vel[iy] += ay * dt;
        pos[ix] += vel[ix] * dt; pos[iy] += vel[iy] * dt;
        energy = Math.max(energy, Math.abs(vel[ix]) + Math.abs(vel[iy]), off * 4);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
      draw(now);
      const fading = trail.some((p, i) => !(pointer.inside && i === 0) && now - p.time < LIFE * 1000);
      if (energy > 1.2 || time < 2.2 || fading || now - pointer.last < 150) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!raf && !disposed && visible && count) {
        lastFrame = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    const build = () => {
      const rect = cv.getBoundingClientRect();
      width = rect.width; height = rect.height;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(width * dpr); cv.height = Math.round(height * dpr);
      if (!source || !width || !height) return;
      // The generated file is weighted toward facial and clothing detail.
      // Simulate fewer points on compact and constrained devices.
      const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
      const cores = navigator.hardwareConcurrency || 8;
      const veryConstrained = cores <= 2 || (deviceMemory !== undefined && deviceMemory <= 2);
      const constrained = cores <= 4 || (deviceMemory !== undefined && deviceMemory <= 4);
      const compact = window.matchMedia("(max-width: 767px)").matches;
      const stride = veryConstrained ? 4 : compact || constrained ? 2 : 1;
      const total = source.getUint32(4, true);
      const selected = new Uint32Array(Math.ceil(total / stride));
      const sizes = new Float32Array(Math.ceil(total / stride));
      count = 0;
      for (let i = 0; i < total; i += stride) {
        selected[count] = i;
        sizes[count] = Math.sqrt(stride);
        count++;
      }
      home = new Float32Array(count * 2); pos = new Float32Array(count * 2); vel = new Float32Array(count * 2);
      const grains = new Float32Array(count * 3);
      for (let j = 0; j < count; j++) {
        const i = selected[j];
        const k = 8 + i * 6;
        const x = source.getUint16(k, true) / 65535, y = source.getUint16(k + 2, true) / 65535;
        home[j * 2] = x * width; home[j * 2 + 1] = y * height;
        pos[j * 2] = home[j * 2]; pos[j * 2 + 1] = home[j * 2 + 1];
        if (!started) {
          pos[j * 2] -= width * (0.12 + Math.random() * 0.4);
          pos[j * 2 + 1] += (Math.random() - 0.5) * height * 0.22;
        }
        grains[j * 3] = source.getUint8(k + 4) / 255;
        grains[j * 3 + 1] = source.getUint8(k + 5) / 100 * sizes[j];
        grains[j * 3 + 2] = x * 0.9 + Math.random() * 0.45;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, grainBuffer); gl.bufferData(gl.ARRAY_BUFFER, grains, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
      if (visible && !started) { started = true; startTime = performance.now(); }
      wake();
    };
    const observer = new ResizeObserver(build);
    observer.observe(cv);
    const lost = (event: Event) => { event.preventDefault(); onReady(false); };
    cv.addEventListener("webglcontextlost", lost);
    const loadAssets = () => {
      if (assetsStarted || disposed) return;
      assetsStarted = true;
      loadController = new AbortController();
      const photo = new Image();
      loadedPhoto = photo;
      const photoLoaded = new Promise<void>((resolve, reject) => {
        photo.onload = () => resolve();
        photo.onerror = reject;
        photo.src = photoSrc;
      });
      Promise.all([
        fetch(pointsSrc, { signal: loadController.signal }).then((r) => {
          if (!r.ok) throw new Error("Missing grains");
          return r.arrayBuffer();
        }),
        photoLoaded,
      ])
      .then(([bytes]) => {
        if (disposed) return;
        const data = new DataView(bytes);
        if (data.byteLength < 8 || data.byteLength !== 8 + data.getUint32(4, true) * 6) throw new Error("Invalid grains");
        source = data; sourceHeight = data.getUint16(2, true);
        gl.bindTexture(gl.TEXTURE_2D, texture); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        controller.current = {
          move(x, y) {
            const now = performance.now(), px = x * width, py = y * height;
            const distance = Math.hypot(px - pointer.px, py - pointer.py);
            pointer.speed = pointer.inside ? Math.max(pointer.speed * 0.7, distance / Math.max(8, now - pointer.last) * 1000) : 0;
            pointer.x = pointer.px = px; pointer.y = pointer.py = py; pointer.last = now; pointer.inside = true;
            const previous = trail[0];
            const steps = previous ? Math.min(TRAIL, Math.max(1, Math.ceil(Math.hypot((x - previous.x) * width, (y - previous.y) * height) / (radius() * 0.35)))) : 1;
            for (let s = 1; s <= steps; s++) trail.unshift({ x: (previous?.x ?? x) + (x - (previous?.x ?? x)) * s / steps, y: (previous?.y ?? y) + (y - (previous?.y ?? y)) * s / steps, time: now });
            trail.length = Math.min(trail.length, TRAIL); wake();
          },
          release() {
            pointer.inside = false;
            if (trail[0]) trail[0].time = performance.now();
            wake();
          },
          pulse() {
            const reach = Math.min(width, height) * 0.45;
            for (let i = 0; i < count; i++) {
              const dx = pos[i * 2] - pointer.x, dy = pos[i * 2 + 1] - pointer.y;
              const d = Math.hypot(dx, dy);
              if (d > reach || d < 0.1) continue;
              const f = 900 * (1 - d / reach) * (0.6 + Math.random() * 0.8);
              vel[i * 2] += dx / d * f; vel[i * 2 + 1] += dy / d * f;
            }
            wake();
          },
        };
        build(); onReady(true);
      }).catch(() => { if (!disposed && !loadController?.signal.aborted) onReady(false); });
    };
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        loadAssets();
        if (!started && count) { started = true; startTime = performance.now(); }
        wake();
      } else { cancelAnimationFrame(raf); raf = 0; }
    }, { threshold: 0.15 });
    intersection.observe(cv);
    return () => {
      disposed = true; controller.current = null;
      observer.disconnect(); intersection.disconnect(); cv.removeEventListener("webglcontextlost", lost);
      loadController?.abort();
      if (loadedPhoto) loadedPhoto.onload = null;
      cleanup();
    };
  }, [pointsSrc, photoSrc, controller, onReady]);

  return <canvas ref={canvas} aria-hidden="true" className="portrait-particle-canvas" />;
}
