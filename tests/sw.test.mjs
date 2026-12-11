import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const swSource = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');

function createSwHarness({ initialCaches = {}, fetchImpl, putThrows = false } = {}) {
  const listeners = {};
  const cacheStore = new Map();
  for (const [name, entries] of Object.entries(initialCaches)) {
    cacheStore.set(name, new Map(Object.entries(entries)));
  }

  let skipWaitingCalled = false;
  let clientsClaimCalled = false;

  const cachesMock = {
    async open(name) {
      if (!cacheStore.has(name)) cacheStore.set(name, new Map());
      const map = cacheStore.get(name);
      return {
        async addAll(urls) {
          for (const url of urls) {
            map.set(url, new Response(`cached:${url}`, { status: 200 }));
          }
        },
        async put(req, res) {
          if (putThrows) throw new Error('QuotaExceededError');
          const key = typeof req === 'string' ? req : req.url;
          map.set(key, res);
        },
      };
    },
    async keys() {
      return [...cacheStore.keys()];
    },
    async delete(name) {
      return cacheStore.delete(name);
    },
    async match(req) {
      const key = typeof req === 'string' ? req : req.url;
      for (const map of cacheStore.values()) {
        if (map.has(key)) return map.get(key);
        try {
          const pathname = new URL(key, 'https://example.com').pathname;
          if (map.has(pathname)) return map.get(pathname);
        } catch {
          // ignore
        }
      }
      return undefined;
    },
  };

  const selfMock = {
    location: { origin: 'https://example.com' },
    addEventListener(type, fn) {
      listeners[type] = fn;
    },
    skipWaiting() {
      skipWaitingCalled = true;
      return Promise.resolve();
    },
    clients: {
      claim() {
        clientsClaimCalled = true;
        return Promise.resolve();
      },
    },
  };

  const context = {
    self: selfMock,
    caches: cachesMock,
    fetch: fetchImpl || (() => Promise.reject(new Error('Network down'))),
    Response,
    URL,
    Promise,
  };

  vm.runInNewContext(swSource, context);

  return {
    listeners,
    cacheStore,
    wasSkipWaitingCalled: () => skipWaitingCalled,
    wasClientsClaimCalled: () => clientsClaimCalled,
  };
}

test('sw.js install caches shell assets and calls skipWaiting inside waitUntil', async () => {
  const harness = createSwHarness();
  let waitPromise;
  harness.listeners.install({
    waitUntil(p) {
      waitPromise = p;
    },
  });
  await waitPromise;

  assert.equal(harness.wasSkipWaitingCalled(), true);
  assert.ok(harness.cacheStore.has('portfolio-v4'));
  assert.ok(harness.cacheStore.get('portfolio-v4').has('/'));
  assert.ok(harness.cacheStore.get('portfolio-v4').has('/index.html'));
});

test('sw.js activate removes stale caches and calls clients.claim inside waitUntil', async () => {
  const harness = createSwHarness({
    initialCaches: {
      'portfolio-v3': { '/': new Response('old') },
      'portfolio-v4': { '/': new Response('new') },
    },
  });

  let waitPromise;
  harness.listeners.activate({
    waitUntil(p) {
      waitPromise = p;
    },
  });
  await waitPromise;

  assert.equal(harness.wasClientsClaimCalled(), true);
  assert.equal(harness.cacheStore.has('portfolio-v3'), false);
  assert.equal(harness.cacheStore.has('portfolio-v4'), true);
});

test('sw.js fetch ignores non-GET, cross-origin, and non-http(s) requests', () => {
  const harness = createSwHarness();

  const ignoredRequests = [
    { method: 'POST', url: 'https://example.com/api' },
    { method: 'GET', url: 'chrome-extension://abcdef/script.js' },
    { method: 'GET', url: 'https://fonts.googleapis.com/css2?family=Inter' },
    { method: 'GET', url: 'https://example.com/api/auth?provider=github', mode: 'navigate' },
    { method: 'GET', url: 'https://example.com/api/callback?code=abc&state=xyz', mode: 'navigate' },
    { method: 'GET', url: 'https://example.com/admin', mode: 'navigate' },
    { method: 'GET', url: 'https://example.com/admin/', mode: 'navigate' },
    { method: 'GET', url: 'https://example.com/admin/config.yml', mode: 'cors' },
  ];

  for (const request of ignoredRequests) {
    let responded = false;
    harness.listeners.fetch({
      request,
      respondWith() {
        responded = true;
      },
    });
    assert.equal(responded, false, `Should ignore ${request.method} ${request.url}`);
  }
});

test('sw.js caches same-origin 200 GET responses and handles cache.put errors gracefully', async () => {
  const makeResponse = (body) => {
    const res = new Response(body, { status: 200 });
    Object.defineProperty(res, 'type', { value: 'basic' });
    return res;
  };

  const harness = createSwHarness({
    fetchImpl: async () => makeResponse('live-body'),
    putThrows: true,
  });

  let responsePromise;
  harness.listeners.fetch({
    request: { method: 'GET', url: 'https://example.com/assets/app.js', mode: 'cors' },
    respondWith(p) {
      responsePromise = p;
    },
  });

  const res = await responsePromise;
  assert.equal(res.status, 200);
  assert.equal(await res.text(), 'live-body');
});

test('sw.js offline fallback serves cached asset, /index.html for navigations, or 503 Response (never undefined)', async () => {
  const harness = createSwHarness({
    initialCaches: {
      'portfolio-v3': {
        '/index.html': new Response('<html>shell</html>', { status: 200 }),
      },
    },
  });

  // Navigation miss falls back to /index.html
  let navPromise;
  harness.listeners.fetch({
    request: { method: 'GET', url: 'https://example.com/projects', mode: 'navigate' },
    respondWith(p) {
      navPromise = p;
    },
  });
  const navRes = await navPromise;
  assert.equal(navRes.status, 200);
  assert.equal(await navRes.text(), '<html>shell</html>');

  // Non-navigation miss returns 503 Response (not undefined)
  let assetPromise;
  harness.listeners.fetch({
    request: { method: 'GET', url: 'https://example.com/missing.js', mode: 'cors' },
    respondWith(p) {
      assetPromise = p;
    },
  });
  const assetRes = await assetPromise;
  assert.ok(assetRes instanceof Response);
  assert.equal(assetRes.status, 503);
});
