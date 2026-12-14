import { Renderer, Program, Mesh, Triangle } from 'ogl';
import { useEffect, useRef } from 'react';
import {
  INTERACTIVE_MOTION_CONFIG,
  getInteractionProfile,
} from '../utils/interactiveMotionConfig';
import {
  computeSmoothDampingFactor,
  createRipplePool,
  hexToVec3,
  isTapInteraction,
  normalizePointerCssPosition,
  spawnRipple,
  stepRipples,
} from '../utils/lineWavesMath';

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
uniform vec2 uViewport;
uniform float uDpr;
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
uniform vec2 uPointerPx;
uniform float uPointerRadius;
uniform float uPointerDispPx;
uniform float uPointerStrength;
uniform float uPointerLift;
uniform bool uEnableMouse;
uniform vec4 uRipples[3];
uniform float uRippleMaxRadius;
uniform float uRippleDispPx;
uniform float uRippleLift;
uniform float uInvert;

#define HALF_PI 1.5707963
#define PI 3.14159265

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
  vec2 fragPx = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / max(uDpr, 0.5);
  vec2 screenNorm = (gl_FragCoord.xy / uResolution.xy) * 2.0 - 1.0;

  vec2 totalPushPx = vec2(0.0);
  float localContrastBoost = 0.0;

  if (uEnableMouse && uPointerStrength > 0.001) {
    vec2 deltaPx = fragPx - uPointerPx;
    float distPx = length(deltaPx);
    float normDist = distPx / max(uPointerRadius, 1.0);
    if (normDist < 1.6) {
      vec2 dirPx = distPx > 0.001 ? deltaPx / distPx : vec2(0.0);
      float falloff = exp(-normDist * normDist * 2.8) * smoothstep(1.6, 0.0, normDist);
      vec2 pushDirScreen = vec2(dirPx.x, -dirPx.y);
      totalPushPx += pushDirScreen * (uPointerDispPx * falloff * uPointerStrength);
      localContrastBoost += falloff * uPointerStrength * uPointerLift;
    }
  }

  if (uEnableMouse) {
    for (int i = 0; i < 3; i++) {
      vec4 r = uRipples[i];
      if (r.z >= 0.0 && r.z < 1.0) {
        vec2 rDelta = fragPx - r.xy;
        float rDist = length(rDelta);
        float easedT = 1.0 - pow(1.0 - r.z, 2.4);
        float ringRadius = easedT * max(uRippleMaxRadius, 1.0);
        float bandWidth = mix(22.0, 40.0, r.z);
        float ringDelta = rDist - ringRadius;
        float envelope = exp(-(ringDelta * ringDelta) / (bandWidth * bandWidth));
        float lifeFade = sin(r.z * PI) * (1.0 - r.z * 0.5);
        float wavePhase = cos(clamp(ringDelta / bandWidth, -HALF_PI, HALF_PI));
        vec2 rDirPx = rDist > 0.001 ? rDelta / rDist : vec2(0.0);
        vec2 rDirScreen = vec2(rDirPx.x, -rDirPx.y);
        float amp = envelope * lifeFade * r.w;
        totalPushPx += rDirScreen * (uRippleDispPx * amp * wavePhase);
        localContrastBoost += amp * uRippleLift;
      }
    }
  }

  vec2 pushNorm = vec2(
    totalPushPx.x * 2.0 / max(uViewport.x, 1.0),
    totalPushPx.y * 2.0 / max(uViewport.y, 1.0)
  );

  vec2 coords = rotate2D(screenNorm - pushNorm, uRotation);

  float halfT = uTime * uSpeed * 0.5;
  float fullT = uTime * uSpeed;

  float warpAx = coords.x + displaceA(coords.y, halfT) * uWarpIntensity;
  float warpAy = coords.y - displaceA(coords.x * cos(fullT) * 1.235, halfT) * uWarpIntensity;
  float warpBx = coords.x + displaceB(coords.y, halfT) * uWarpIntensity;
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

  float pattern = vMask * lines * (1.0 + localContrastBoost);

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
  invert = false,
  isPaused = false,
}) {
  const containerRef = useRef(null);
  const programRef = useRef(null);
  const rendererRef = useRef(null);
  const meshRef = useRef(null);
  const enableMouseRef = useRef(enableMouseInteraction);
  const isPausedRef = useRef(isPaused);
  const syncAnimationRef = useRef(null);
  const renderOnceRef = useRef(null);

  // Shared mutable interaction refs (zero React re-renders on pointer input)
  const canvasRectRef = useRef({ left: 0, top: 0, width: 1200, height: 800 });
  const targetPointerPxRef = useRef([600, 400]);
  const targetStrengthRef = useRef(0);
  const activeProfileRef = useRef(getInteractionProfile('mouse', 1200));
  const ripplePoolRef = useRef(createRipplePool(INTERACTIVE_MOTION_CONFIG.maxConcurrentRipples));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer;
    let gl;
    try {
      const initialCompact =
        container.offsetWidth < INTERACTIVE_MOTION_CONFIG.compactBreakpointPx;
      renderer = new Renderer({
        alpha: true,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false,
        dpr: Math.min(
          window.devicePixelRatio || 1,
          initialCompact
            ? INTERACTIVE_MOTION_CONFIG.compactMaxDpr
            : INTERACTIVE_MOTION_CONFIG.desktopMaxDpr
        ),
      });
      gl = renderer.gl;
      if (!gl || !gl.canvas) return;
      gl.clearColor(0, 0, 0, 0);
    } catch {
      // Gracefully degrade if WebGL is unavailable or blocked
      return;
    }

    const geometry = new Triangle(gl);
    const initialProfile = getInteractionProfile('mouse', container.offsetWidth || 1200);
    activeProfileRef.current = initialProfile;

    const program = new Program(gl, {
      vertex: vertexShader,
      fragment: fragmentShader,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: [1, 1, 1] },
        uViewport: { value: [1200, 800] },
        uDpr: { value: 1 },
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
        uPointerPx: { value: new Float32Array([600, 400]) },
        uPointerRadius: { value: initialProfile.radiusPx },
        uPointerDispPx: { value: initialProfile.displacementPx },
        uPointerStrength: { value: 0 },
        uPointerLift: { value: INTERACTIVE_MOTION_CONFIG.pointerContrastLift },
        uEnableMouse: { value: true },
        uRipples: { value: ripplePoolRef.current.uniformData },
        uRippleMaxRadius: { value: initialProfile.rippleMaxRadiusPx },
        uRippleDispPx: { value: initialProfile.rippleDisplacementPx },
        uRippleLift: { value: INTERACTIVE_MOTION_CONFIG.rippleContrastLift },
        uInvert: { value: 0.0 },
      },
    });

    const mesh = new Mesh(gl, { geometry, program });
    rendererRef.current = renderer;
    programRef.current = program;
    meshRef.current = mesh;

    const currentPointerPx = [600, 400];
    let currentStrength = 0;

    function resize() {
      if (!container || !gl.canvas) return;
      const width = container.offsetWidth;
      const height = container.offsetHeight;
      if (width <= 0 || height <= 0) return;

      const isCompact = width < INTERACTIVE_MOTION_CONFIG.compactBreakpointPx;
      renderer.dpr = Math.min(
        window.devicePixelRatio || 1,
        isCompact
          ? INTERACTIVE_MOTION_CONFIG.compactMaxDpr
          : INTERACTIVE_MOTION_CONFIG.desktopMaxDpr
      );
      renderer.setSize(width, height);

      const canvasWidth = gl.canvas.width || 1;
      const canvasHeight = gl.canvas.height || 1;
      const actualDpr = canvasWidth / Math.max(width, 1);

      program.uniforms.uResolution.value = [
        canvasWidth,
        canvasHeight,
        canvasWidth / canvasHeight,
      ];
      program.uniforms.uViewport.value = [width, height];
      program.uniforms.uDpr.value = actualDpr;

      const rect = container.getBoundingClientRect();
      canvasRectRef.current = {
        left: rect.left,
        top: rect.top,
        width: rect.width || width,
        height: rect.height || height,
      };

      if (currentStrength <= INTERACTIVE_MOTION_CONFIG.idleCutoff) {
        currentPointerPx[0] = width * 0.5;
        currentPointerPx[1] = height * 0.5;
        targetPointerPxRef.current[0] = width * 0.5;
        targetPointerPxRef.current[1] = height * 0.5;
      }

      renderOnceRef.current?.();
    }

    resize();
    container.appendChild(gl.canvas);

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(container);
    }
    window.addEventListener('resize', resize, { passive: true });

    let animationFrameId = null;
    let isContextLost = false;
    let isVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let accumulatedTime = 0;
    let lastFrameTime = null;

    const motionQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let prefersReducedMotion = Boolean(motionQuery?.matches);

    const resetInteractions = () => {
      targetStrengthRef.current = 0;
      currentStrength = 0;
      program.uniforms.uPointerStrength.value = 0;
      const { slots, uniformData } = ripplePoolRef.current;
      for (let i = 0; i < slots.length; i++) {
        slots[i].active = false;
        uniformData[i * 4 + 2] = -1;
      }
    };

    const renderFrame = (timeMs) => {
      if (isContextLost) return;
      let dt = 0.016;
      if (typeof timeMs === 'number') {
        if (lastFrameTime !== null) {
          dt = Math.min(Math.max((timeMs - lastFrameTime) * 0.001, 0), 0.05);
          accumulatedTime += dt;
        }
        lastFrameTime = timeMs;
        program.uniforms.uTime.value = accumulatedTime;
      }

      if (enableMouseRef.current && !prefersReducedMotion && !isPausedRef.current) {
        const profile = activeProfileRef.current;
        const targetStrength = targetStrengthRef.current;
        const rate =
          targetStrength > currentStrength
            ? INTERACTIVE_MOTION_CONFIG.strengthAttackRate
            : INTERACTIVE_MOTION_CONFIG.strengthReleaseRate;

        const strengthStep = computeSmoothDampingFactor(rate, dt);
        currentStrength += strengthStep * (targetStrength - currentStrength);
        if (
          targetStrength === 0 &&
          currentStrength < INTERACTIVE_MOTION_CONFIG.idleCutoff
        ) {
          currentStrength = 0;
        }

        if (currentStrength > 0) {
          const targetPx = targetPointerPxRef.current;
          const followStep = computeSmoothDampingFactor(
            INTERACTIVE_MOTION_CONFIG.pointerFollowRate,
            dt
          );
          currentPointerPx[0] += followStep * (targetPx[0] - currentPointerPx[0]);
          currentPointerPx[1] += followStep * (targetPx[1] - currentPointerPx[1]);
          program.uniforms.uPointerPx.value[0] = currentPointerPx[0];
          program.uniforms.uPointerPx.value[1] = currentPointerPx[1];
        }

        program.uniforms.uPointerRadius.value = profile.radiusPx;
        program.uniforms.uPointerDispPx.value = profile.displacementPx;
        program.uniforms.uPointerStrength.value = currentStrength;
        program.uniforms.uRippleMaxRadius.value = profile.rippleMaxRadiusPx;
        program.uniforms.uRippleDispPx.value = profile.rippleDisplacementPx;

        const nowMs = typeof timeMs === 'number' ? timeMs : performance.now();
        stepRipples(ripplePoolRef.current, nowMs);
      } else {
        resetInteractions();
      }

      renderer.render({ scene: mesh });
    };

    renderOnceRef.current = () => renderFrame();

    const shouldAnimate = () =>
      !isContextLost && isVisible && !prefersReducedMotion && !isPausedRef.current;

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
            resetInteractions();
            renderFrame(0);
          } else if (isPausedRef.current) {
            resetInteractions();
            renderFrame();
          }
        }
      }
    };
    syncAnimationRef.current = syncAnimationState;

    const handleVisibilityChange = () => {
      isVisible = !document.hidden;
      if (!isVisible) {
        targetStrengthRef.current = 0;
      }
      syncAnimationState();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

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
    invert,
  ]);

  useEffect(() => {
    isPausedRef.current = isPaused;
    syncAnimationRef.current?.();
  }, [isPaused]);

  // Unified global Pointer Events (mouse, trackpad, touch, stylus, hybrid laptops)
  useEffect(() => {
    if (!enableMouseInteraction || isPaused) {
      targetStrengthRef.current = 0;
      return;
    }

    const activePointers = new Map();
    let tapCandidate = null;
    let sawMultiTouch = false;

    const updateProfileAndTarget = (clientX, clientY, pointerType, strengthMultiplier = 1) => {
      const rect = canvasRectRef.current;
      const cssPos = normalizePointerCssPosition(clientX, clientY, rect);
      if (!cssPos) return null;

      const profile = getInteractionProfile(pointerType, rect.width);
      activeProfileRef.current = profile;
      targetPointerPxRef.current[0] = cssPos[0];
      targetPointerPxRef.current[1] = cssPos[1];
      targetStrengthRef.current = profile.targetStrength * strengthMultiplier;
      return { cssPos, profile };
    };

    const handlePointerDown = (event) => {
      const pointerType = event.pointerType || 'mouse';
      activePointers.set(event.pointerId, pointerType);

      if (activePointers.size > 1) {
        sawMultiTouch = true;
        tapCandidate = null;
        if (pointerType === 'touch') {
          targetStrengthRef.current = 0;
        }
        return;
      }

      if (event.isPrimary === false) return;
      if (pointerType === 'mouse' && event.button !== 0) return;
      if (event.target?.closest?.('.hero__motion-toggle, .mobile-dock')) return;

      sawMultiTouch = false;
      const result = updateProfileAndTarget(event.clientX, event.clientY, pointerType);
      if (!result) return;

      tapCandidate = {
        pointerId: event.pointerId,
        pointerType,
        startX: event.clientX,
        startY: event.clientY,
        startTimeMs: performance.now(),
      };
    };

    const handlePointerMove = (event) => {
      const pointerType = event.pointerType || 'mouse';

      // Ignore multi-touch pinch/zoom gestures
      if (activePointers.size > 1) {
        tapCandidate = null;
        return;
      }

      // On touch, only respond while a finger is actively touching the surface
      if (pointerType === 'touch' && !activePointers.has(event.pointerId)) {
        return;
      }

      updateProfileAndTarget(event.clientX, event.clientY, pointerType);
    };

    const handlePointerUp = (event) => {
      const pointerType = event.pointerType || 'mouse';
      activePointers.delete(event.pointerId);

      if (
        tapCandidate &&
        tapCandidate.pointerId === event.pointerId &&
        !sawMultiTouch
      ) {
        const nowMs = performance.now();
        const isTap = isTapInteraction({
          startX: tapCandidate.startX,
          startY: tapCandidate.startY,
          endX: event.clientX,
          endY: event.clientY,
          durationMs: nowMs - tapCandidate.startTimeMs,
          pointerType,
          wasMultiTouch: sawMultiTouch,
          maxMovePx:
            pointerType === 'touch'
              ? INTERACTIVE_MOTION_CONFIG.touchTapMaxMovePx
              : INTERACTIVE_MOTION_CONFIG.mouseTapMaxMovePx,
          maxDurationMs: INTERACTIVE_MOTION_CONFIG.tapMaxDurationMs,
        });

        if (isTap) {
          const rect = canvasRectRef.current;
          const cssPos = normalizePointerCssPosition(event.clientX, event.clientY, rect);
          if (cssPos) {
            const profile = getInteractionProfile(pointerType, rect.width);
            activeProfileRef.current = profile;
            spawnRipple(ripplePoolRef.current, {
              x: cssPos[0],
              y: cssPos[1],
              nowMs,
              durationMs: profile.rippleDurationMs,
              intensity: profile.rippleIntensity,
            });
          }
        }
      }

      if (tapCandidate?.pointerId === event.pointerId) {
        tapCandidate = null;
      }
      if (activePointers.size === 0) {
        sawMultiTouch = false;
      }

      // Touch and pen fade out smoothly when contact lifts; mouse keeps gentle hover until leaving viewport
      if (pointerType === 'touch' || pointerType === 'pen') {
        targetStrengthRef.current = 0;
      }
    };

    const handlePointerCancel = (event) => {
      activePointers.delete(event.pointerId);
      if (tapCandidate?.pointerId === event.pointerId) {
        tapCandidate = null;
      }
      if (activePointers.size === 0) {
        sawMultiTouch = false;
        targetStrengthRef.current = 0;
      }
    };

    const handlePointerOut = (event) => {
      if (event.relatedTarget === null) {
        targetStrengthRef.current = 0;
      }
    };

    const handleWindowBlur = () => {
      activePointers.clear();
      tapCandidate = null;
      sawMultiTouch = false;
      targetStrengthRef.current = 0;
    };

    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerCancel, { passive: true });
    document.addEventListener('pointerout', handlePointerOut, { passive: true });
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      document.removeEventListener('pointerout', handlePointerOut);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [enableMouseInteraction, isPaused]);

  return <div ref={containerRef} className="line-waves-container" />;
}
