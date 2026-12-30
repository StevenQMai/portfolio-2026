import { test, expect } from '@playwright/test'

test.use({ hasTouch: true })

test.beforeEach(async ({ page }) => {
  await page.route('https://api.weather.gov/**', route => route.abort())
  page.on('pageerror', error => { throw error })
})

test('dragging and flicking fabric settles, survives a theme change and leaves photos usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'light' })
  await page.goto('/pics')
  const blind = page.locator('#blind')
  const left = page.locator('.curtain.left')
  const blanket = page.locator('#blanket')
  const quilt = page.locator('.bed canvas').first()
  const pixels = () => quilt.evaluate(c => c.toDataURL())
  const start = await pixels()

  async function pull(button, dx, dy) {
    const b = await button.boundingBox()
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await page.mouse.down()
    await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 8 })
    await page.mouse.up()
  }
  const win = await page.locator('.drapes').boundingBox()
  await pull(blind, 0, win.height * .9)
  await expect(blind).toHaveAttribute('aria-pressed', 'true')
  await blind.press('ArrowUp')
  await expect(blind).toHaveAttribute('aria-pressed', 'mixed')
  await pull(left, win.width * .46, 0)
  await expect(left).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await left.boundingBox()).width).toBeGreaterThan(win.width / 2)

  await pull(blanket, -(await blanket.boundingBox()).width, 0)
  await expect(blanket).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(pixels).not.toBe(start)
  await page.locator('#theme-toggle').click()
  await expect(page.locator('.bed .night-layer')).toHaveCSS('opacity', '1')
  await blanket.press('ArrowDown')
  await expect.poll(pixels).toBe(start)
  await page.locator('#pet-cat').click()
  await expect(page.locator('.bed')).toHaveClass(/pet/)
  await expect(page.locator('.bed')).not.toHaveClass(/pet/)
  await page.locator('.framed').click()
  await page.locator('#back-room').click()
  await expect(left).toHaveAttribute('aria-pressed', 'true')
})

test('the far right trim pulls across the cat and can be dragged back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/pics')
  const quilt = page.locator('#blanket')
  for (const width of [1280, 900, 390]) {
    await page.setViewportSize({ width, height: 800 })
    const bed = await page.locator('.bed').boundingBox()
    const cat = page.locator('#pet-cat')
    const x = bed.x + bed.width - 2
    const y = bed.y + bed.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    const middle = bed.x + bed.width * .55
    await page.mouse.move(middle, y, { steps: 8 })
    await page.waitForTimeout(120)
    await page.mouse.up()
    await expect(quilt).toHaveAttribute('aria-pressed', 'mixed')
    const layers = page.locator('.bed canvas')
    const painted = () => layers.first().evaluate(c => c.toDataURL())
    await page.waitForTimeout(1000)
    const partial = await painted()
    await page.waitForTimeout(250)
    expect(await painted()).toBe(partial)
    await page.mouse.move(middle, y)
    await page.mouse.down()
    await page.mouse.move(bed.x + 1, y, { steps: 8 })
    await page.mouse.up()
    await expect(quilt).toHaveAttribute('aria-pressed', 'true')
    await expect(cat).toBeHidden()
    // Cover the whole sleeping sprite, ears through paws, in both themes.
    await expect.poll(() => layers.evaluateAll(canvases => canvases.every(c => {
      const x = Number(getComputedStyle(c.parentElement).getPropertyValue('--cat'))
      const scale = c.height / 84
      const pixels = c.getContext('2d').getImageData(x * scale, 24 * scale, 27 * scale, 14 * scale)
      return pixels.data.every((v, i) => i % 4 !== 3 || v === 255)
    }))).toBe(true)
    await page.mouse.move(bed.x + 2, y)
    await page.mouse.down()
    await page.mouse.move(x, y, { steps: 8 })
    await page.mouse.up()
    await expect(quilt).toHaveAttribute('aria-pressed', 'false')
    await expect(cat).toBeVisible()
    await expect.poll(() => layers.first().evaluate(c =>
      c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(Boolean)
    )).toBe(false)
  }
})

test('left ivy stays in front of the moving curtain in both themes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await page.goto('/pics')
  const panel = page.locator('.curtain.left')
  const ivy = () => page.locator('.drapes canvas').evaluateAll(([day, night]) => {
    const width = Math.round(day.width * 20 / 198)
    const read = canvas => canvas.getContext('2d').getImageData(0, 4, width, 16).data
    const light = read(day), dark = read(night)
    const leaves = []
    for (let i = 0; i < light.length; i += 4) {
      if (light[i + 1] > light[i]) leaves.push([i, ...light.slice(i, i + 4), ...dark.slice(i, i + 4)])
    }
    return leaves
  })
  await expect.poll(async () => (await ivy()).length).toBeGreaterThan(60)
  const before = await ivy()
  await panel.click()
  await expect.poll(async () => (await panel.boundingBox()).width).toBeGreaterThan(150)
  expect(await ivy()).toEqual(before)
  await page.locator('#theme-toggle').click()
  await expect(page.locator('.drapes .night-layer')).toHaveCSS('opacity', '1')
  expect(await ivy()).toEqual(before)
})

test('the existing curtain folds, blind handle and blanket hem move during a drag', async ({ page }) => {
  await page.goto('/pics')
  const win = await page.locator('.drapes').boundingBox()
  const pull = page.locator('#blind')
  const start = await pull.boundingBox()
  await page.mouse.move(start.x + start.width * .68, start.y + start.height * .7)
  await page.mouse.down()
  await page.mouse.move(start.x + start.width * .68, start.y + start.height * .7 + 45)
  await expect.poll(async () => (await pull.boundingBox()).y - start.y).toBeCloseTo(45, -1)
  await page.mouse.up()

  const curtain = await page.locator('.curtain.left').boundingBox()
  const y = win.y + win.height * .7
  await page.mouse.move(curtain.x + 9, y)
  await page.mouse.down()
  await page.mouse.move(curtain.x + 59, y)
  // On the wide panel, both the upper corner and the old wooden tie
  // must be covered by uninterrupted folds while the hand is moving.
  await expect.poll(() => page.locator('.drapes canvas').first().evaluate(c => {
    const pen = c.getContext('2d')
    const scale = c.width / 198
    const corner = pen.getImageData(2 * scale, 2, 1, 1).data
    const tie = pen.getImageData(3 * scale, 72, 1, 1).data
    return corner[3] === 255 && tie[3] === 255 && tie[2] > 100
  })).toBe(true)
  await page.mouse.up()

  const bed = await page.locator('.bed').boundingBox()
  await page.mouse.move(bed.x + bed.width / 2, bed.y + bed.height * .65)
  await page.mouse.down()
  await page.mouse.move(bed.x + 1, bed.y + bed.height * .35)
  await expect.poll(() => page.locator('.bed canvas').first().evaluate(c =>
    c.getContext('2d').getImageData(Math.floor(c.width / 2), 71 * c.height / 84, 1, 1).data[3]
  )).toBe(255)
  await page.mouse.up()
})

test('phone touch can draw a curtain, pull the blind, tuck the blanket and pet the cat', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 })
  await page.goto('/pics')
  const touch = await page.context().newCDPSession(page)
  const drag = async (selector, dx, dy, fraction = .5) => {
    const button = page.locator(selector)
    const b = await button.boundingBox()
    const x = b.x + b.width * fraction, y = b.y + b.height / 2
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y: y + dy }] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(button).toHaveAttribute('aria-pressed', 'true')
  }
  await drag('#blind', 0, 125)
  await drag('.curtain.right', -125, 0)
  await drag('#blanket', -(await page.locator('.bed').boundingBox()).width, 0, .97)
  await expect(page.locator('#pet-cat')).toBeHidden()
  await page.locator('#blanket').tap()
  await page.locator('#pet-cat').tap()
  await expect(page.locator('.bed')).toHaveClass(/pet/)
  await expect(page.locator('.cat-nap')).toBeHidden()
})
