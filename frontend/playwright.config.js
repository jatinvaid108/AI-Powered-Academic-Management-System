import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testIgnore: '**/f[2345].spec.js',
  timeout: 30_000,
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'retain-on-failure' },
  webServer:
    process.env.PLAYWRIGHT_EXTERNAL_SERVER === 'true'
      ? undefined
      : {
          command: 'npm run preview -- --host 127.0.0.1',
          port: 4173,
          reuseExistingServer: !process.env.CI,
        },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
