import { defineConfig } from 'vite';

const backendTarget = process.env.VITE_BACKEND_URL || 'http://127.0.0.1:8765';
const vtonTarget = process.env.VITE_VTON_URL || 'http://127.0.0.1:8766';

export default defineConfig({
  server: {
    port: 8000,
    open: false,
    proxy: {
      '/api/status': { target: vtonTarget, changeOrigin: true },
      '/api/data': { target: vtonTarget, changeOrigin: true },
      '/api/upload': { target: vtonTarget, changeOrigin: true },
      '/api/preprocess': { target: vtonTarget, changeOrigin: true },
      '/api/tryon': { target: vtonTarget, changeOrigin: true },
      '/api/jobs': { target: vtonTarget, changeOrigin: true },
      '/api/color-advice': { target: vtonTarget, changeOrigin: true },
      '/api/rerun': { target: vtonTarget, changeOrigin: true },
      '/api/enhance': { target: vtonTarget, changeOrigin: true },
      '/api/delete-image': { target: vtonTarget, changeOrigin: true },
      '/api/restore-photos': { target: vtonTarget, changeOrigin: true },
      '/examples/data': { target: vtonTarget, changeOrigin: true },
      '/catalog': { target: vtonTarget, changeOrigin: true },
      '/outputs': { target: vtonTarget, changeOrigin: true },
      '/uploads/orders': { target: backendTarget, changeOrigin: true },
      '/uploads': { target: vtonTarget, changeOrigin: true },
      '/api': { target: backendTarget, changeOrigin: true }
    }
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: true,
    rollupOptions: {
      input: {
        main: 'index.html',
        tailor: 'tailor.html'
      }
    }
  }
});
