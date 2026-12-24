import { defineConfig } from 'vite';
export default defineConfig({ base: './', worker: { format: 'es' }, build: { target: 'es2022', rollupOptions: { input: { index: 'index.html', demo: 'demo.html' } } }, server: { port: 5173, strictPort: true } });
