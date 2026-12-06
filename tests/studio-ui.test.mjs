import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readText(relPath) {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

test('public/admin/index.html preserves Decap security invariants and loads Portfolio Studio assets', () => {
  const html = readText('public/admin/index.html');

  // Viewport must remain pinch-zoom accessible on mobile
  assert.match(html, /name="viewport"[^>]*width=device-width,\s*initial-scale=1\.0,\s*viewport-fit=cover/);
  assert.doesNotMatch(html, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/i);

  // Studio assets and Decap pinned SRI integrity
  assert.ok(html.includes('href="/admin/mobile.css"'));
  assert.ok(html.includes('href="/admin/studio.css"'));
  assert.ok(html.includes('decap-cms@3.19.0/dist/decap-cms.js'));
  assert.ok(html.includes('integrity="sha384-MAdObDadoqoePDQvPhzv1agDE3KloGTIeks4xnidQUtcLLejonvqG0S6cAMuNa2D"'));
  assert.ok(html.includes("registerPreviewStyle('/admin/preview.css')"));

  // Identity & theme controls without exposing secrets
  assert.ok(html.includes('id="studio-topbar"'));
  assert.ok(html.includes('id="studio-theme-toggle"'));
  assert.ok(html.includes('id="cms-auth-banner"'));
  assert.ok(html.includes('id="cms-reauth-btn"'));
  assert.ok(html.includes('id="cms-dismiss-btn"'));
  assert.ok(html.includes('MAX_UPLOAD_BYTES'));
  assert.ok(html.includes('ALLOWED_MEDIA_EXTENSIONS'));
  assert.ok(html.includes("hostname === 'localhost' || hostname === '127.0.0.1'"));
  assert.doesNotMatch(html, /refresh_token|CLIENT_SECRET|VITE_/i);
});

test('Portfolio Studio stylesheets define cohesive light/dark monochrome tokens, focus rings, reduced motion, and mobile guards', () => {
  const studioCss = readText('public/admin/studio.css');
  const previewCss = readText('public/admin/preview.css');
  const mobileCss = readText('public/admin/mobile.css');

  // Light and dark theme support in both admin chrome and preview frame
  assert.ok(studioCss.includes(':root {'));
  assert.ok(studioCss.includes(":root[data-theme='dark']"));
  assert.ok(previewCss.includes(":root[data-theme='dark']"));

  // Accessibility & reduced motion
  assert.ok(studioCss.includes(':focus-visible'));
  assert.ok(studioCss.includes('@media (prefers-reduced-motion: reduce)'));
  assert.ok(studioCss.includes('min-height: 44px'));

  // Zero forbidden SaaS blur/glassmorphism/glow anti-patterns
  assert.doesNotMatch(studioCss, /backdrop-filter\s*:/i);

  // Mobile modal positioning fix remains preserved in mobile.css
  assert.ok(mobileCss.includes('div:has(> [role="dialog"])'));
  assert.ok(mobileCss.includes('[role="dialog"] button[aria-label="Close"]'));
});

test('Public portfolio app never imports CMS or Studio styles or dependencies', () => {
  const pkg = JSON.parse(readText('package.json'));
  const allDeps = Object.keys({ ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) });
  assert.ok(!allDeps.some((d) => /decap|netlify-cms/i.test(d)));

  const srcFiles = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|jsx|ts|tsx|css)$/i.test(entry.name)) srcFiles.push(full);
    }
  }
  walk(path.join(rootDir, 'src'));

  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(content, /decap-cms|\/admin\/studio\.css|\/admin\/mobile\.css|\/admin\/preview\.css/i);
  }
});
