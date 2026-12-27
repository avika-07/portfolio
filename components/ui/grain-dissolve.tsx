"use client";

import { useEffect, useRef } from "react";
import NextImage from "next/image";

/*
 * Grain Dissolve: a photo printed in fine grains, like a stipple, each grain a WebGL point. The grains gather out
 * of a dust cloud on arrival, blow away from the pointer in a swirl and drift back home on soft springs, and a
 * press sends a shockwave through the print. The physics runs on the CPU in typed arrays and stops when settled.
 */

type Props = {
  /** The photo. A bright subject on a dark ground reads best. */
  src: string;
  /** What the photo shows, for screen readers. */
  alt: string;
  /** Grain colour in mono; ignored in photo mode. */
  color?: string;
  /** mono prints the photo's light in one colour; photo keeps its own colours. */
  mode?: "mono" | "photo";
  /** How densely the grains are packed, 0.5 to 2. */
  density?: number;
  /** How hard the pointer blows the grains, 0 to 2. */
  force?: number;
  /**
   * The point of the photo to keep in the middle of the box, as fractions of its width and height ([0.5, 0.5] is
   * the centre). Set it to the subject, such as a face, when the photo isn't centred on it; the photo may then
   * leave a strip of ground at one edge, which on a dark photo reads as more backdrop.
   */
  focus?: [number, number];
  fit?: "cover" | "contain";
  /** Optional grayscale image in source coordinates, with white over the subject. */
  subjectMaskSrc?: string;
  /** Optional transparent subject detail beneath the animated grains. */
  subjectDetailSrc?: string;
  /** Precomputed fine stipple points in the portrait's source coordinates. */
  stippleSrc?: string;
  className?: string;
};

const VS = `#version 300 es
in vec2 aPos;
in vec4 aCol;
in float aSize;
in float aDelay;
uniform vec2 uRes;
uniform float uTime;
uniform float uDpr;
out vec4 vCol;
void main() {
  vec2 p = aPos / uRes * 2.0 - 1.0;
  gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
  gl_PointSize = aSize * uDpr;
  vCol = vec4(aCol.rgb, aCol.a * smoothstep(aDelay, aDelay + 0.6, uTime));
}`;

const FS = `#version 300 es
precision mediump float;
in vec4 vCol;
out vec4 outColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  outColor = vec4(vCol.rgb, vCol.a * (1.0 - smoothstep(0.15, 0.5, d)));
}`;

const hex = (c: string) => {
  const h = c.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export function GrainDissolve({ src, alt, color = "#f2efe9", mode = "mono", density = 1, force = 1, focus = [0.5, 0.5], fit = "cover", subjectMaskSrc, subjectDetailSrc, stippleSrc, className = "" }: Props) {
  const [fx, fy] = focus;
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fallback = useRef<HTMLImageElement>(null);
  const settings = useRef({ force });
  useEffect(() => {
    settings.current = { force };
  }, [force]);

  useEffect(() => {
    const el = box.current!;
    const cv = canvas.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      fallback.current!.style.opacity = "1";
      return;
    }
    const gl = cv.getContext("webgl2", { premultipliedAlpha: !!stippleSrc, antialias: false });
    if (!gl) {
      fallback.current!.style.opacity = "1";
      return;
    }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const shader = (type: number, code: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, code);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, stippleSrc ? FS.replace("0.15", "0.32") : FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      fallback.current!.style.opacity = "1";
      gl.deleteProgram(prog);
      return;
    }
    gl.useProgram(prog);
    const loc = (n: string) => gl.getAttribLocation(prog, n);
    const uRes = gl.getUniformLocation(prog, "uRes"),
      uTime = gl.getUniformLocation(prog, "uTime"),
      uDpr = gl.getUniformLocation(prog, "uDpr");
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const posBuf = gl.createBuffer(),
      colBuf = gl.createBuffer(),
      sizeBuf = gl.createBuffer(),
      delayBuf = gl.createBuffer();
    const attach = (buf: WebGLBuffer | null, name: string, size: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc(name));
      gl.vertexAttribPointer(loc(name), size, gl.FLOAT, false, 0, 0);
    };
    attach(posBuf, "aPos", 2);
    attach(colBuf, "aCol", 4);
    attach(sizeBuf, "aSize", 1);
    attach(delayBuf, "aDelay", 1);
    gl.enable(gl.BLEND);
    // Light grains add up on a dark ground, like dust in a beam; photo colours sit over one another.
    if (stippleSrc || (mode === "mono" && subjectMaskSrc)) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    else if (mode === "mono") gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    let w = 0,
      h = 0,
      dpr = 1,
      n = 0;
    let pos = new Float32Array(0),
      vel = new Float32Array(0),
      home = new Float32Array(0),
      delay = new Float32Array(0);
    let img: HTMLImageElement | null = null;
    let maskImage: HTMLImageElement | null = null;
    let stippleData: DataView | null = null;
    let disposed = false;
    const pointer = { x: -1e4, y: -1e4, px: -1e4, py: -1e4, speed: 0, last: 0, inside: false };
    let t0 = 0,
      time = 0,
      visible = false,
      running = false,
      started = false,
      raf = 0,
      last = 0;

    const build = () => {
      if (!img || !img.naturalWidth) return;
      const rect = el.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      if (!w || !h) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      gl.viewport(0, 0, cv.width, cv.height);

      const P: number[] = [], C: number[] = [], S: number[] = [], D: number[] = [];
      if (stippleData) {
        const sourceWidth = stippleData.getUint16(0, true);
        const sourceHeight = stippleData.getUint16(2, true);
        const count = stippleData.getUint32(4, true);
        const scale = (fit === "contain" ? Math.min : Math.max)(w / sourceWidth, h / sourceHeight);
        const left = w / 2 - sourceWidth * scale * fx;
        const top = h / 2 - sourceHeight * scale * fy;
        const stride = scale < 0.48 ? 2 : 1;
        for (let i = 0; i < count; i += stride) {
          const offset = 8 + i * 6;
          const x = left + stippleData.getUint16(offset, true) / 65535 * sourceWidth * scale;
          const y = top + stippleData.getUint16(offset + 2, true) / 65535 * sourceHeight * scale;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const tone = stippleData.getUint8(offset + 4) / 255;
          const diameter = stippleData.getUint8(offset + 5) / 100;
          P.push(x, y);
          C.push(tone, tone, tone, 1);
          S.push(Math.max(1 / dpr, diameter * scale * Math.sqrt(stride)));
          D.push(x / w * 0.7 + (i % 13) / 65);
        }
      } else {

      // The photo, covering the box with its focus point in the middle, read once at screen size.
      const c = document.createElement("canvas");
      c.width = Math.ceil(w);
      c.height = Math.ceil(h);
      const g = c.getContext("2d", { willReadFrequently: true })!;
      const s = (fit === "contain" ? Math.min : Math.max)(w / img.naturalWidth, h / img.naturalHeight);
      g.drawImage(img, w / 2 - img.naturalWidth * s * fx, h / 2 - img.naturalHeight * s * fy, img.naturalWidth * s, img.naturalHeight * s);
      const data = g.getImageData(0, 0, c.width, c.height).data;
      let maskData: Uint8ClampedArray | null = null;
      if (maskImage) {
        g.clearRect(0, 0, c.width, c.height);
        g.drawImage(maskImage, w / 2 - img.naturalWidth * s * fx, h / 2 - img.naturalHeight * s * fy, img.naturalWidth * s, img.naturalHeight * s);
        maskData = g.getImageData(0, 0, c.width, c.height).data;
      }

      // The photo's levels, stretched so its darkest and lightest few percent become black and white: a dim
      // photo still prints with full contrast.
      const hist = new Uint32Array(256);
      for (let k = 0; k < data.length; k += 16) hist[Math.round(0.2126 * data[k] + 0.7152 * data[k + 1] + 0.0722 * data[k + 2])]++;
      const total = hist.reduce((a, b) => a + b, 0);
      let lo = 0,
        hi = 255,
        acc = 0;
      for (let v = 0; v < 256; v++) {
        acc += hist[v];
        if (acc < total * 0.04) lo = v;
        if (acc < total * 0.985) hi = v;
      }
      const span = Math.max(24, hi - lo);

      // A jittered grid, kept where the photo is light: bright parts pack densely, shadows thin out to black.
      const gap = Math.max(2.1 / Math.sqrt(Math.max(0.3, density)), Math.sqrt(w * h / 220000));
      const ink = hex(color);
      for (let y = gap / 2; y < h; y += gap)
        for (let x = gap / 2; x < w; x += gap) {
          const jx = Math.min(c.width - 1, Math.max(0, x + (Math.random() - 0.5) * gap)),
            jy = Math.min(c.height - 1, Math.max(0, y + (Math.random() - 0.5) * gap));
          const k = (Math.floor(jy) * c.width + Math.floor(jx)) * 4;
          const r = data[k] / 255,
            gg = data[k + 1] / 255,
            b = data[k + 2] / 255;
          if (data[k + 3] === 0) continue;
          const rawLum = Math.min(1, Math.max(0, ((0.2126 * r + 0.7152 * gg + 0.0722 * b) * 255 - lo) / span));
          const subject = maskData ? maskData[k] / 255 : 1;
          const baseLum = Math.pow(rawLum, 0.8);
          const lum = maskData ? Math.min(1, baseLum * (1 + 0.18 * subject) + 0.08 * subject) : baseLum;
          const coverage = maskData ? 0.14 + 0.86 * subject : 1;
          if (Math.random() > (Math.pow(lum, 1.05) * 0.97 + 0.008) * coverage) continue;
          P.push(jx, jy);
          if (mode === "mono" && maskData) {
            const tone = 0.62 + 0.38 * baseLum;
            C.push(ink[0] * tone, ink[1] * tone, ink[2] * tone, 0.82 + 0.18 * lum);
          } else if (mode === "mono") C.push(ink[0], ink[1], ink[2], 0.4 + 0.6 * lum);
          else C.push(r, gg, b, 0.9);
          S.push(maskData ? (1.1 + lum * 0.95 + Math.random() * 0.45) * (0.8 + 0.2 * subject) : 1.2 + lum * 1.3 + Math.random() * 0.7);
          D.push((jx / w) * 0.9 + Math.random() * 0.45);
        }
      }
      n = P.length / 2;
      home = new Float32Array(P);
      delay = new Float32Array(D);
      vel = new Float32Array(n * 2);
      pos = new Float32Array(P);
      // Arrival: the dust blows in from the left like a gust, each grain a way behind its home and pulled into
      // place after its own delay, so the print settles left to right.
      if (!reduced && !started) {
        for (let i = 0; i < n; i++) {
          pos[i * 2] -= w * (0.12 + Math.random() * 0.4);
          pos[i * 2 + 1] += (Math.random() - 0.5) * h * 0.22;
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(C), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, sizeBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(S), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, delayBuf);
      gl.bufferData(gl.ARRAY_BUFFER, reduced || started ? new Float32Array(n) : delay, gl.STATIC_DRAW);
      draw();
    };

    const draw = () => {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uTime, reduced ? 99 : time);
      gl.uniform1f(uDpr, dpr);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.POINTS, 0, n);
    };

    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      time = (now - t0) / 1000;
      const rect = el.getBoundingClientRect();
      const mx = pointer.x - rect.left,
        my = pointer.y - rect.top;
      pointer.speed *= Math.exp(-dt * 5);
      const R = Math.min(w, h) * 0.14 * (1 + Math.min(1, pointer.speed / 2500));
      const R2 = R * R;
      const push = 5200 * settings.current.force * (0.4 + Math.min(1.6, pointer.speed / 1200));
      const k = 16,
        c = 6.2;
      let energy = 0;
      for (let i = 0; i < n; i++) {
        if (time < delay[i] && !reduced) continue;
        const ix = i * 2,
          iy = ix + 1;
        let ax = (home[ix] - pos[ix]) * k - vel[ix] * c;
        let ay = (home[iy] - pos[iy]) * k - vel[iy] * c;
        if (pointer.inside) {
          const dx = pos[ix] - mx,
            dy = pos[iy] - my;
          const d2 = dx * dx + dy * dy;
          if (d2 < R2 && d2 > 0.01) {
            // Outward and a little round, stronger near the middle: the grains swirl off like dust.
            const d = Math.sqrt(d2),
              f = push * (1 - d / R) * (1 - d / R);
            ax += ((dx / d) * f - (dy / d) * f * 0.55);
            ay += ((dy / d) * f + (dx / d) * f * 0.55);
          }
        }
        // A grain out of place flickers a little, so a drifting cloud reads as dust, not a sheet.
        const off = Math.abs(home[ix] - pos[ix]) + Math.abs(home[iy] - pos[iy]);
        if (off > 2) {
          ax += (Math.random() - 0.5) * Math.min(600, off * 9);
          ay += (Math.random() - 0.5) * Math.min(600, off * 9);
        }
        vel[ix] += ax * dt;
        vel[iy] += ay * dt;
        pos[ix] += vel[ix] * dt;
        pos[iy] += vel[iy] * dt;
        energy = Math.max(energy, Math.abs(vel[ix]) + Math.abs(vel[iy]), off * 4);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
      draw();
      const arriving = time < 2.2;
      if (visible && (energy > 1.2 || arriving || now - pointer.last < 150)) raf = requestAnimationFrame(frame);
      else running = false;
    };

    const wake = () => {
      if (running || !visible || !n || reduced) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      const d = Math.hypot(e.clientX - pointer.px, e.clientY - pointer.py);
      pointer.speed = Math.max(pointer.speed * 0.7, (d / Math.max(8, now - pointer.last)) * 1000);
      pointer.x = pointer.px = e.clientX;
      pointer.y = pointer.py = e.clientY;
      pointer.last = now;
      const r = el.getBoundingClientRect();
      pointer.inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
      if (pointer.inside) wake();
    };
    // A press sends a shockwave: every grain within reach is thrown outward, nearer ones harder.
    const onDown = (e: PointerEvent) => {
      if (reduced) return;
      const r = el.getBoundingClientRect();
      const mx = e.clientX - r.left,
        my = e.clientY - r.top;
      if (mx < 0 || my < 0 || mx > w || my > h) return;
      const reach = Math.min(w, h) * 0.45;
      for (let i = 0; i < n; i++) {
        const dx = pos[i * 2] - mx,
          dy = pos[i * 2 + 1] - my;
        const d = Math.hypot(dx, dy);
        if (d > reach || d < 0.1) continue;
        const f = 900 * (1 - d / reach) * (0.6 + Math.random() * 0.8);
        vel[i * 2] += (dx / d) * f;
        vel[i * 2 + 1] += (dy / d) * f;
      }
      pointer.last = performance.now();
      wake();
    };
    const onOut = (e: PointerEvent) => {
      if (!e.relatedTarget || e.pointerType !== "mouse") pointer.inside = false;
    };

    const io = new IntersectionObserver(
      ([en]) => {
        visible = en.isIntersecting;
        if (visible && !started && n) {
          started = true;
          t0 = performance.now();
        }
        if (visible) wake();
        else {
          cancelAnimationFrame(raf);
          running = false;
        }
      },
      { threshold: 0.15 },
    );
    let resizeTimer = 0;
    const ro = new ResizeObserver(() => {
      // A resize rebuilds the print in place, without the arrival.
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        const was = started;
        build();
        if (was) {
          gl.bindBuffer(gl.ARRAY_BUFFER, delayBuf);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(n), gl.STATIC_DRAW);
          draw();
        }
      }, 120);
    });

    const loadImage = (url: string) => new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
    const loadStipple = stippleSrc ? fetch(stippleSrc).then(async (response) => {
      if (!response.ok) throw new Error("Could not load stipple data");
      const data = new DataView(await response.arrayBuffer());
      if (data.byteLength < 8 || data.byteLength !== 8 + data.getUint32(4, true) * 6) throw new Error("Invalid stipple data");
      return data;
    }).catch(() => null) : Promise.resolve(null);
    Promise.all([loadImage(src), subjectMaskSrc ? loadImage(subjectMaskSrc).catch(() => null) : Promise.resolve(null), loadStipple])
      .then(([photo, mask, points]) => {
      if (disposed) return;
      img = photo;
      maskImage = mask;
      stippleData = points;
      if (stippleSrc && !points) {
        fallback.current!.style.opacity = "1";
        return;
      }
      build();
      io.observe(el);
      ro.observe(el);
    }).catch(() => { if (!disposed && fallback.current) fallback.current.style.opacity = "1"; });

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerout", onOut);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerout", onOut);
      gl.deleteProgram(prog);
      gl.deleteVertexArray(vao);
      [posBuf, colBuf, sizeBuf, delayBuf].forEach((b) => gl.deleteBuffer(b));
    };
  }, [src, color, mode, density, fx, fy, fit, subjectMaskSrc, stippleSrc]);

  return (
    <div ref={box} role="img" aria-label={alt} className={`relative size-full overflow-hidden ${className}`}>
      {/* Shown only where WebGL2 isn't available. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={fallback} src={src} alt="" className={`${stippleSrc ? "" : "portfolio-grade"} absolute inset-0 size-full opacity-0 ${fit === "contain" ? "object-contain" : "object-cover"}`} style={{ objectPosition: `${fx * 100}% ${fy * 100}%` }} />
      {subjectDetailSrc && <NextImage src={subjectDetailSrc} alt="" aria-hidden="true" fill unoptimized sizes="100vw" loading="eager" className={`grayscale opacity-45 ${fit === "contain" ? "object-contain" : "object-cover"}`} style={{ objectPosition: `${fx * 100}% ${fy * 100}%` }} />}
      <canvas ref={canvas} className="absolute inset-0 size-full" />
    </div>
  );
}

export default GrainDissolve;

