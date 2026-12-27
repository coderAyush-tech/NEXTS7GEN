import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const localApiProxy = {
  '/api': {
    target: 'http://localhost:8080',
  },
};

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  server: {
    proxy: localApiProxy,
  },
  preview: {
    proxy: localApiProxy,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    css: true,
    restoreMocks: true,
  },
});
