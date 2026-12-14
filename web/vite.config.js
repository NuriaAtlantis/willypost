import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import i18n from './i18n-plugin.mjs';

const target = 'http://localhost:4747';

export default defineConfig({
  base: '/',
  // Los textos se escriben en español; este plugin añade la versión en inglés (ver i18n-plugin.mjs).
  plugins: [react({ babel: { plugins: [i18n] } })],
  resolve: { alias: { '@i18n': fileURLToPath(new URL('./src/i18n/index.js', import.meta.url)) } },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  server: {
    port: 5173,
    proxy: { '/api': target, '/media': target, '/oauth': target },
  },
  preview: {
    port: 4173,
    proxy: { '/api': target, '/media': target, '/oauth': target },
  },
});
