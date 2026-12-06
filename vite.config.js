import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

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

  return {
    name: 'admin-static-rewrite',
    configureServer(server) {
      server.middlewares.use(rewriteAdmin);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewriteAdmin);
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
