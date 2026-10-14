import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
  },
  resolve: {
    alias: {
      '@siteplan/domain': path.resolve(__dirname, 'packages/domain/src'),
      '@siteplan/geometry': path.resolve(__dirname, 'packages/geometry/src'),
      '@siteplan/cad-import': path.resolve(__dirname, 'packages/cad-import/src'),
      '@siteplan/persistence': path.resolve(__dirname, 'packages/persistence/src'),
    },
  },
});
