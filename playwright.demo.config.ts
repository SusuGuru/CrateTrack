import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/demo',
  timeout: 150_000,
  workers: 1,
  use: { baseURL: 'http://localhost:3100', channel: 'chrome' },
});
