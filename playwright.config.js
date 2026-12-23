import { defineConfig } from '@playwright/test';

// Runs against the production build (vite preview) in the system Chrome.
export default defineConfig({
  testDir: 'tests',
  timeout: 45_000,
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173/',
    channel: 'chrome',
    trace: 'off',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173/',
    // REUSE_SERVER=1 when a preview server is already up, so parts of the suite can run side by side
    reuseExistingServer: Boolean(process.env.REUSE_SERVER),
    timeout: 60_000,
  },
});
