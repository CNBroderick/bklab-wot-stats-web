import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4193',
    channel: process.env.BROWSER_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : 'chromium'),
    screenshot: 'only-on-failure',
  },
  webServer: { command: 'npm run preview -- --port 4193 --strictPort', url: 'http://127.0.0.1:4193' },
})
