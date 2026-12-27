"use client";

import { useEffect, useRef, type RefObject } from "react";

export type ParticleController = {
  move: (x: number, y: number) => void;
  release: () => void;
  pulse: () => void;
};

const TRAIL = 6;
const LIFE = 0.8;

// Match the feathered face region used by the portrait grain generator.
function faceGrainWeight(x: number, y: number) {
  const distance = Math.hypot((x - 178) / 74, (y - 151) / 87);
  const t = Math.max(0, Math.min(1, (distance - 0.78) / 0.32));
  return 1 - t * t * (3 - 2 * t);
}

function clothGrainWeight(x: number, y: number) {
  const ellipse = (cx: number, cy: number, rx: number, ry: number) => {
    const distance = Math.hypot((x - cx) / rx, (y - cy) / ry);
    const t = Math.max(0, Math.min(1, (distance - 0.72) / 0.48));
    return 1 - t * t * (3 - 2 * t);
  };
  return Math.max(
    ellipse(154, 360, 72, 155),
    ellipse(220, 408, 76, 190),
    ellipse(164, 552, 66, 130),
    ellipse(222, 782, 78, 182),
    ellipse(313, 247, 54, 128),
  );
}

function grainSample(index: number) {
  let value = Math.imul(index ^ 0x45d9f3b, 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}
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
uniform float uRadius;
uniform sampler2D uPhoto;
in vec2 vUv;
out vec4 outColor;
void main() {
  float reveal = 0.0;
  for (int i = 0; i < 6; i++) {
    float age = 1.0 - smoothstep(0.10, 0.80, uTrail[i].z);
    float d = length(vUv * uResolution - uTrail[i].xy);
    reveal = max(reveal, age * (1.0 - smoothstep(uRadius * 0.18, uRadius, d)));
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
  float size = aGrain.y * uScale * uDpr;
  gl_PointSize = max(1.0, size);
  float arrival = smoothstep(aGrain.z, aGrain.z + 0.6, uArrival);
  vToneAlpha = vec2(aGrain.x, min(1.0, size * size * 1.8) * arrival);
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
    let visible = false, started = false, startTime = 0, lastFrame = 0;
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
      gl.uniform1f(gl.getUniformLocation(photoProgram, "uRadius"), radius());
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
      // Keep many more individual grains around the face, where sparse
      // sampling otherwise loses the eyes and other small features.
      const stride = height < 480 ? 10 : 5;
      const baseProbability = 1 / stride;
      const faceProbability = height < 480 ? 0.45 : 0.85;
      const clothProbability = height < 480 ? 0.32 : 0.58;
      const total = source.getUint32(4, true);
      const sourceWidth = source.getUint16(0, true);
      const selected = new Uint32Array(total);
      const sizes = new Float32Array(total);
      count = 0;
      for (let i = 0; i < total; i++) {
        const k = 8 + i * 6;
        const x = source.getUint16(k, true) / 65535 * sourceWidth;
        const y = source.getUint16(k + 2, true) / 65535 * sourceHeight;
        const face = x > 95 && x < 265 && y > 55 && y < 250 ? faceGrainWeight(x, y) : 0;
        const cloth = clothGrainWeight(x, y) * (1 - face);
        const detail = Math.max(face, cloth * 0.78);
        const detailProbability = Math.max(faceProbability * face, clothProbability * cloth * 0.78) /
          Math.max(0.001, detail);
        const probability = baseProbability + (detailProbability - baseProbability) * detail;
        if (i % stride !== 0 && grainSample(i) >= (probability - baseProbability) / (1 - baseProbability)) continue;
        selected[count] = i;
        // Smaller points preserve the overall tone as facial density rises.
        sizes[count] = Math.sqrt(1 / probability);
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
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        if (!started && count) { started = true; startTime = performance.now(); }
        wake();
      } else { cancelAnimationFrame(raf); raf = 0; }
    }, { threshold: 0.15 });
    intersection.observe(cv);
    const lost = (event: Event) => { event.preventDefault(); onReady(false); };
    cv.addEventListener("webglcontextlost", lost);
    const photo = new Image();
    const photoLoaded = new Promise<void>((resolve, reject) => { photo.onload = () => resolve(); photo.onerror = reject; photo.src = photoSrc; });
    Promise.all([fetch(pointsSrc).then((r) => { if (!r.ok) throw new Error("Missing grains"); return r.arrayBuffer(); }), photoLoaded])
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
      }).catch(() => { if (!disposed) onReady(false); });
    return () => {
      disposed = true; controller.current = null;
      observer.disconnect(); intersection.disconnect(); cv.removeEventListener("webglcontextlost", lost);
      photo.onload = null; cleanup();
    };
  }, [pointsSrc, photoSrc, controller, onReady]);

  return <canvas ref={canvas} aria-hidden="true" className="portrait-particle-canvas" />;
}
