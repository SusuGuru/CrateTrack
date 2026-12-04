import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL: process.env.CRATETRACK_ORIGIN || 'http://localhost:3000',
    channel: 'chrome',
  },
});
