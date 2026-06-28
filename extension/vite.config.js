import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.json';
import { resolve } from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  const dynamicManifest = { ...manifest };

  // Inject the key if it exists in .env
  if (env.VITE_EXTENSION_KEY) {
    dynamicManifest.key = env.VITE_EXTENSION_KEY;
  }

  // Inject the OAuth client ID if it exists in .env
  if (env.VITE_OAUTH_CLIENT_ID) {
    dynamicManifest.oauth2 = {
      client_id: env.VITE_OAUTH_CLIENT_ID,
      scopes: ["https://www.googleapis.com/auth/drive.appdata"]
    };
  }

  return {
    plugins: [
      react(),
      crx({ manifest: dynamicManifest }),
    ],
    resolve: {
      alias: {
        '@': resolve(__dirname, './src'),
      },
    },
    build: {
      rollupOptions: {
        input: {
          popup: resolve(__dirname, 'src/pages/popup/index.html'),
          dashboard: resolve(__dirname, 'src/pages/dashboard/index.html'),
          options: resolve(__dirname, 'src/pages/options/index.html')
        }
      }
    }
  };
});
