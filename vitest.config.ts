import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      'packages/core',
      'packages/validate',
      'packages/colombia',
      'packages/snapshot',
      'packages/cli',
    ],
  },
});
