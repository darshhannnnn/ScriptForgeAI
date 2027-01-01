"use client";

import { useEffect, useRef, useState } from "react";

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Smooth gradient-noise FBM plasma plume: white-hot core -> electric cyan/blue -> vivid magenta/violet edges
const FRAG = `
precision highp float;

varying vec2 v_uv;
uniform float u_time;
uniform vec2 u_res;

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); // quintic smoothstep for silky curves
  return mix(
    mix(dot(hash2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0)),
        dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
    mix(dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
        dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.48;
  }
  return v;
}

void main() {
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = v_uv;
  p.x = (p.x - 0.5) * aspect + 0.5;

  // Center origin right at the upper crown/back-of-head of the left-facing bust
  vec2 base = vec2(0.515, 0.56);
  vec2 q = p - base;

  // Gentle rightward lean as the plasma rises above the head
  float rise = clamp((q.y + 0.14) / 0.56, 0.0, 1.4);
  q.x -= rise * rise * 0.085;

  float t = u_time * 0.48;
  vec2 nCoord = q * vec2(3.8, 3.2) - vec2(t * 0.25, t * 0.95);
  float n1 = fbm(nCoord);
  float n2 = fbm(nCoord * 1.55 + vec2(n1 * 1.15 + 3.1, -t * 0.6));

  vec2 warped = q + vec2(n1 * 1.05, n2 * 0.85) * mix(0.03, 0.135, smoothstep(-0.04, 0.46, rise));

  // Sculpted organic crown flame envelope (compact around skull, flaring softly upward & right)
  float rx = mix(0.225, 0.305, smoothstep(-0.08, 0.16, q.y)) * (1.0 - smoothstep(0.24, 0.46, q.y) * 0.56);
  float ry = 0.255;
  vec2 e = (warped - vec2(0.015, 0.115)) / vec2(max(rx, 0.08), ry);
  float d = length(e);

  float lickA = fbm(vec2(q.x * 7.2 - t * 0.45, q.y * 5.0 - t * 1.2));
  float lickB = fbm(vec2(q.x * 11.0 + 4.2, q.y * 7.0 - t * 1.55));
  float rawField = 1.0 - d + (lickA * 0.30 + lickB * 0.12) * smoothstep(-0.05, 0.24, q.y);

  // Soft spatial masks so canvas edges are strictly alpha 0 (zero rectangle edge)
  float bottomMask = smoothstep(-0.20, 0.02, q.y + n1 * 0.025);
  float leftMask = smoothstep(-0.28, -0.10, q.x + q.y * 0.16);
  float edgeFadeX = smoothstep(0.0, 0.12, v_uv.x) * smoothstep(1.0, 0.88, v_uv.x);
  float edgeFadeY = smoothstep(0.0, 0.10, v_uv.y) * smoothstep(1.0, 0.92, v_uv.y);
  float spatialMask = bottomMask * leftMask * edgeFadeX * edgeFadeY;

  float field = rawField;

  // Color ramp matching the reference: violet/magenta outer flame -> electric blue/cyan band -> blinding white core
  vec3 colViolet  = vec3(0.42, 0.18, 1.00);
  vec3 colMagenta = vec3(1.00, 0.16, 0.68);
  vec3 colPink    = vec3(1.00, 0.54, 0.84);
  vec3 colBlue    = vec3(0.02, 0.44, 1.00);
  vec3 colCyan    = vec3(0.20, 0.90, 1.00);
  vec3 colWhite   = vec3(1.00, 1.00, 1.00);

  float heightGrad = clamp((q.y + 0.08) / 0.36, 0.0, 1.0);

  vec3 outerCol = mix(colBlue, colMagenta, smoothstep(0.26, 0.72, heightGrad + n1 * 0.20));
  outerCol = mix(outerCol, colViolet, smoothstep(0.55, 0.95, 1.0 - max(field, 0.0)) * 0.42);

  vec3 color = outerCol;
  vec3 midCol = mix(mix(colCyan, colBlue, 0.22), colPink, smoothstep(0.40, 0.86, heightGrad));
  color = mix(color, midCol, smoothstep(0.20, 0.50, field));

  // Bright luminous core hugging the crown
  float coreBand = smoothstep(0.42, 0.76, field * (1.08 - heightGrad * 0.26));
  color = mix(color, colWhite, coreBand);

  // Slightly crisper organic contours like the reference recording
  float bodyAlpha = smoothstep(0.07, 0.16, field);
  float haloAlpha = smoothstep(-0.12, 0.14, field) * 0.24 * step(-0.12, field);
  float outAlpha = clamp(max(bodyAlpha, haloAlpha), 0.0, 1.0) * spatialMask;

  // Discard near-zero pixels cleanly
  if (outAlpha < 0.002) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec3 outColor = mix(outerCol, color, smoothstep(0.0, 0.35, field));
  gl_FragColor = vec4(outColor * outAlpha, outAlpha);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export default function PlasmaAura({ paused = false, className = "" }) {
  const canvasRef = useRef(null);
  const pausedRef = useRef(paused);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const motionMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduceMotion = motionMedia.matches;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
      powerPreference: "low-power",
    });

    if (!gl) {
      queueMicrotask(() => setFallback(true));
      return;
    }

    const vert = compileShader(gl, gl.VERTEX_SHADER, VERT);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vert || !frag) {
      queueMicrotask(() => setFallback(true));
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      queueMicrotask(() => setFallback(true));
      return;
    }
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      queueMicrotask(() => setFallback(true));
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const timeLoc = gl.getUniformLocation(program, "u_time");
    const resLoc = gl.getUniformLocation(program, "u_res");

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = null;
    let elapsed = 3.1;
    let lastNow = performance.now();
    let lost = false;

    const renderFrame = (time) => {
      if (lost) return;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(timeLoc, time);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const tick = (now) => {
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      if (!pausedRef.current && !reduceMotion) {
        elapsed += dt;
      }
      renderFrame(elapsed);
      if (!reduceMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onMotionChange = () => {
      reduceMotion = motionMedia.matches;
      if (reduceMotion) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        renderFrame(elapsed);
      } else if (!rafId) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const onContextLost = (e) => {
      e.preventDefault();
      lost = true;
      if (rafId) cancelAnimationFrame(rafId);
      setFallback(true);
    };

    canvas.addEventListener("webglcontextlost", onContextLost, false);
    motionMedia.addEventListener("change", onMotionChange);

    renderFrame(elapsed);
    if (!reduceMotion) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", onContextLost);
      motionMedia.removeEventListener("change", onMotionChange);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
    };
  }, []);

  if (fallback) {
    return (
      <div
        className={className}
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(ellipse 36% 32% at 54% 34%, rgba(255,255,255,0.96), rgba(34,211,238,0.72) 34%, rgba(236,72,153,0.68) 60%, rgba(124,58,237,0.3) 76%, transparent 88%)",
          filter: "blur(14px)",
        }}
      />
    );
  }

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
