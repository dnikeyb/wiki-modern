const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.cjs',
  timeout: 30000,
  fullyParallel: true,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { browserName: 'firefox', viewport: { width: 1440, height: 1000 }, locale: 'de-DE', screenshot: 'only-on-failure', trace: 'off' },
});
