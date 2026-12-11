import { Renderer, Program, Mesh, Triangle } from 'ogl';
import { useEffect, useRef } from 'react';
import { hexToVec3, normalizeMousePosition } from '../utils/lineWavesMath';

import './LineWaves.css';

const vertexShader = `
attribute vec2 uv;
attribute vec2 position;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0, 1);
}
`;

const fragmentShader = `
precision highp float;

uniform float uTime;
uniform vec3 uResolution;
uniform float uSpeed;
uniform float uInnerLines;
uniform float uOuterLines;
uniform float uWarpIntensity;
uniform float uRotation;
uniform float uEdgeFadeWidth;
uniform float uColorCycleSpeed;
uniform float uBrightness;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform vec2 uMouse;
uniform float uMouseInfluence;
uniform bool uEnableMouse;
uniform float uInvert;

#define HALF_PI 1.5707963

float hashF(float n) {
  return fract(sin(n * 127.1) * 43758.5453123);
}

float smoothNoise(float x) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(hashF(i), hashF(i + 1.0), u);
}

float displaceA(float coord, float t) {
  float result = sin(coord * 2.123) * 0.2;
  result += sin(coord * 3.234 + t * 4.345) * 0.1;
  result += sin(coord * 0.589 + t * 0.934) * 0.5;
  return result;
}

float displaceB(float coord, float t) {
  float result = sin(coord * 1.345) * 0.3;
  result += sin(coord * 2.734 + t * 3.345) * 0.2;
  result += sin(coord * 0.189 + t * 0.934) * 0.3;
  return result;
}

vec2 rotate2D(vec2 p, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
}

void main() {
  vec2 coords = gl_FragCoord.xy / uResolution.xy;
  coords = coords * 2.0 - 1.0;
  coords = rotate2D(coords, uRotation);

  float halfT = uTime * uSpeed * 0.5;
  float fullT = uTime * uSpeed;

  float mouseWarp = 0.0;
  if (uEnableMouse) {
    vec2 mPos = rotate2D(uMouse * 2.0 - 1.0, uRotation);
    float mDist = length(coords - mPos);
    mouseWarp = uMouseInfluence * exp(-mDist * mDist * 4.0);
  }

  float warpAx = coords.x + displaceA(coords.y, halfT) * uWarpIntensity + mouseWarp;
  float warpAy = coords.y - displaceA(coords.x * cos(fullT) * 1.235, halfT) * uWarpIntensity;
  float warpBx = coords.x + displaceB(coords.y, halfT) * uWarpIntensity + mouseWarp;
  float warpBy = coords.y - displaceB(coords.x * sin(fullT) * 1.235, halfT) * uWarpIntensity;

  vec2 fieldA = vec2(warpAx, warpAy);
  vec2 fieldB = vec2(warpBx, warpBy);
  vec2 blended = mix(fieldA, fieldB, mix(fieldA, fieldB, 0.5));

  float fadeTop = smoothstep(uEdgeFadeWidth, uEdgeFadeWidth + 0.4, blended.y);
  float fadeBottom = smoothstep(-uEdgeFadeWidth, -(uEdgeFadeWidth + 0.4), blended.y);
  float vMask = 1.0 - max(fadeTop, fadeBottom);

  float tileCount = mix(uOuterLines, uInnerLines, vMask);
  float scaledY = blended.y * tileCount;
  float nY = smoothNoise(abs(scaledY));

  float ridge = pow(
    step(abs(nY - blended.x) * 2.0, HALF_PI) * cos(2.0 * (nY - blended.x)),
    5.0
  );

  float lines = 0.0;
  for (float i = 1.0; i < 3.0; i += 1.0) {
    lines += pow(max(fract(scaledY), fract(-scaledY)), i * 2.0);
  }

  float pattern = vMask * lines;

  float cycleT = fullT * uColorCycleSpeed;
  float rChannel = (pattern + lines * ridge) * (cos(blended.y + cycleT * 0.234) * 0.5 + 1.0);
  float gChannel = (pattern + vMask * ridge) * (sin(blended.x + cycleT * 1.745) * 0.5 + 1.0);
  float bChannel = (pattern + lines * ridge) * (cos(blended.x + cycleT * 0.534) * 0.5 + 1.0);

  vec3 col = (rChannel * uColor1 + gChannel * uColor2 + bChannel * uColor3) * uBrightness;
  float alpha = clamp(length(col), 0.0, 1.0);
  vec3 outCol = mix(col, max(vec3(0.0), vec3(1.0) - col), uInvert);

  gl_FragColor = vec4(outCol, alpha);
}
`;

export default function LineWaves({
  speed = 0.3,
  innerLineCount = 32.0,
  outerLineCount = 36.0,
  warpIntensity = 1.0,
  rotation = -45,
  edgeFadeWidth = 0.0,
  colorCycleSpeed = 1.0,
  brightness = 0.2,
  color1 = '#ffffff',
  color2 = '#ffffff',
  color3 = '#ffffff',
  enableMouseInteraction = true,
  mouseInfluence = 2.0,
  invert = false,
  isPaused = false
}) {
  const containerRef = useRef(null);
  const programRef = useRef(null);
  const rendererRef = useRef(null);
  const meshRef = useRef(null);
  const enableMouseRef = useRef(true);
  const isPausedRef = useRef(isPaused);
  const syncAnimationRef = useRef(null);
  const targetMouseRef = useRef([0.5, 0.5]);
  const renderOnceRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer;
    let gl;
    try {
      renderer = new Renderer({
        alpha: true,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false,
        dpr: Math.min(window.devicePixelRatio || 1, container.offsetWidth < 768 ? 1.0 : 1.5)
      });
      gl = renderer.gl;
      if (!gl || !gl.canvas) return;
      gl.clearColor(0, 0, 0, 0);
    } catch {
      // Gracefully degrade if WebGL is unavailable or blocked
      return;
    }

    const geometry = new Triangle(gl);
    const program = new Program(gl, {
      vertex: vertexShader,
      fragment: fragmentShader,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: [1, 1, 1] },
        uSpeed: { value: 0.3 },
        uInnerLines: { value: 32.0 },
        uOuterLines: { value: 36.0 },
        uWarpIntensity: { value: 1.0 },
        uRotation: { value: (-45 * Math.PI) / 180 },
        uEdgeFadeWidth: { value: 0.0 },
        uColorCycleSpeed: { value: 1.0 },
        uBrightness: { value: 0.2 },
        uColor1: { value: [1, 1, 1] },
        uColor2: { value: [1, 1, 1] },
        uColor3: { value: [1, 1, 1] },
        uMouse: { value: new Float32Array([0.5, 0.5]) },
        uMouseInfluence: { value: 2.0 },
        uEnableMouse: { value: true },
        uInvert: { value: 0.0 }
      }
    });

    const mesh = new Mesh(gl, { geometry, program });
    rendererRef.current = renderer;
    programRef.current = program;
    meshRef.current = mesh;

    function resize() {
      if (!container || !gl.canvas) return;
      const width = container.offsetWidth;
      const height = container.offsetHeight;
      if (width <= 0 || height <= 0) return;
      renderer.dpr = Math.min(window.devicePixelRatio || 1, width < 768 ? 1.0 : 1.5);
      renderer.setSize(width, height);
      const canvasWidth = gl.canvas.width || 1;
      const canvasHeight = gl.canvas.height || 1;
      program.uniforms.uResolution.value = [
        canvasWidth,
        canvasHeight,
        canvasWidth / canvasHeight
      ];
      renderOnceRef.current?.();
    }

    resize();
    container.appendChild(gl.canvas);

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(container);
    }
    window.addEventListener('resize', resize);

    const currentMouse = [0.5, 0.5];
    let animationFrameId = null;
    let isContextLost = false;
    let isVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let isInViewport = true;
    let accumulatedTime = 0;
    let lastFrameTime = null;

    const motionQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let prefersReducedMotion = Boolean(motionQuery?.matches);

    const renderFrame = (timeMs) => {
      if (isContextLost) return;
      if (typeof timeMs === 'number') {
        if (lastFrameTime !== null) {
          const dt = Math.min(Math.max((timeMs - lastFrameTime) * 0.001, 0), 0.05);
          accumulatedTime += dt;
        }
        lastFrameTime = timeMs;
        program.uniforms.uTime.value = accumulatedTime;
      }

      if (enableMouseRef.current) {
        const target = targetMouseRef.current;
        currentMouse[0] += 0.05 * (target[0] - currentMouse[0]);
        currentMouse[1] += 0.05 * (target[1] - currentMouse[1]);
        program.uniforms.uMouse.value[0] = currentMouse[0];
        program.uniforms.uMouse.value[1] = currentMouse[1];
      } else {
        program.uniforms.uMouse.value[0] = 0.5;
        program.uniforms.uMouse.value[1] = 0.5;
      }

      renderer.render({ scene: mesh });
    };

    renderOnceRef.current = () => renderFrame();

    const shouldAnimate = () =>
      !isContextLost && isVisible && isInViewport && !prefersReducedMotion && !isPausedRef.current;

    const stopLoop = () => {
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = null;
      }
      lastFrameTime = null;
    };

    const startLoop = () => {
      if (!shouldAnimate() || animationFrameId !== null) return;
      const update = (time) => {
        if (!shouldAnimate()) {
          animationFrameId = null;
          return;
        }
        renderFrame(time);
        animationFrameId = requestAnimationFrame(update);
      };
      animationFrameId = requestAnimationFrame(update);
    };

    const syncAnimationState = () => {
      if (shouldAnimate()) {
        startLoop();
      } else {
        stopLoop();
        if (!isContextLost) {
          if (prefersReducedMotion) {
            renderFrame(0);
          } else if (isPausedRef.current) {
            renderFrame();
          }
        }
      }
    };
    syncAnimationRef.current = syncAnimationState;

    const handleVisibilityChange = () => {
      isVisible = !document.hidden;
      syncAnimationState();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let intersectionObserver = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          isInViewport = entries.some((entry) => entry.isIntersecting);
          syncAnimationState();
        },
        { threshold: 0 }
      );
      intersectionObserver.observe(container);
    }

    const handleMotionChange = (event) => {
      prefersReducedMotion = event.matches;
      syncAnimationState();
    };
    if (motionQuery && typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', handleMotionChange);
    }

    const handleContextLost = (event) => {
      event.preventDefault();
      isContextLost = true;
      stopLoop();
    };
    const handleContextRestored = () => {
      isContextLost = false;
      resize();
      syncAnimationState();
    };
    gl.canvas.addEventListener('webglcontextlost', handleContextLost);
    gl.canvas.addEventListener('webglcontextrestored', handleContextRestored);

    syncAnimationState();

    return () => {
      stopLoop();
      syncAnimationRef.current = null;
      renderOnceRef.current = null;
      rendererRef.current = null;
      programRef.current = null;
      meshRef.current = null;

      window.removeEventListener('resize', resize);
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      intersectionObserver?.disconnect();
      if (motionQuery && typeof motionQuery.removeEventListener === 'function') {
        motionQuery.removeEventListener('change', handleMotionChange);
      }
      if (gl.canvas) {
        gl.canvas.removeEventListener('webglcontextlost', handleContextLost);
        gl.canvas.removeEventListener('webglcontextrestored', handleContextRestored);
        if (gl.canvas.parentNode === container) {
          container.removeChild(gl.canvas);
        }
      }
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  useEffect(() => {
    enableMouseRef.current = enableMouseInteraction;
    const program = programRef.current;
    if (!program) return;

    const { uniforms } = program;
    uniforms.uSpeed.value = speed;
    uniforms.uInnerLines.value = innerLineCount;
    uniforms.uOuterLines.value = outerLineCount;
    uniforms.uWarpIntensity.value = warpIntensity;
    uniforms.uRotation.value = (rotation * Math.PI) / 180;
    uniforms.uEdgeFadeWidth.value = edgeFadeWidth;
    uniforms.uColorCycleSpeed.value = colorCycleSpeed;
    uniforms.uBrightness.value = brightness;
    uniforms.uColor1.value = hexToVec3(color1);
    uniforms.uColor2.value = hexToVec3(color2);
    uniforms.uColor3.value = hexToVec3(color3);
    uniforms.uMouseInfluence.value = mouseInfluence;
    uniforms.uEnableMouse.value = enableMouseInteraction;
    uniforms.uInvert.value = invert ? 1.0 : 0.0;

    renderOnceRef.current?.();
  }, [
    speed,
    innerLineCount,
    outerLineCount,
    warpIntensity,
    rotation,
    edgeFadeWidth,
    colorCycleSpeed,
    brightness,
    color1,
    color2,
    color3,
    enableMouseInteraction,
    mouseInfluence,
    invert
  ]);

  useEffect(() => {
    isPausedRef.current = isPaused;
    syncAnimationRef.current?.();
  }, [isPaused]);

  useEffect(() => {
    if (!enableMouseInteraction || isPaused) {
      targetMouseRef.current = [0.5, 0.5];
      return;
    }

    const handleMouseMove = (e) => {
      const canvas = rendererRef.current?.gl?.canvas;
      if (!canvas) return;
      const normalized = normalizeMousePosition(
        e.clientX,
        e.clientY,
        canvas.getBoundingClientRect()
      );
      if (normalized) {
        targetMouseRef.current = normalized;
      }
    };

    const handleMouseLeave = () => {
      targetMouseRef.current = [0.5, 0.5];
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [enableMouseInteraction, isPaused]);

  // Swapped w-full h-full to our custom class to emulate Tailwind layout
  return <div ref={containerRef} className="line-waves-container" />;
}
