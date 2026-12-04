import { defineConfig } from 'vite';

// base './' para que todas las rutas sean relativas (GitHub Pages o subdominio propio).
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'static',
    target: 'es2020',
    chunkSizeWarningLimit: 700,
  },
});
