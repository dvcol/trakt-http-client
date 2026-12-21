import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The independently installed v2 preview has its own Vitest version and generated API.
    exclude: [...configDefaults.exclude, 'v2/**'],
    globals: true,
    alias: {
      '~/': new URL('./lib/', import.meta.url).pathname,
    },
  },
});
