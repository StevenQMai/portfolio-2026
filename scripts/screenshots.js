import { chromium } from '@playwright/test'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 4183, strictPort: true } })
let browser
try {
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
  for (const [name, width, height] of [['desktop',1440,900], ['mobile',390,844]]) {
    for (const colorScheme of ['light','dark']) {
      const page = await browser.newPage({
        viewport: { width, height }, colorScheme, reducedMotion: 'reduce',
        deviceScaleFactor: 2, isMobile: name === 'mobile', hasTouch: name === 'mobile'
      })
      await page.goto('http://127.0.0.1:4183/')
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: 'output/screenshots/' + name + '-' + colorScheme + '.png' })
      await page.close()
    }
  }
} finally {
  await browser?.close()
  await server.close()
}
