import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(rootDir, 'dist');
const distAssetsDir = path.join(distDir, 'assets');
const distIndexPath = path.join(distDir, 'index.html');

const MIME_BY_EXT = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function resolveHashedAssetUrl(rawSrcPath, assetFiles) {
  const cleanPath = decodeURIComponent(rawSrcPath.split('?')[0]);
  const baseName = path.basename(cleanPath);
  const ext = path.extname(baseName).toLowerCase();
  const stem = baseName.slice(0, baseName.length - ext.length);
  const match = assetFiles.find(
    (file) => file.startsWith(`${stem}-`) && file.toLowerCase().endsWith(ext)
  );
  if (match) {
    return `/assets/${encodeURIComponent(match)}`;
  }
  const sourceFile = path.join(rootDir, cleanPath.replace(/^\/+/, ''));
  if (fs.existsSync(sourceFile)) {
    const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
    const data = fs.readFileSync(sourceFile).toString('base64');
    return `data:${mime};base64,${data}`;
  }
  return rawSrcPath;
}

async function prerender() {
  if (!fs.existsSync(distIndexPath)) {
    throw new Error(`Missing built index.html at ${distIndexPath}`);
  }

  const assetFiles = fs.existsSync(distAssetsDir) ? fs.readdirSync(distAssetsDir) : [];

  const vite = await createServer({
    root: rootDir,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
    const rawAppHtml = renderToString(React.createElement(App));
    const appHtml = rawAppHtml.replace(/\/src\/assets\/[^"'\s,)]+/g, (match) =>
      resolveHashedAssetUrl(match, assetFiles)
    );
    const builtHtml = fs.readFileSync(distIndexPath, 'utf8');
    const marker = '<!--app-html-->';
    if (!builtHtml.includes(marker)) {
      throw new Error('Could not find <!--app-html--> marker in dist/index.html');
    }
    const finalHtml = builtHtml.replace(marker, appHtml);
    fs.writeFileSync(distIndexPath, finalHtml, 'utf8');
    console.log(`Prerendered semantic portfolio HTML into dist/index.html (${appHtml.length} chars).`);
  } finally {
    await vite.close();
  }
}

prerender();
