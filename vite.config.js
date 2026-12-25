import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    // The public preview is served through a quick tunnel whose hostname
    // changes every run, so preview mode must accept arbitrary Host headers.
    allowedHosts: true,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1800,
  },
});
