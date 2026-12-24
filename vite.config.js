import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { port: 5566 },
  test: { testTimeout: 60000 } // o servidor do GitHub é mais lento que um PC
});
