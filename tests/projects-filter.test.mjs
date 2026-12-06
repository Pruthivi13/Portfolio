import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let viteServer;
let projectsUtils;
let projectsData;

before(async () => {
  viteServer = await createServer({
    root: rootDir,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'silent',
  });
  projectsUtils = await viteServer.ssrLoadModule('/src/utils/projects.js');
  projectsData = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'src/data/projects.json'), 'utf8')
  );
});

after(async () => {
  await viteServer?.close();
});

test('getProjectCategories returns All followed by unique categories', () => {
  const { getProjectCategories } = projectsUtils;
  assert.deepEqual(getProjectCategories(projectsData), [
    'All',
    'Full-Stack & AI',
    'Frontend / UI',
  ]);
  assert.deepEqual(getProjectCategories(null), ['All']);
});

test('filterProjects filters accurately by category and handles All/empty inputs', () => {
  const { filterProjects } = projectsUtils;

  const items = Array.isArray(projectsData) ? projectsData : projectsData.items;
  assert.equal(filterProjects(projectsData, 'All').length, items.length);
  assert.equal(filterProjects(projectsData, '').length, items.length);

  const fullStack = filterProjects(projectsData, 'Full-Stack & AI');
  assert.ok(fullStack.length > 0);
  assert.ok(fullStack.every((p) => p.category === 'Full-Stack & AI'));
  assert.ok(fullStack.some((p) => p.title === 'CivicDesk'));

  const frontend = filterProjects(projectsData, 'Frontend / UI');
  assert.ok(frontend.length > 0);
  assert.ok(frontend.every((p) => p.category === 'Frontend / UI'));

  assert.deepEqual(filterProjects(projectsData, 'NonExistent'), []);
  assert.deepEqual(filterProjects(null, 'All'), []);
});
