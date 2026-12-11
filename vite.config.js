import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, 'dist');

function adminRoutePlugin() {
  const rewriteAdmin = (req, _res, next) => {
    const reqUrl = req.url || '';
    const pathname = reqUrl.split('?')[0];
    if (pathname === '/admin' || pathname === '/admin/') {
      const qs = reqUrl.includes('?') ? reqUrl.slice(reqUrl.indexOf('?')) : '';
      req.url = `/admin/index.html${qs}`;
    }
    next();
  };

  const preview404 = (req, res, next) => {
    const reqUrl = req.url || '/';
    const rawPathname = reqUrl.split('?')[0];
    let pathname = rawPathname;
    try {
      pathname = decodeURIComponent(rawPathname);
    } catch {
      pathname = rawPathname;
    }
    if (pathname === '/' || pathname === '/index.html') {
      return next();
    }
    const cleanRel = pathname.replace(/^\/+/, '');
    const candidate = path.resolve(DIST_DIR, cleanRel);
    const inDist =
      candidate === DIST_DIR || candidate.startsWith(`${DIST_DIR}${path.sep}`);
    if (inDist && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return next();
    }
    const notFoundPath = path.join(DIST_DIR, '404.html');
    if (fs.existsSync(notFoundPath)) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(fs.readFileSync(notFoundPath));
      return;
    }
    next();
  };

  return {
    name: 'admin-static-rewrite',
    configureServer(server) {
      server.middlewares.use(rewriteAdmin);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewriteAdmin);
      server.middlewares.use(preview404);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), adminRoutePlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/ogl')) {
            return 'webgl';
          }
          if (
            id.includes('node_modules/react-dom') ||
            id.includes('node_modules/react/')
          ) {
            return 'react-vendor';
          }
        },
      },
    },
  },
});
