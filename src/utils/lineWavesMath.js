const DEFAULT_RGB = [1, 1, 1];

/**
 * Parse a 3-digit or 6-digit hex color string into normalized RGB floats [0..1].
 * Falls back safely to white on malformed input.
 */
export function hexToVec3(hex) {
  if (typeof hex !== 'string') return [...DEFAULT_RGB];
  let h = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(h)) {
    h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  }
  if (!/^[0-9a-fA-F]{6}$/.test(h)) {
    return [...DEFAULT_RGB];
  }
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  ];
}

/**
 * Convert pointer viewport coordinates into normalized WebGL UV space [0..1].
 * Returns null if the target rect has zero dimensions or coordinates are non-finite.
 */
export function normalizeMousePosition(clientX, clientY, rect) {
  if (
    !rect ||
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY) ||
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height) ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    return null;
  }
  return [
    (clientX - rect.left) / rect.width,
    1.0 - (clientY - rect.top) / rect.height,
  ];
}

/**
 * Convert pointer viewport coordinates into CSS pixels relative to the target rect.
 * Uses top-left origin so distances in CSS pixels remain aspect-ratio neutral.
 */
export function normalizePointerCssPosition(clientX, clientY, rect) {
  if (
    !rect ||
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY) ||
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height) ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    return null;
  }
  return [clientX - rect.left, clientY - rect.top];
}

/**
 * Frame-rate-independent exponential smoothing factor in [0..1].
 */
export function computeSmoothDampingFactor(rate, dtSeconds) {
  if (!Number.isFinite(rate) || !Number.isFinite(dtSeconds) || rate <= 0 || dtSeconds <= 0) {
    return 0;
  }
  return 1 - Math.exp(-rate * dtSeconds);
}

/**
 * Determine whether a pointerdown -> pointerup sequence represents a deliberate tap/click
 * rather than a scroll, drag, or multi-touch pinch gesture.
 */
export function isTapInteraction({
  startX,
  startY,
  endX,
  endY,
  durationMs,
  pointerType = 'mouse',
  wasMultiTouch = false,
  maxMovePx,
  maxDurationMs = 450,
}) {
  if (wasMultiTouch) return false;
  if (
    !Number.isFinite(startX) ||
    !Number.isFinite(startY) ||
    !Number.isFinite(endX) ||
    !Number.isFinite(endY) ||
    !Number.isFinite(durationMs) ||
    durationMs < 0 ||
    durationMs > maxDurationMs
  ) {
    return false;
  }
  const threshold = Number.isFinite(maxMovePx)
    ? maxMovePx
    : pointerType === 'touch'
      ? 14
      : 10;
  const dist = Math.hypot(endX - startX, endY - startY);
  return dist <= threshold;
}

/**
 * Pre-allocated fixed-capacity ripple pool (zero per-frame allocations).
 */
export function createRipplePool(maxRipples = 3) {
  const slots = Array.from({ length: maxRipples }, () => ({
    active: false,
    x: 0,
    y: 0,
    startTimeMs: 0,
    durationMs: 700,
    intensity: 1,
  }));
  const uniformData = new Float32Array(maxRipples * 4);
  for (let i = 0; i < maxRipples; i++) {
    uniformData[i * 4 + 2] = -1;
  }
  return { slots, uniformData, nextIndex: 0 };
}

/**
 * Activate a ripple slot, overwriting the oldest/next slot when at capacity.
 */
export function spawnRipple(pool, { x, y, nowMs, durationMs = 700, intensity = 1 }) {
  if (!pool || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(nowMs)) {
    return;
  }
  const { slots } = pool;
  let targetIdx = slots.findIndex((s) => !s.active);
  if (targetIdx === -1) {
    targetIdx = pool.nextIndex % slots.length;
    pool.nextIndex = (targetIdx + 1) % slots.length;
  }
  const slot = slots[targetIdx];
  slot.active = true;
  slot.x = x;
  slot.y = y;
  slot.startTimeMs = nowMs;
  slot.durationMs = Math.max(durationMs, 1);
  slot.intensity = Math.max(0, Math.min(intensity, 1));
}

/**
 * Advance active ripples in-place and return true if any ripple remains active.
 */
export function stepRipples(pool, nowMs) {
  if (!pool) return false;
  const { slots, uniformData } = pool;
  let hasActive = false;

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    const base = i * 4;
    if (!slot.active) {
      uniformData[base + 2] = -1;
      continue;
    }

    const progress = (nowMs - slot.startTimeMs) / slot.durationMs;
    if (progress >= 1) {
      slot.active = false;
      uniformData[base + 2] = -1;
      continue;
    }

    const clamped = Math.max(0, progress);
    uniformData[base] = slot.x;
    uniformData[base + 1] = slot.y;
    uniformData[base + 2] = clamped;
    uniformData[base + 3] = slot.intensity;
    hasActive = true;
  }

  return hasActive;
}
