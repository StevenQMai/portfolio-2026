import { test, expect } from '@playwright/test'

test.use({ hasTouch: true })

test.beforeEach(async ({ page }) => {
  await page.route('https://api.weather.gov/**', route => route.abort())
  page.on('pageerror', error => { throw error })
})

const layouts = [
  { name: 'wide', width: 1280, bed: 120, cat: 68 },
  { name: 'mid', width: 900, bed: 134, cat: 51 },
  { name: 'tall', width: 390, bed: 60, cat: 17 }
]

async function waitForBed(page) {
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.bed-cloth')
    if (!canvas || canvas.width < 30) return false
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) return true
    return false
  })
}

async function geometry(page) {
  const box = await page.locator('#blanket').boundingBox()
  const width = await page.locator('.bed').evaluate(el =>
    Number(getComputedStyle(el).getPropertyValue('--w')))
  return {
    at: (x, y) => ({
      x: box.x + x / (width + 1) * box.width,
      y: box.y + y / 84 * box.height
    })
  }
}

const clothPixels = page => page.locator('.bed-cloth').first().evaluate(canvas => canvas.toDataURL())

async function settledCloth(page) {
  let previous = await clothPixels(page)
  let stable = 0
  await expect.poll(async () => {
    const current = await clothPixels(page)
    stable = current === previous ? stable + 1 : 0
    previous = current
    return stable
  }, { intervals: [60], timeout: 1500 }).toBe(2)
  return previous
}

test('a raised hem falls all the way back onto the mattress', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/pics')
  await waitForBed(page)
  const { at } = await geometry(page)
  const top = await edgeAt(page, 30, 'top')
  const start = at(30, top + 1)
  const raised = at(30, 11)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(raised.x, raised.y, { steps: 10 })
  await settledCloth(page)
  const held = await edgeAt(page, 30, 'top')
  expect(held).toBeLessThan(14)
  await page.mouse.up()
  await settledCloth(page)
  const resting = await edgeAt(page, 30, 'top')
  expect(Math.abs(resting - top)).toBeLessThanOrEqual(1)

  // Reproduce a high diagonal pull from the middle of the hanging fabric.
  await dragArt(page, 55, 54, 12, -10)
  await settledCloth(page)
  for (const x of [4, 20, 40, 50, 112]) {
    expect(await edgeAt(page, x, 'top')).toBeGreaterThanOrEqual(top - 1)
    expect(await edgeAt(page, x, 'bottom')).toBeGreaterThan(60)
  }
})

test('dragging the middle of the quilt moves the fabric without a click toggle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/pics')
  await waitForBed(page)
  const { at } = await geometry(page)
  const from = at(41, 51)
  const to = at(45, 37)
  const before = await edgeAt(page, 41, 'top')
  await page.mouse.move(from.x, from.y)
  await expect(page.locator('#blanket')).toHaveCSS('cursor', 'grab')
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 5 })
  await expect.poll(() => edgeAt(page, 45, 'top')).toBeLessThan(before - 6)
  await page.mouse.up()
  await settledCloth(page)
  expect(Math.abs((await edgeAt(page, 45, 'top')) - before)).toBeLessThanOrEqual(1)
  expect(await edgeAt(page, 110, 'top')).toBeGreaterThan(before - 6)
})

// Find the top or bottom boundary of painted cloth at an artwork column.
async function edgeAt(page, x, from) {
  return page.locator('.bed-cloth').first().evaluate((canvas, [x, from]) => {
    const width = Math.round(canvas.width / 3)
    const height = Math.round(canvas.height / 3)
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    const column = Math.max(0, Math.min(width - 1, Math.floor(x)))
    const rows = []
    for (let y = 0; y < height; y++) {
      let painted = false
      for (let dy = 0; dy < 3 && !painted; dy++) {
        for (let dx = 0; dx < 3; dx++) {
          if (data[4 * ((y * 3 + dy) * canvas.width + column * 3 + dx) + 3]) {
            painted = true
            break
          }
        }
      }
      rows.push(painted)
    }
    if (from === 'top') {
      for (let y = 0; y < height; y++) if (rows[y]) return y
    } else {
      for (let y = height - 1; y >= 0; y--) if (rows[y]) return y + 1
    }
    return null
  }, [x, from])
}

// Compare the cat sprite's opaque pixels with the cloth painted above it.
async function catCoverage(page) {
  return page.evaluate(() => {
    const cat = document.querySelector('.bed-cat')
    const cloth = document.querySelector('.bed-cloth')
    const catData = cat.getContext('2d').getImageData(0, 0, cat.width, cat.height).data
    const clothData = cloth.getContext('2d').getImageData(0, 0, cloth.width, cloth.height).data
    const scaleX = cloth.width / cat.width
    const scaleY = cloth.height / cat.height
    const painted = (x, y) => {
      const left = Math.floor(x * scaleX)
      const top = Math.floor(y * scaleY)
      for (let dy = 0; dy < scaleY; dy++) {
        for (let dx = 0; dx < scaleX; dx++) {
          if (clothData[4 * ((top + dy) * cloth.width + left + dx) + 3]) return true
        }
      }
      return false
    }
    let total = 0, covered = 0, opaque = 0, exposed = null
    for (let y = 0; y < cat.height; y++) {
      for (let x = 0; x < cat.width; x++) {
        if (!catData[4 * (y * cat.width + x) + 3]) continue
        opaque++
        if (y < 20 || y > 36) continue
        total++
        if (painted(x, y)) covered++
        else if (!exposed) exposed = [x, y]
      }
    }
    return { total, covered, opaque, exposed }
  })
}

async function dragArt(page, fromX, fromY, toX, toY) {
  const { at } = await geometry(page)
  const from = at(fromX, fromY)
  const to = at(toX, toY)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 14 })
  await page.mouse.up()
}

async function clickArt(page, x, y) {
  const { at } = await geometry(page)
  const point = at(x, y)
  await page.mouse.click(point.x, point.y)
}

test('dragging and flicking fabric settles and leaves photos usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'light' })
  await page.goto('/pics')
  const blind = page.locator('#blind')
  const left = page.locator('.curtain.left')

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

  await page.locator('#theme-toggle').click()
  await expect(page.locator('.drapes .night-layer')).toHaveCSS('opacity', '1')
  await page.locator('#pet-cat').click()
  await expect(page.locator('.bed')).toHaveClass(/pet/)
  await expect(page.locator('.bed')).not.toHaveClass(/pet/, { timeout: 3000 })
  await page.locator('.framed').first().click()
  await page.locator('#back-room').click()
  await expect(left).toHaveAttribute('aria-pressed', 'true')
})

test('blanket edges drag directly over and off the cat in every room layout', async ({ page }) => {
  test.setTimeout(60000)
  await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'light' })
  for (const room of layouts) {
    await page.setViewportSize({ width: room.width, height: 800 })
    await page.goto('/pics')
    await waitForBed(page)
    const blanket = page.locator('#blanket')
    const cat = page.locator('#pet-cat')
    const bed = page.locator('.bed')
    const center = room.cat + 13
    await expect(blanket).toHaveAttribute('aria-pressed', 'false')
    await expect(cat).toBeVisible()

    let top = await edgeAt(page, center, 'top')
    expect(top).toBeLessThan(40)
    const startUrl = await clothPixels(page)

    // Hold the top hem at the cat and carry it up until the cat is covered.
    const { at } = await geometry(page)
    const from = at(center, top + 1.5)
    const to = at(center, 18)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 14 })
    await expect(blanket).toHaveAttribute('aria-pressed', 'true')
    await expect(cat).toBeHidden()
    expect(Math.abs((await edgeAt(page, center, 'top')) - 18)).toBeLessThanOrEqual(4)
    const held = await catCoverage(page)
    expect(held.total).toBeGreaterThan(0)
    expect(held.covered).toBe(held.total)
    await page.mouse.up()
    const coveredUrl = await settledCloth(page)
    await page.waitForTimeout(350)
    expect(await clothPixels(page)).toBe(coveredUrl)
    expect(coveredUrl).not.toBe(startUrl)
    await expect(bed).toHaveClass(/covered/)
    await expect(bed).toHaveClass(/head-covered/)
    const covered = await catCoverage(page)
    expect(covered.opaque).toBeGreaterThan(0)
    expect(covered.covered).toBe(covered.total)
    expect(covered.exposed).toBeNull()

    // Regrab the moved edge, pull it partway down and pet an exposed pixel.
    top = await edgeAt(page, center, 'top')
    await dragArt(page, center, top + 1.5, center, 29)
    await expect(blanket).toHaveAttribute('aria-pressed', 'mixed')
    await expect(cat).toBeVisible()
    await expect(bed).not.toHaveClass(/covered/)
    const partial = await catCoverage(page)
    expect(partial.covered).toBeGreaterThan(0)
    expect(partial.covered).toBeLessThan(partial.total)
    expect(partial.exposed).not.toBeNull()
    await clickArt(page, partial.exposed[0] + .5, partial.exposed[1] + .5)
    await expect(bed).toHaveClass(/pet/)
    if (room.name === 'wide') await expect(bed).not.toHaveClass(/pet/, { timeout: 3000 })

    // Regrab again and pull the cloth clear of the cat.
    top = await edgeAt(page, center, 'top')
    await dragArt(page, center, top + 1.5, center, 43)
    await expect(blanket).toHaveAttribute('aria-pressed', 'false')
    await expect(cat).toBeVisible()
    const bare = await catCoverage(page)
    expect(bare.covered).toBe(0)
    expect(bare.exposed).not.toBeNull()
    await expect(bed).not.toHaveClass(/covered|head-covered/)

    // A further drag from the resulting shape can tuck the cat back in.
    top = await edgeAt(page, center, 'top')
    await dragArt(page, center, top + 1.5, center, 18)
    await expect(blanket).toHaveAttribute('aria-pressed', 'true')
    const tucked = await catCoverage(page)
    expect(tucked.covered).toBe(tucked.total)
  }
})

test('a folded blanket survives theme changes, layout resizes and the photo viewer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'light' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/pics')
  await waitForBed(page)
  const blanket = page.locator('#blanket')
  const cat = page.locator('#pet-cat')
  await dragArt(page, 81, 36.5, 81, 18)
  await expect(blanket).toHaveAttribute('aria-pressed', 'true')
  await expect(cat).toBeHidden()
  const covered = await settledCloth(page)

  await page.locator('#theme-toggle').click()
  await expect(page.locator('.bed-cloth.night-layer')).toHaveCSS('opacity', '1')
  const sameShape = await page.evaluate(() => {
    const [day, night] = [...document.querySelectorAll('.bed-cloth')]
    if (day.width !== night.width || day.height !== night.height) return false
    const a = day.getContext('2d').getImageData(0, 0, day.width, day.height).data
    const b = night.getContext('2d').getImageData(0, 0, night.width, night.height).data
    for (let i = 3; i < a.length; i += 4) {
      if ((a[i] > 0) !== (b[i] > 0)) return false
    }
    return true
  })
  expect(sameShape).toBe(true)
  await expect(blanket).toHaveAttribute('aria-pressed', 'true')
  await expect(cat).toBeHidden()

  await page.locator('.framed').first().click()
  await page.locator('#back-room').click()
  await expect(blanket).toHaveAttribute('aria-pressed', 'true')
  expect(await clothPixels(page)).toBe(covered)

  for (const room of layouts.slice(1)) {
    await page.setViewportSize({ width: room.width, height: 800 })
    await expect.poll(() => page.locator('.bed').evaluate(el =>
      Number(getComputedStyle(el).getPropertyValue('--w')))).toBe(room.bed)
    await expect.poll(() => page.locator('.bed-cloth').first().evaluate(c => c.width))
      .toBe((room.bed + 1) * 3)
    await expect(blanket).toHaveAttribute('aria-pressed', 'true')
    await expect(cat).toBeHidden()
    const coverage = await catCoverage(page)
    expect(coverage.covered).toBe(coverage.total)
  }

  await page.setViewportSize({ width: 1280, height: 800 })
  await expect.poll(() => page.locator('.bed').evaluate(el =>
    Number(getComputedStyle(el).getPropertyValue('--w')))).toBe(120)
  await clickArt(page, 60, 48)
  await expect(blanket).toHaveAttribute('aria-pressed', 'false', { timeout: 2000 })
  await expect(cat).toBeVisible()
  const bare = await catCoverage(page)
  expect(bare.covered).toBe(0)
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

test('the curtain folds, blind handle and blanket hem move during a drag', async ({ page }) => {
  await page.goto('/pics')
  await waitForBed(page)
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

  const { at } = await geometry(page)
  const top = await edgeAt(page, 81, 'top')
  const from = at(81, top + 1.5)
  const to = at(81, 18)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 10 })
  await expect(page.locator('#blanket')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => edgeAt(page, 81, 'top')).toBeLessThan(25)
  await page.mouse.up()
})

test('reduced motion and keyboard controls tuck and uncover the cat', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
  await page.goto('/pics')
  await waitForBed(page)
  const blanket = page.locator('#blanket')
  const cat = page.locator('#pet-cat')
  await blanket.focus()
  await page.keyboard.press('ArrowUp')
  await expect(blanket).toHaveAttribute('aria-pressed', 'true')
  await expect(cat).toBeHidden()
  const covered = await catCoverage(page)
  expect(covered.covered).toBe(covered.total)

  await page.keyboard.press('ArrowDown')
  await expect(blanket).toHaveAttribute('aria-pressed', 'false')
  await expect(cat).toBeVisible()
  expect((await catCoverage(page)).covered).toBe(0)

  await blanket.press('Enter')
  await expect(blanket).toHaveAttribute('aria-pressed', 'true')
  await expect(cat).toBeHidden()
})

test('phone touch can draw a curtain, pull the blind, drag the blanket and pet the cat', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 })
  await page.goto('/pics')
  await waitForBed(page)
  const touch = await page.context().newCDPSession(page)
  const swipe = async (from, to) => {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
    for (let i = 1; i <= 8; i++) {
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{
          x: from.x + (to.x - from.x) * i / 8,
          y: from.y + (to.y - from.y) * i / 8
        }]
      })
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const drag = async (selector, dx, dy, fraction = .5) => {
    const button = page.locator(selector)
    const b = await button.boundingBox()
    const x = b.x + b.width * fraction, y = b.y + b.height / 2
    await swipe({ x, y }, { x: x + dx, y: y + dy })
    await expect(button).toHaveAttribute('aria-pressed', 'true')
  }
  await drag('#blind', 0, 125)
  await drag('.curtain.right', -125, 0, .5)

  const { at } = await geometry(page)
  const top = await edgeAt(page, 30, 'top')
  const from = at(30, top + 1.5)
  const to = at(30, 18)
  await swipe(from, to)
  await expect(page.locator('#blanket')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#pet-cat')).toBeHidden()

  await page.locator('#blanket').tap()
  await expect(page.locator('#blanket')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('#pet-cat')).toBeVisible()
  await page.locator('#pet-cat').tap()
  await expect(page.locator('.bed')).toHaveClass(/pet/)
  await expect(page.locator('.cat-nap')).toBeHidden()

  // A finger can grab the patterned middle, well away from either hem.
  const uncoveredTop = await edgeAt(page, 30, 'top')
  await swipe(at(30, 51), at(30, 64))
  await expect.poll(() => edgeAt(page, 30, 'top')).toBeGreaterThan(uncoveredTop + 6)
})
