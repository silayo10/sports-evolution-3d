import { defineConfig } from 'vitest/config';

// GitHub Pages serves the app from /sports-evolution-3d/.
// Native (Capacitor) builds load from the app bundle root, so they use a relative base.
export default defineConfig(({ mode }) => ({
  base: mode === 'native' ? './' : '/sports-evolution-3d/',
  build: { target: 'es2020', chunkSizeWarningLimit: 1200 },
  test: { include: ['tests/**/*.test.ts'] },
}));
