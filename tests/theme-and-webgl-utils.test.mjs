import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let viteServer;
let themeUtils;
let lineWavesModule;

before(async () => {
  viteServer = await createServer({
    root: rootDir,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'silent',
  });
  themeUtils = await viteServer.ssrLoadModule('/src/utils/theme.js');
  lineWavesModule = await viteServer.ssrLoadModule('/src/utils/lineWavesMath.js');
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
