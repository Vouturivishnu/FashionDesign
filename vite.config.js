import { defineConfig } from 'vite';

export default defineConfig({
  // configure options if needed, but defaults are fine
  server: {
    port: 8000,
    open: true
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: true
  }
});
