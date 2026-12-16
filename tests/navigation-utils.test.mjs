import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeSectionScrollTop,
  getSectionIdsFromNav,
  pickActiveSectionId,
} from '../src/utils/sectionNavigation.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let viteServer;
let MobileBottomNav;
let navLinks;

before(async () => {
  viteServer = await createServer({
    root: rootDir,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'silent',
  });
  ({ default: MobileBottomNav } = await viteServer.ssrLoadModule('/src/components/MobileBottomNav.jsx'));
  ({ default: navLinks } = await viteServer.ssrLoadModule('/src/data/navigation.json'));
});

after(async () => {
  await viteServer?.close();
});

test('getSectionIdsFromNav extracts section IDs safely', () => {
  assert.deepEqual(
    getSectionIdsFromNav([
      { name: 'Home', href: '#home' },
      { name: 'Projects', href: '#projects' },
      { name: 'External', href: 'https://example.com' },
      null,
    ]),
    ['home', 'projects']
  );

  assert.equal(
    computeSectionScrollTop({ elementTop: 500, scrollY: 300, navHeight: 72, topGap: 24 }),
    704
  );
  assert.equal(computeSectionScrollTop({ elementTop: 40, scrollY: 0, navHeight: 72, topGap: 24 }), 0);
});

test('pickActiveSectionId handles scroll boundaries, tall sections, and hysteresis', () => {
  const sectionIds = ['home', 'projects', 'skills', 'experience', 'contact'];

  assert.equal(
    pickActiveSectionId({
      sectionIds,
      intersections: new Map([['projects', { isIntersecting: true, top: 100, bottom: 700 }]]),
      scrollY: 10,
      viewportHeight: 800,
      scrollHeight: 4000,
      currentId: 'projects',
    }),
    'home'
  );

  assert.equal(
    pickActiveSectionId({
      sectionIds,
      intersections: new Map([['experience', { isIntersecting: true, top: -200, bottom: 500 }]]),
      scrollY: 3200,
      viewportHeight: 800,
      scrollHeight: 4000,
      currentId: 'experience',
    }),
    'contact'
  );

  assert.equal(
    pickActiveSectionId({
      sectionIds,
      intersections: new Map([
        ['projects', { isIntersecting: true, top: -500, bottom: 120 }],
        ['skills', { isIntersecting: true, top: 120, bottom: 760 }],
      ]),
      scrollY: 1200,
      viewportHeight: 800,
      scrollHeight: 4000,
      currentId: 'projects',
    }),
    'skills'
  );

  // Hysteresis avoids flicker when two sections have nearly equal visible coverage
  assert.equal(
    pickActiveSectionId({
      sectionIds,
      intersections: new Map([
        ['skills', { isIntersecting: true, top: 0, bottom: 260 }],
        ['experience', { isIntersecting: true, top: 320, bottom: 600 }],
      ]),
      scrollY: 1900,
      viewportHeight: 800,
      scrollHeight: 4000,
      currentId: 'skills',
    }),
    'skills'
  );
});

test('MobileBottomNav renders semantic landmark, sliding indicator, and active aria-current in SSR', () => {
  const html = renderToStaticMarkup(
    React.createElement(MobileBottomNav, {
      links: navLinks,
      activeHref: '#skills',
      isMobileViewport: true,
      isOverlayOpen: false,
    })
  );

  assert.ok(html.includes('aria-label="Mobile section navigation"'));
  assert.ok(html.includes('class="mobile-dock__indicator"'));
  assert.ok(html.includes('--active-index:2'));
  assert.ok(html.includes('href="#skills"'));
  assert.ok(html.includes('aria-current="location"'));
  for (const item of navLinks) {
    assert.ok(html.includes(item.name));
    assert.ok(html.includes(`href="${item.href}"`));
  }
});
