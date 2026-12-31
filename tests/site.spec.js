import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'

const paths = ['/', '/experience', '/projects', '/education', '/pics', '/contact']
const widths = [
  [320, 568], [375, 667], [390, 844], [430, 932], [768, 1024],
  [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [3440, 1440]
]

test.beforeEach(async ({ page }) => {
  await page.route('https://api.weather.gov/**', route => route.abort())
  page.on('pageerror', error => { throw error })
})

test('all static entries are present, including the original files', async ({ request }) => {
  for (const path of paths) {
    const local = await readFile('dist' + path + '/index.html', 'utf8')
    expect(local).toContain('<section id="' + (path.slice(1) || 'intro') + '"')
    if (path === '/pics') expect(local).toContain('<title>Room · Steven Mai</title>')
    const response = await request.get(path)
    expect(response.ok()).toBeTruthy()
  }
  for (const asset of ['career/Steven_Mai_Resume.pdf', 'pics/childhood.jpg', 'pics/beanie.jpg', 'pics/recording_booth.jpg']) {
    const response = await request.get('/assets/' + asset)
    expect(response.ok()).toBeTruthy()
    expect((await response.body()).equals(await readFile('assets/' + asset))).toBe(true)
  }
})

test('deep links, navigation, keyboard, history, refresh and 404', async ({ page }) => {
  await page.goto('/not-here')
  await page.getByText('Back to the intro').click()
  for (const path of paths.slice(1)) {
    await page.locator('nav a[href="' + path + '"]').click()
    await expect(page).toHaveURL(path)
    await expect(page.locator('nav [aria-current]')).toHaveAttribute('href', path)
    await page.reload()
    await expect(page.locator('#' + path.slice(1))).toBeVisible()
  }
  await page.goBack()
  await expect(page.locator('#pics')).toBeVisible()
  await page.goForward()
  await expect(page.locator('#contact')).toBeVisible()
  await page.locator('nav a[href="/"]').press('Enter')
  for (const link of await page.locator('.bio a').all()) {
    const href = await link.getAttribute('href')
    await link.click()
    await expect(page).toHaveURL(href)
    await page.goBack()
  }
})

for (const colorScheme of ['light','dark']) {
  test(colorScheme + ' layouts, nav, landscape and mascot at ten widths', async ({ page }) => {
    test.setTimeout(90000)
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
    for (const [width,height] of widths) {
      await page.setViewportSize({ width, height })
      for (const path of paths) {
        if (width < 736 && paths.indexOf(path) > 2) await page.locator('#more').click()
        await page.locator('nav a[href="' + path + '"]').click()
        const info = await page.evaluate(() => {
          const rect = sel => document.querySelector(sel).getBoundingClientRect()
          const active = rect('nav [aria-current]')
          const marker = active.width ? active : rect('#more')
          const cat = rect('.cat')
          const scene = rect('.panorama')
          const buttons = [...document.querySelectorAll('nav a, #more')]
            .map(el => el.getBoundingClientRect()).filter(b => b.width)
          return {
            scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            excess: document.body.scrollHeight - innerHeight,
            navGap: rect('#theme-toggle').left - buttons.at(-1).right,
            markerOffset: Math.abs(marker.left + marker.width / 2 - cat.x - cat.width / 2),
            tree: scene.left + .335 * scene.width,
            sun: scene.left + .646 * scene.width,
            sunTop: scene.top + .0265 * scene.width,
            pictureLoaded: document.querySelector('img.day').naturalWidth
          }
        })
        const note = width + path
        expect(info.scroll, note).toBe(0)
        expect(info.navGap, note).toBeGreaterThan(1)
        expect(info.markerOffset, note).toBeLessThan(2)
        if (path === '/pics') {
          expect(info.excess, note).toBeLessThanOrEqual(1)
          for (const print of await page.locator('.print').all()) {
            await expect(print).toBeInViewport({ ratio: .99 })
          }
        }
        if (path === '/') {
          expect(info.excess, note).toBeLessThanOrEqual(1)
          expect(info.tree).toBeGreaterThan(0)
          expect(info.sun).toBeLessThan(width)
          expect(info.sunTop, note).toBeGreaterThan(0)
          expect(info.pictureLoaded).toBe(640)
        }
      }
    }
  })
  test(colorScheme + ' WCAG A and AA automated checks', async ({ page }) => {
    test.setTimeout(90000)
    await page.emulateMedia({ colorScheme })
    for (const path of [...paths, '/lost']) {
      await page.goto(path)
      await page.evaluate(() => document.fonts.ready)
      const result = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
      expect.soft(result.violations.map(v => [v.id, v.nodes.map(n => [n.target, n.failureSummary])]), path).toEqual([])
    }
  })
}

test('system, saved theme, daylight saving time, coin and reduced motion', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.clock.setFixedTime(new Date('2026-07-11T17:22:00Z'))
  await page.goto('/')
  await expect(page.locator('#clock')).toHaveText('1:22 PM EDT')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.locator('#theme-toggle').click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.clock.setFixedTime(new Date('2026-12-11T17:22:00Z'))
  await page.reload()
  await expect(page.locator('#clock')).toHaveText('12:22 PM EST')
  await page.locator('.coin-btn').click()
  await expect(page.locator('.coin')).toHaveAttribute('style', /rotateY/)
  await expect(page.locator('.cat')).toHaveCSS('animation-name', 'none')
  const frame = () => page.locator('#weather').evaluate(el => el.toDataURL())
  const first = await frame()
  await page.waitForTimeout(340)
  expect(await frame()).toEqual(first)
})

test('animation advances, cat walks to the current page and settles', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const first = await page.locator('#weather').evaluate(el => el.toDataURL())
  for (const path of ['/contact', '/']) {
    const frames = await page.evaluate(async path => {
      const cat = document.querySelector('.cat')
      const link = document.querySelector('nav a[href="' + path + '"]')
      link.click()
      const destination = link.offsetLeft + link.offsetWidth / 2
      const poses = new Set()
      while (Math.abs(cat.offsetLeft - destination) > 1) {
        poses.add(parseFloat(getComputedStyle(cat).backgroundPositionX))
        await new Promise(requestAnimationFrame)
      }
      return [...poses]
    }, path)
    expect(frames.length).toBeGreaterThan(1)
    expect(Math.min(...frames)).toBeGreaterThanOrEqual(50)
    await expect(page.locator('.cat')).toHaveCSS('animation-name', 'nap')
  }
  expect(await page.locator('#weather').evaluate(el => el.toDataURL())).not.toEqual(first)
  // Facing left must not reverse the captured cat's horizontal travel.
  const facing = await page.locator('.cat').evaluate(cat =>
    [null, '::before'].map(part => new DOMMatrix(getComputedStyle(cat, part).transform).a))
  expect(facing).toEqual([1, -1])
})

test('mobile disclosure, Escape and tab access', async ({ page }) => {
  await page.setViewportSize({width: 375, height: 667})
  await page.goto('/')
  const more = page.locator('#more')
  await more.press('Enter')
  await page.keyboard.press('Tab')
  await expect(page.locator('nav a[href="/education"]')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(more).toBeFocused()
  await expect(page.locator('#extras')).toBeHidden()
})

test('contact copy, profiles, email and phone handoffs', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await page.goto('/contact')
  for (const button of await page.locator('.copy-value').all()) {
    await button.click()
    await expect(page.locator('#notice')).toHaveText('Copied to clipboard')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await button.evaluate(el => el.previousElementSibling.textContent))
  }
  expect(await page.locator('.directory a').evaluateAll(els => els.map(el => el.href))).toEqual([
    'mailto:stevenmaidev@gmail.com','mailto:smai34@gatech.edu','tel:+14703578505',
    'https://www.linkedin.com/in/steven-mai7/','https://www.instagram.com/realstvn/','https://github.com/StevenQMai'
  ])
})

test('resume tab, download and dismissal', async ({ page }) => {
  await page.goto('/')
  const popup = page.waitForEvent('popup')
  await page.locator('.socials [data-resume]').click()
  const pdf = await popup
  await expect(pdf).toHaveURL(/Steven_Mai_Resume.pdf/)
  await pdf.close()
  const download = page.waitForEvent('download')
  await page.getByText('Download PDF').click()
  expect((await download).suggestedFilename()).toBe('steven-mai-resume.pdf')
  await page.locator('.socials [data-resume]').click()
  await page.keyboard.press('Escape')
  await expect(page.locator('#download')).toBeHidden()
})

test('narrow touch navigation, photo selection, sound and theme', async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    viewport: { width: 375, height: 667 }, isMobile: true,
    hasTouch: true, deviceScaleFactor: 2, reducedMotion: 'reduce'
  })
  await page.goto(baseURL)
  await page.locator('#sound-toggle').tap()
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('nav a[href="/experience"]').tap()
  await expect(page.locator('#experience')).toBeVisible()
  await page.locator('#more').tap()
  await page.locator('nav a[href="/pics"]').tap()
  await page.locator('.print').first().tap()
  await page.locator('#shutter').tap()
  await expect(page.locator('#photos img')).toBeVisible()
  await page.locator('#clear-pics').tap()
  await expect(page.locator('#photos img')).toHaveCount(0)
  await page.locator('#theme-toggle').tap()
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  await page.close()
})

test('automatic theme changes and session override when storage is blocked', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage blocked') } })
  })
  await page.emulateMedia({colorScheme:'light'})
  await page.goto('/')
  await page.emulateMedia({colorScheme:'dark'})
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  await page.locator('#theme-toggle').click()
  await page.emulateMedia({colorScheme:'light'})
  await page.emulateMedia({colorScheme:'dark'})
  await expect(page.locator('html')).toHaveAttribute('data-theme','light')
})

test('the footer and its shadow match the page throughout theme changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await page.goto('/projects')
  for (const theme of ['dark', 'light']) {
    await page.locator('#theme-toggle').click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await page.locator('footer').evaluate(footer => {
      const transitions = [document.body, footer].flatMap(el => el.getAnimations())
        .filter(animation => animation instanceof CSSTransition)
      for (const animation of transitions) animation.pause()
      for (const fraction of [0.25, 0.5, 0.75]) {
        for (const animation of transitions) animation.currentTime = 700 * fraction
        const paper = getComputedStyle(document.body).backgroundColor
        const style = getComputedStyle(footer)
        if (style.backgroundColor !== paper || !style.boxShadow.includes(paper)) {
          throw new Error(`Footer mismatch at ${fraction}: ${paper}, ${style.backgroundColor}, ${style.boxShadow}`)
        }
      }
      for (const animation of transitions) animation.finish()
    })
  }
})

test('ink spreads from the theme switch and retreats to it on mobile', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/projects')
  const toggle = page.locator('#theme-toggle')
  for (const theme of ['dark', 'light']) {
    await toggle.press('Enter')
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await expect.poll(() => toggle.evaluate(button => {
      const path = document.querySelector('#ink-mask path')
      if (!path) return false
      const { x, y, width, height } = button.getBoundingClientRect()
      const center = new DOMPoint(x + width / 2, y + height / 2)
      const root = document.documentElement
      const old = getComputedStyle(root, '::view-transition-old(root)')
      const nightReceding = root.dataset.theme === 'light'
      return old.clipPath.includes('ink-mask') && button.contains(document.elementFromPoint(center.x, center.y)) &&
        path.isPointInFill(center) === nightReceding && path.isPointInFill(new DOMPoint(1, 1)) !== nightReceding
    })).toBe(true)
    await expect(page.locator('#ink-mask')).toHaveCount(0)
    await expect(toggle).toBeFocused()
  }
})

test('room theme tendrils lift pieces and shake without widening the phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.goto('/pics')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  for (const direction of ['normal', 'reverse']) {
    await page.locator('#theme-toggle').click()
    await expect.poll(() => page.evaluate(() => {
      const canvas = document.querySelector('.ink-tendrils')
      if (!canvas) return
      const motions = document.getAnimations().map(a => a.effect)
      const pulls = motions.filter(effect => effect.pseudoElement?.startsWith('::view-transition-image-pair(ink-piece-'))
      const shake = motions.find(effect => effect.pseudoElement === '::view-transition')
      if (!shake || pulls.length < 4) return
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
      return {
        visible: pixels.data.some(value => value > 0),
        direction: pulls[0].getTiming().direction,
        width: document.body.scrollWidth
      }
    })).toEqual({ visible: true, direction, width: 390 })
    await expect(page.locator('.ink-tendrils')).toHaveCount(0)
    await expect(page.locator('[style*="ink-piece-"]')).toHaveCount(0)
  }
})

test('interrupted theme tendrils burn away in both directions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme })
    await page.goto('/projects')
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    const toggle = page.locator('#theme-toggle')
    const { x, y, width, height } = await toggle.boundingBox()
    const tap = () => page.mouse.click(x + width / 2, y + height / 2)
    await tap()
    const glowing = () => page.evaluate(() => {
      const canvas = document.querySelector('.ink-tendrils')
      if (!canvas) return 0
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
      let bright = 0, total = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (!pixels[i + 3]) continue
        total++
        if (pixels[i] > 220) bright++
      }
      return bright || -total
    })
    await expect.poll(glowing).toBeLessThan(-100)
    await tap()
    await expect.poll(glowing, { intervals: [25] }).toBeGreaterThan(0)
    await expect(page.locator('.ink-tendrils')).toHaveCount(0)
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await page.evaluate(() => localStorage.removeItem('theme'))
  }
})

test('theme wipe reverses cleanly and respects reduced motion', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await page.goto('/#intro')
  const toggle = page.locator('#theme-toggle')
  const wipe = page.locator('#ink-mask')
  await toggle.click()
  await expect(wipe).toBeAttached()
  await expect(page.locator('.sky-wipe')).toHaveCount(0)
  await toggle.click()
  await expect(wipe).toHaveCount(0)
  await expect(page.locator('.ink-tendrils')).toHaveCount(0)
  await expect(page.locator('.day')).toHaveCSS('opacity', '1')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await toggle.click()
  await expect(wipe).toHaveCount(0)
  await expect(page.locator('#ink-mask')).toHaveCount(0)
  await expect(page.locator('.ink-tendrils')).toHaveCount(0)
  await expect(page.locator('.night')).toHaveCSS('opacity', '1')
})

test('landscape details follow direct links, history and interrupted page changes', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-04-10T14:00:00Z'))
  const student = page.locator('.student canvas')
  const frame = () => student.evaluate(el => el.toDataURL())
  const scenes = new Map()
  for (const path of [...paths, '/lost']) {
    await page.goto(path)
    await expect.poll(() => student.evaluate(el =>
      el.getContext('2d').getImageData(0, 0, el.width, el.height).data.some(value => value)
    )).toBe(true)
    scenes.set(path, await frame())
  }
  expect(new Set(scenes.values()).size).toBe(7)

  await page.getByText('Back to the intro').click()
  expect(await frame()).toBe(scenes.get('/'))
  await page.goBack()
  expect(await frame()).toBe(scenes.get('/lost'))

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.locator('nav a[href="/education"]').click()
  await page.locator('nav a[href="/pics"]').click()
  await expect.poll(frame).toBe(scenes.get('/pics'))
  await page.goBack()
  await expect.poll(frame).toBe(scenes.get('/education'))
})
