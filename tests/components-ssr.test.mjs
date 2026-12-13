import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let viteServer;
let App;

before(async () => {
  viteServer = await createServer({
    root: rootDir,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'silent',
  });
  ({ default: App } = await viteServer.ssrLoadModule('/src/App.jsx'));
});

after(async () => {
  await viteServer?.close();
});

test('App renders full portfolio HTML safely without DOM/WebGL/localStorage', () => {
  const html = renderToStaticMarkup(React.createElement(App));

  assert.ok(html.includes('Pruthiviraj'));
  assert.ok(html.includes('Programmer Analyst Trainee'));
  assert.ok(html.includes('PROJECTS'));
  assert.ok(html.includes('SKILLS AND TECHNOLOGIES'));
  assert.ok(html.includes('EXPERIENCE &amp; EDUCATION'));
  assert.ok(html.includes('CERTIFICATIONS &amp; WORKSHOPS'));
  assert.ok(html.includes('GET IN TOUCH'));

  // Loading screen renders cleanly in SSR with progressbar semantics
  assert.ok(html.includes('class="page-loader '));
  assert.ok(html.includes('role="progressbar"'));

  // Skip link & main landmark
  assert.ok(html.includes('href="#main-content"'));
  assert.ok(html.includes('<main id="main-content">'));

  // Every navigation link target ID must exist in the rendered DOM
  const nav = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'src/data/navigation.json'), 'utf8')
  );
  for (const item of nav) {
    const id = item.href.replace(/^#/, '');
    assert.ok(html.includes(`id="${id}"`), `Missing section id="${id}" for nav item ${item.name}`);
  }

  // Mobile toggle accessibility attributes
  assert.ok(html.includes('aria-expanded="false"'));
  assert.ok(html.includes('aria-controls="navbar-menu"'));

  // Project filter buttons with native aria-pressed state
  assert.ok(html.includes('class="projects__filter-btn" aria-pressed="true">All</button>'));
  assert.ok(html.includes('class="projects__filter-btn" aria-pressed="false">Full-Stack &amp; AI</button>'));
  assert.ok(html.includes('class="projects__filter-btn" aria-pressed="false">Frontend / UI</button>'));

  // Flagship CivicDesk & Campus Connect present
  assert.ok(html.includes('CivicDesk'));
  assert.ok(html.includes('Campus Connect'));
  assert.ok(html.includes('CGPA: 8.71'));
  assert.ok(html.includes('Claude Code: Building Faster with AI, from Prototype to Prod'));
  assert.ok(html.includes('OpenAI Cyber Solutions Practitioner'));
  assert.ok(html.includes('https://oaipartnernetwork.credential.net/3308144d-731a-41fe-92b1-98bd0131f844'));

  // Project screenshots use lazy loading, async decoding, and explicit dimensions
  const screenshotMatches = html.match(/class="[^"]*project-card__screenshot/g) || [];
  const rawProjects = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'src/data/projects.json'), 'utf8')
  );
  const projects = Array.isArray(rawProjects) ? rawProjects : rawProjects.items;
  assert.equal(screenshotMatches.length, projects.length);
  const lazyMatches = html.match(/loading="lazy" decoding="async" class="[^"]*project-card__screenshot/g) || [];
  assert.equal(lazyMatches.length, projects.length);

  // No duplicate Tailwind CSS badge in Campus Connect card
  const campusCardStart = html.indexOf('Campus Connect');
  const nextSectionStart = html.indexOf('id="skills"');
  const campusSlice = html.slice(campusCardStart, nextSectionStart);
  const tailwindTagMatches = campusSlice.match(/<span class="tag">Tailwind CSS<\/span>/g) || [];
  assert.equal(tailwindTagMatches.length, 1);

  // Footer contact uses privacy-safe mailto links without exposing raw phone digits in tel:
  assert.ok(html.includes('href="mailto:mail.to.pruthivi@gmail.com"'));
  assert.ok(!html.includes('href="tel:'));
  assert.ok(html.includes('DIRECT CALL'));
  assert.ok(html.includes('aria-roledescription="carousel"'));
});
