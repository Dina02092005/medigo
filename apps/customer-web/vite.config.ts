import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const appDir = path.dirname(fileURLToPath(import.meta.url));
const reactDir = path.resolve(appDir, 'node_modules/react').replace(/\\/g, '/');
const reactDomDir = path.resolve(appDir, 'node_modules/react-dom').replace(/\\/g, '/');

export default defineConfig(({ command }) => ({
  base: process.env.MEDIGO_BASE_PATH || (command === 'build' ? '/customer/' : '/'),
  envDir: '../../',
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: [
      { find: /^react(\/.*)?$/, replacement: `${reactDir}$1` },
      { find: /^react-dom(\/.*)?$/, replacement: `${reactDomDir}$1` },
    ],
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'gsap',
      'gsap/ScrollTrigger',
    ],
  },
  server: {
    host: '0.0.0.0',
    port: 5176,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('proxyReq', (request) => request.removeHeader('origin'));
          proxy.on('error', (_err, _req, res) => {
            if (res && 'writeHead' in res && !res.headersSent) {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({
                statusCode: 503,
                error: 'Service Unavailable',
                message: 'MediGo API is currently starting or unreachable on port 3000. Start it with "npm run dev" or "npm run dev:customer".',
              }));
            }
          });
        },
      },
    },
  },
}));
