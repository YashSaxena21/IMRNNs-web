const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 2,
  timeout: 30000,
  use: { baseURL: 'http://127.0.0.1:8765', browserName: 'chromium', reducedMotion: 'reduce' },
  webServer: { command: 'python3 scripts/serve.py --port 8765', url: 'http://127.0.0.1:8765', reuseExistingServer: !process.env.CI },
  reporter: 'list',
});
