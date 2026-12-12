import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  build: {
    sourcemap: false,
    minify: 'esbuild',
  },
  esbuild: {
    legalComments: 'none',
    drop: mode === 'production' ? ['debugger', 'console'] : [],
  },
  server: {
    fs: {
      strict: true,
      deny: ['.env', '.env.*', 'server/**', 'api/**', '**/server/data/**', '*.key', '*.pem', 'vercel.json', 'render.yaml'],
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: false,
        configure: (proxy) => {
          proxy.on('error', (_err, _req, res) => {
            if ('writeHead' in res && typeof res.writeHead === 'function' && !res.headersSent) {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  error: 'BriefReady API server is not reachable on port 8787. Start it with npm run dev.',
                }),
              );
            }
          });
        },
      },
    },
  },
}));
