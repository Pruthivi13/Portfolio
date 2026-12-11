import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXPECTED_RESUME_URL =
  'https://drive.google.com/file/d/1CKpGhmPrFeAOCaenDhqS8x3UFS9-35rW/view?usp=sharing';

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(rootDir, relPath), 'utf8'));
}

function readJsonItems(relPath) {
  const data = readJson(relPath);
  return Array.isArray(data) ? data : data?.items;
}

test('projects.json has flagship order, unique IDs, existing images, valid links, categories, and no duplicate tech tags', () => {
  const projects = readJsonItems('src/data/projects.json');
  assert.ok(Array.isArray(projects) && projects.length >= 5);

  assert.equal(projects[0].title, 'LifeOS');
  assert.equal(projects[1].title, 'NoteMint');
  assert.equal(projects[2].title, 'CivicDesk');
  assert.equal(projects[3].title, 'AlumniConnect');
  assert.equal(projects[4].title, 'Campus Connect');

  const ids = new Set();
  for (const project of projects) {
    assert.ok(project.id !== undefined, `Project "${project.title}" missing id`);
    assert.ok(!ids.has(project.id), `Duplicate project id: ${project.id}`);
    ids.add(project.id);

    assert.ok(typeof project.title === 'string' && project.title.trim().length > 0);
    assert.ok(typeof project.category === 'string' && project.category.trim().length > 0);
    assert.ok(typeof project.link === 'string' && /^https?:\/\//.test(project.link));

    const imgPath = path.join(rootDir, 'src/assets/projects', project.image);
    assert.ok(fs.existsSync(imgPath), `Missing image asset for ${project.title}: ${project.image}`);

    assert.ok(Array.isArray(project.features) && project.features.length > 0);
    assert.ok(Array.isArray(project.tech) && project.tech.length > 0);
    const uniqueTech = new Set(project.tech);
    assert.equal(
      uniqueTech.size,
      project.tech.length,
      `Duplicate tech tags found in project "${project.title}": ${project.tech.join(', ')}`
    );
  }
});

test('navigation, quicklinks, skills, experience, certifications, hero, and footer data match profile & valid shapes', () => {
  const nav = readJson('src/data/navigation.json');
  assert.ok(Array.isArray(nav) && nav.length > 0);
  for (const item of nav) {
    assert.ok(typeof item.name === 'string' && item.name.length > 0);
    assert.ok(typeof item.href === 'string' && item.href.startsWith('#') && item.href.length > 1);
  }

  const quicklinks = readJsonItems('src/data/quicklinks.json');
  assert.ok(Array.isArray(quicklinks) && quicklinks.length > 0);
  for (const link of quicklinks) {
    assert.ok(typeof link.name === 'string' && link.name.length > 0);
    assert.ok(typeof link.url === 'string' && /^(?:https?:\/\/|\/uploads\/)/.test(link.url));
  }
  const resumeQuickLink = quicklinks.find((l) => l.name === 'Resume');
  assert.equal(resumeQuickLink?.url, EXPECTED_RESUME_URL);

  const skills = readJsonItems('src/data/skills.json');
  assert.equal(skills.length, 6);
  for (const category of skills) {
    assert.ok(typeof category.title === 'string' && category.title.length > 0);
    assert.ok(Array.isArray(category.skills) && category.skills.length > 0);
    assert.equal(new Set(category.skills).size, category.skills.length);
  }

  const expData = readJson('src/data/experience.json');
  assert.ok(Array.isArray(expData.experience) && expData.experience.length > 0);
  assert.equal(expData.experience[0].title, 'Programmer Analyst Trainee');
  assert.equal(expData.experience[1].period, 'May 2024 – Jun 2024');
  assert.ok(Array.isArray(expData.education) && expData.education.length > 0);
  assert.equal(expData.education[0].grade, 'CGPA: 8.71');
  assert.ok(Array.isArray(expData.certifications) && expData.certifications.length >= 8);
  for (const cert of expData.certifications) {
    assert.ok(typeof cert.title === 'string' && cert.title.length > 0);
    if (cert.url) {
      assert.ok(/^https?:\/\//.test(cert.url), `Invalid cert URL for ${cert.title}`);
    }
  }

  const hero = readJson('src/data/hero.json');
  assert.ok(typeof hero.title === 'string' && typeof hero.name === 'string');
  assert.equal(hero.resumeLink, EXPECTED_RESUME_URL);
  assert.ok(Array.isArray(hero.buttons) && hero.buttons.length > 0);
  const resumeBtn = hero.buttons.find((b) => b.text === 'View Resume');
  assert.equal(resumeBtn?.href, EXPECTED_RESUME_URL);

  const footer = readJson('src/data/footer.json');
  assert.equal(footer.email, 'mail.to.pruthivi@gmail.com');
  assert.equal(footer.phone || '', '');
  assert.ok(typeof footer.phonePolicy === 'string' && footer.phonePolicy.length > 0);
  assert.ok(Array.isArray(footer.social) && footer.social.length > 0);
});

test('Decap CMS config and admin HTML enforce pinned version, editorial workflow, and zero production local_backend', () => {
  const adminHtml = fs.readFileSync(path.join(rootDir, 'public/admin/index.html'), 'utf8');
  const configYml = fs.readFileSync(path.join(rootDir, 'public/admin/config.yml'), 'utf8');

  assert.ok(adminHtml.includes('decap-cms@3.19.0/dist/decap-cms.js'));
  assert.ok(adminHtml.includes('integrity="sha384-'));
  assert.ok(adminHtml.includes('cms-reauth-btn'));
  assert.ok(!/refresh_token/i.test(adminHtml));
  assert.ok(configYml.includes('publish_mode: editorial_workflow'));
  assert.ok(configYml.includes('open_authoring: false'));
  assert.ok(!configYml.includes('local_backend'));
  assert.ok(!/client_secret|ghp_|gho_|ghu_|ghr_/i.test(configYml));
});

test('.gitignore and .env.example protect secrets and forbid VITE_ secret exposure', () => {
  const gitignore = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8');
  for (const rule of [
    '.env',
    '.env.*',
    '.env*.local',
    '!.env.example',
    '.vercel',
    '*.pem',
    '*.key',
    '*credentials*.json',
    'oauth*.json',
  ]) {
    assert.ok(gitignore.includes(rule), `Missing .gitignore rule: ${rule}`);
  }

  const envExample = fs.readFileSync(path.join(rootDir, '.env.example'), 'utf8');
  assert.ok(/^OAUTH_CLIENT_ID=\s*$/m.test(envExample));
  assert.ok(/^OAUTH_CLIENT_SECRET=\s*$/m.test(envExample));
  assert.ok(/^OAUTH_STATE_SECRET=\s*$/m.test(envExample));
  assert.ok(!/^VITE_/m.test(envExample), '.env.example must never prefix confidential vars with VITE_');
});

test('globals.css preserves exact light and dark monochrome palette variables', () => {
  const globalsCss = fs.readFileSync(path.join(rootDir, 'src/styles/globals.css'), 'utf8');
  for (const token of [
    '--bg-primary: #ffffff;',
    '--bg-secondary: #f5f5f5;',
    '--text-primary: #111111;',
    '--text-secondary: #555555;',
    '--border-color: #111111;',
    '--bg-primary: #0f0f0f;',
    '--bg-secondary: #1a1a1a;',
    '--text-primary: #f5f5f5;',
    '--text-secondary: #aaaaaa;',
    '--border-color: #444444;',
  ]) {
    assert.ok(globalsCss.includes(token), `Missing required palette token: ${token}`);
  }
});
