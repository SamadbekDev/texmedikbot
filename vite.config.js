import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Mini app manbasi: webapp/  →  build natijasi: dist/
export default defineConfig({
  root: 'webapp',
  base: './',
  envDir: process.cwd(), // loyiha ildizidagi .env (faqat VITE_ bilan boshlanganlari brauzerga chiqadi)
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    // `npm run dev` paytida API so'rovlari Node serverga (server.js) uzatiladi
    proxy: { '/api': 'http://localhost:3000', '/img/uploads': 'http://localhost:3000', '/stories': 'http://localhost:3000' },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: ['es2019', 'safari13'],
  },
});
