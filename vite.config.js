import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base Vite config for Bolu AI PWA (deployed on Cloudflare Pages)
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
