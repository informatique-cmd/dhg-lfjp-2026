import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
        allowedHosts: true,
      },
      plugins: [react()],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      build: {
        rollupOptions: {
          output: {
            manualChunks(id) {
              const normalized = id.replace(/\\/g, '/');
              if (!normalized.includes('/node_modules/')) return;

              if (normalized.includes('/@firebase/firestore') || normalized.includes('/firebase/firestore')) {
                return 'vendor-firebase-firestore';
              }
              if (normalized.includes('/@firebase/auth') || normalized.includes('/firebase/auth')) {
                return 'vendor-firebase-auth';
              }
              if (normalized.includes('/firebase/') || normalized.includes('/@firebase/')) {
                return 'vendor-firebase-core';
              }
              if (
                normalized.includes('/recharts/') ||
                normalized.includes('/d3-') ||
                normalized.includes('/victory-vendor/')
              ) {
                return 'vendor-recharts';
              }
              if (normalized.includes('/lucide-react/')) {
                return 'vendor-icons';
              }
              if (/\/node_modules\/(react|react-dom|scheduler)\//.test(normalized)) {
                return 'vendor-react';
              }
              return 'vendor';
            },
          },
        },
      },
    };
});
