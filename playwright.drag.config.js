import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: 'http://127.0.0.1:4187',
    channel: process.env.CHROME_CHANNEL || 'chrome',
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce'
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4187 --strictPort',
    url: 'http://127.0.0.1:4187',
    reuseExistingServer: false
  },
  workers: 2,
  reporter: 'list'
})

