import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/f[2345].spec.js',
  timeout: 60_000,
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:4174', trace: 'off' },
  webServer:
    process.env.F2_EXTERNAL_SERVER === 'true'
      ? undefined
      : {
          command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4174 --bypass-lock',
          port: 4174,
          reuseExistingServer: false,
          env: { VITE_ENABLE_MOCK_API: 'true' },
        },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
