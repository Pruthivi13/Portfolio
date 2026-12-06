import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeCollectionItems,
  resolveManagedImageRef,
  resolveResumeHref,
  sanitizeSafeHref,
} from '../src/utils/media.js';

test('normalizeCollectionItems supports both legacy array and CMS wrapped object shapes', () => {
  assert.deepEqual(normalizeCollectionItems([{ id: 1 }]), [{ id: 1 }]);
  assert.deepEqual(normalizeCollectionItems({ items: [{ id: 2 }] }), [{ id: 2 }]);
  assert.deepEqual(normalizeCollectionItems(null), []);
});

test('sanitizeSafeHref preserves safe links/spaces and blocks unsafe protocols & traversal', () => {
  assert.equal(sanitizeSafeHref('#projects'), '#projects');
  assert.equal(sanitizeSafeHref('https://github.com/Pruthivi13'), 'https://github.com/Pruthivi13');
  assert.equal(
    sanitizeSafeHref('/uploads/resume/My Resume 2026.pdf'),
    '/uploads/resume/My%20Resume%202026.pdf'
  );
  assert.equal(sanitizeSafeHref('javascript:alert(1)'), null);
  assert.equal(sanitizeSafeHref('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeSafeHref('/uploads/../secret.txt'), null);
});

test('resolveManagedImageRef resolves bundled and uploaded images safely while blocking executables & SVG uploads', () => {
  assert.deepEqual(resolveManagedImageRef('avatar.svg', { allowDefaultSvg: true }), {
    kind: 'bundled',
    fileName: 'avatar.svg',
    isDefaultAvatar: true,
  });
  assert.equal(resolveManagedImageRef('/uploads/evil.svg', { allowDefaultSvg: true }), null);
  assert.deepEqual(resolveManagedImageRef('Note mint.png'), {
    kind: 'bundled',
    fileName: 'Note mint.png',
    isDefaultAvatar: false,
  });
  assert.deepEqual(resolveManagedImageRef('/uploads/projects/Mobile Shot 1.jpg'), {
    kind: 'public',
    src: '/uploads/projects/Mobile%20Shot%201.jpg',
  });
  assert.equal(resolveManagedImageRef('/uploads/payload.js'), null);
  assert.equal(resolveManagedImageRef('/uploads/page.html'), null);
});

test('resolveResumeHref prioritizes valid uploaded PDF over external resumeLink fallback', () => {
  assert.equal(
    resolveResumeHref({
      resumePdf: '',
      resumeLink: 'https://drive.google.com/file/d/abc/view',
    }),
    'https://drive.google.com/file/d/abc/view'
  );
  assert.equal(
    resolveResumeHref({
      resumePdf: '/uploads/resume/Pruthiviraj Resume.pdf',
      resumeLink: 'https://drive.google.com/file/d/abc/view',
    }),
    '/uploads/resume/Pruthiviraj%20Resume.pdf'
  );
  assert.equal(
    resolveResumeHref({
      resumePdf: '/uploads/resume/malware.exe',
      resumeLink: 'https://drive.google.com/file/d/abc/view',
    }),
    'https://drive.google.com/file/d/abc/view'
  );
});
