import { test, expect } from '@playwright/test'

test('sound starts on request, fades out, and reuses the same context', async ({ page }) => {
  await page.addInitScript(() => {
    window.contexts = []
    window.AudioContext = class extends AudioContext {
      constructor() {
        super()
        window.contexts.push(this)
        this.meter = this.createAnalyser()
        this.meter.smoothingTimeConstant = 0
      }
      createGain() {
        const node = super.createGain()
        if (!this.master) {
          this.master = node
          node.connect(this.meter)
        }
        return node
      }
    }
  })
  await page.goto('/#intro')
  const button = page.getByRole('button', { name: 'Music and sound effects' })
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  await expect(page.evaluate(() => window.contexts.length)).resolves.toBe(0)
  const signal = () => page.evaluate(() => {
    const meter = window.contexts[0].meter
    const data = new Float32Array(meter.fftSize)
    meter.getFloatTimeDomainData(data)
    return Math.max(...data.map(Math.abs))
  })
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(signal).toBeGreaterThan(.003)
  await page.locator('#theme-toggle').click()
  await page.locator('#weather').press('r')
  await page.locator('nav a[href="/projects"]').click()
  await button.click()
  await expect.poll(() => page.evaluate(() => window.contexts[0].state)).toBe('suspended')
  await expect.poll(signal).toBeLessThan(.001)
  await button.click()
  await expect.poll(signal).toBeGreaterThan(.003)
  expect(await page.evaluate(() => window.contexts.length)).toBe(1)
})
