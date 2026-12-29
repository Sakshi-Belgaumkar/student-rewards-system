import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// During development the Vite server forwards /api/* to the Express backend,
// so the browser sees a single origin (no CORS configuration needed).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': { target: 'http://localhost:5000', changeOrigin: true } } }
});
