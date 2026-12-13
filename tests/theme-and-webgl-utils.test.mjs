import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let viteServer;
let themeUtils;
let lineWavesModule;
let motionConfigModule;

before(async () => {
  viteServer = await createServer({
    root: rootDir,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'silent',
  });
  themeUtils = await viteServer.ssrLoadModule('/src/utils/theme.js');
  lineWavesModule = await viteServer.ssrLoadModule('/src/utils/lineWavesMath.js');
  motionConfigModule = await viteServer.ssrLoadModule('/src/utils/interactiveMotionConfig.js');
});

after(async () => {
  await viteServer?.close();
});

test('hexToVec3 converts valid 6-char and 3-char hex colors and safely falls back on invalid input', () => {
  const { hexToVec3 } = lineWavesModule;

  assert.deepEqual(hexToVec3('#000000'), [0, 0, 0]);
  assert.deepEqual(hexToVec3('#ffffff'), [1, 1, 1]);
  assert.deepEqual(hexToVec3('#fff'), [1, 1, 1]);
  assert.deepEqual(hexToVec3('000'), [0, 0, 0]);

  const orange = hexToVec3('#ff8000');
  assert.equal(orange[0], 1);
  assert.ok(Math.abs(orange[1] - 128 / 255) < 1e-6);
  assert.equal(orange[2], 0);

  for (const bad of ['', '#', '#zzzzzz', '#12', null, undefined, 123]) {
    const vec = hexToVec3(bad);
    assert.equal(vec.length, 3);
    assert.ok(vec.every((n) => Number.isFinite(n)), `Expected finite RGB for ${String(bad)}`);
  }
});

test('normalizeMousePosition handles valid rects and rejects zero-size or invalid coordinates', () => {
  const { normalizeMousePosition } = lineWavesModule;

  const center = normalizeMousePosition(150, 100, { left: 100, top: 50, width: 100, height: 100 });
  assert.deepEqual(center, [0.5, 0.5]);

  const topLeft = normalizeMousePosition(100, 50, { left: 100, top: 50, width: 200, height: 100 });
  assert.deepEqual(topLeft, [0, 1]);

  assert.equal(normalizeMousePosition(10, 10, { left: 0, top: 0, width: 0, height: 100 }), null);
  assert.equal(normalizeMousePosition(10, 10, { left: 0, top: 0, width: 100, height: 0 }), null);
  assert.equal(normalizeMousePosition(10, 10, null), null);
  assert.equal(normalizeMousePosition(Number.NaN, 10, { left: 0, top: 0, width: 100, height: 100 }), null);
});

test('theme utilities handle restricted localStorage without throwing', () => {
  const { getSavedTheme, getInitialTheme, applyTheme } = themeUtils;

  const throwingStorage = {
    getItem() {
      throw new DOMException('SecurityError');
    },
    setItem() {
      throw new DOMException('SecurityError');
    },
  };

  assert.equal(getSavedTheme(throwingStorage), null);
  assert.equal(getInitialTheme(), 'light');

  const prevLocalStorage = globalThis.localStorage;
  const prevDocument = globalThis.document;
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      value: throwingStorage,
      configurable: true,
    });
    const attrs = {};
    Object.defineProperty(globalThis, 'document', {
      value: {
        documentElement: {
          getAttribute: (k) => attrs[k] ?? null,
          setAttribute: (k, v) => {
            attrs[k] = v;
          },
        },
      },
      configurable: true,
    });

    assert.equal(applyTheme('dark'), 'dark');
    assert.equal(attrs['data-theme'], 'dark');
    assert.equal(getInitialTheme(), 'dark');
  } finally {
    Object.defineProperty(globalThis, 'localStorage', {
      value: prevLocalStorage,
      configurable: true,
    });
    Object.defineProperty(globalThis, 'document', {
      value: prevDocument,
      configurable: true,
    });
  }
});

test('normalizePointerCssPosition, computeSmoothDampingFactor, and getInteractionProfile compute device-aware parameters', () => {
  const { normalizePointerCssPosition, computeSmoothDampingFactor } = lineWavesModule;
  const { getInteractionProfile, INTERACTIVE_MOTION_CONFIG } = motionConfigModule;

  assert.deepEqual(
    normalizePointerCssPosition(250, 120, { left: 50, top: 20, width: 1000, height: 800 }),
    [200, 100]
  );
  assert.equal(normalizePointerCssPosition(10, 10, { left: 0, top: 0, width: 0, height: 100 }), null);
  assert.equal(normalizePointerCssPosition(Number.NaN, 10, { left: 0, top: 0, width: 100, height: 100 }), null);

  assert.equal(computeSmoothDampingFactor(10, 0), 0);
  const f1 = computeSmoothDampingFactor(12, 1 / 60);
  const f2 = computeSmoothDampingFactor(12, 1 / 120);
  assert.ok(f1 > 0 && f1 < 1);
  assert.ok(f2 > 0 && f2 < f1);

  const desktopProfile = getInteractionProfile('mouse', 1440);
  assert.equal(desktopProfile.isTouchInput, false);
  assert.equal(desktopProfile.radiusPx, INTERACTIVE_MOTION_CONFIG.desktopRadiusPx);

  const touchProfile = getInteractionProfile('touch', 1440);
  assert.equal(touchProfile.isTouchInput, true);
  assert.equal(touchProfile.radiusPx, INTERACTIVE_MOTION_CONFIG.touchRadiusPx);

  const compactMouseProfile = getInteractionProfile('mouse', 390);
  assert.equal(compactMouseProfile.isTouchInput, true);
});

test('isTapInteraction distinguishes deliberate taps/clicks from scrolls, drags, and multi-touch gestures', () => {
  const { isTapInteraction } = lineWavesModule;

  assert.equal(
    isTapInteraction({ startX: 100, startY: 200, endX: 104, endY: 203, durationMs: 120, pointerType: 'mouse' }),
    true
  );
  assert.equal(
    isTapInteraction({ startX: 100, startY: 200, endX: 140, endY: 200, durationMs: 120, pointerType: 'mouse' }),
    false
  );
  assert.equal(
    isTapInteraction({ startX: 100, startY: 200, endX: 102, endY: 245, durationMs: 180, pointerType: 'touch' }),
    false
  );
  assert.equal(
    isTapInteraction({ startX: 100, startY: 200, endX: 102, endY: 204, durationMs: 120, pointerType: 'touch', wasMultiTouch: true }),
    false
  );
  assert.equal(
    isTapInteraction({ startX: 100, startY: 200, endX: 101, endY: 201, durationMs: 800, pointerType: 'touch' }),
    false
  );
});

test('ripple pool enforces max concurrent ripples and deactivates expired ripples cleanly', () => {
  const { createRipplePool, spawnRipple, stepRipples } = lineWavesModule;
  const pool = createRipplePool(3);

  assert.equal(stepRipples(pool, 1000), false);

  spawnRipple(pool, { x: 10, y: 20, nowMs: 1000, durationMs: 600, intensity: 0.9 });
  spawnRipple(pool, { x: 30, y: 40, nowMs: 1100, durationMs: 600, intensity: 0.8 });
  spawnRipple(pool, { x: 50, y: 60, nowMs: 1200, durationMs: 600, intensity: 0.7 });
  // 4th concurrent ripple overwrites oldest slot cleanly without expanding array
  spawnRipple(pool, { x: 70, y: 80, nowMs: 1300, durationMs: 600, intensity: 0.95 });

  assert.equal(pool.slots.length, 3);
  assert.equal(pool.uniformData.length, 12);
  assert.equal(stepRipples(pool, 1400), true);
  assert.equal(pool.uniformData[0], 70);
  assert.equal(pool.uniformData[1], 80);

  // After all durations expire, all slots return to inactive (-1)
  assert.equal(stepRipples(pool, 2500), false);
  assert.equal(pool.uniformData[2], -1);
  assert.equal(pool.uniformData[6], -1);
  assert.equal(pool.uniformData[10], -1);
});
