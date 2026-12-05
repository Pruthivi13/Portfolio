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
    parseInt(h.slice(4, 6), 16) / 255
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
    1.0 - (clientY - rect.top) / rect.height
  ];
}
