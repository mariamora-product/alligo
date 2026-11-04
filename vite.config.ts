import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

// Two entry points, as in SRC: the demo/console (index.html) and the driver's
// standalone mobile entry (driver.html) — the link an insurer would send.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: { app: resolve(__dirname, 'index.html'), driver: resolve(__dirname, 'driver.html') },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: ['src/test-setup.ts'],
  },
} as never);
