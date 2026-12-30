import { test, expect } from '@playwright/test'
import { meadowColors, seasonAt } from '../src/seasons.js'
import { visitor } from '../src/visitor.js'

const station = 'https://api.weather.gov/stations/KATL/observations/latest'

test('seasons change at Atlanta midnight, including the year boundary', () => {
  expect(seasonAt(new Date('2026-03-01T04:59Z'))).toBe('winter')
  expect(seasonAt(new Date('2026-03-01T05:00Z'))).toBe('spring')
  expect(seasonAt(new Date('2026-06-01T04:00Z'))).toBe('summer')
  expect(seasonAt(new Date('2026-09-01T04:00Z'))).toBe('fall')
  expect(seasonAt(new Date('2026-12-01T05:00Z'))).toBe('winter')
})

test('the cat arrives, sits beside the student, then walks back out', () => {
  function catAt(time) {
    let position = null
    const context = {
      save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, fillRect() {}, scale() {},
      translate(x) { position = x }
    }
    visitor(context, time, false)
    return position
  }
  expect(catAt(0)).toBeNull()
  expect(catAt(19)).toBeLessThan(catAt(24))
  expect(catAt(24)).toBe(catAt(39))
  expect(catAt(48)).toBeLessThan(catAt(24))
  expect(catAt(51)).toBeNull()
})

test('room window keeps seasonal ground under the tree and open water to the right', async ({ page }) => {
  await page.route(station, route => route.abort())
  await page.emulateMedia({ colorScheme: 'light' })
  for (const month of ['03', '06', '09', '12']) {
    const date = new Date('2026-' + month + '-10T12:00Z')
    await page.clock.setFixedTime(date)
    await page.goto('/pics')
    for (const night of [false, true]) {
      if (night) await page.locator('#theme-toggle').click()
      const palette = meadowColors(seasonAt(date), night).split(' ')
      const pane = page.locator(night ? '#room-window + .night-layer' : '#room-window')
      await expect.poll(() => pane.evaluate((canvas, colors) => {
        const pen = canvas.getContext('2d')
        function ground(x, y) {
          const pixels = pen.getImageData(x, y, 20, 10).data
          let count = 0
          for (let i = 0; i < pixels.length; i += 4) {
            const rgb = (pixels[i] << 16) + (pixels[i + 1] << 8) + pixels[i + 2]
            if (colors.includes(rgb.toString(16).padStart(6, '0'))) count++
          }
          return count
        }
        return ground(55, 103) > 180 && ground(215, 103) < 10 && ground(180, 145) > 180
      }, palette)).toBe(true)
    }
    await page.locator('#theme-toggle').click()
  }
})

test('seasonal artwork loads in both themes and falls back to the original in autumn', async ({ page }) => {
  await page.route(station, route => route.abort())
  const frames = new Set()
  for (const month of ['03', '06', '09', '12']) {
    await page.clock.setFixedTime(new Date('2026-' + month + '-10T12:00Z'))
    await page.goto('/pics')
    if (month === '09') {
      await expect(page.locator('.season-day, .season-night')).toHaveCount(0)
      continue
    }
    for (const theme of ['day','night']) {
      if (theme === 'night') await page.locator('#theme-toggle').click()
      const layer = page.locator('.season-' + theme)
      await expect(layer).toBeVisible()
      frames.add(await layer.evaluate(el => el.toDataURL()))
    }
    await page.locator('#theme-toggle').click()
  }
  expect(frames.size).toBe(6)
})

test('Atlanta observations update without motion, with a fallback for stale and offline readings', async ({ page }) => {
  let now = new Date('2026-07-20T15:00Z')
  await page.clock.install({ time: now })
  let report
  await page.route(station, route => report ? route.fulfill({ json: { properties: report } }) : route.abort())
  const landscape = page.locator('.panorama')
  for (const [description, type] of [
    ['Mostly Cloudy', 'clouds'], ['Light Rain', 'rain'], ['Thunderstorm', 'storm'], ['Snow', 'snow']
  ]) {
    report = { timestamp: now.toISOString(), textDescription: description }
    if (type === 'clouds') await page.goto('/pics')
    else await page.clock.fastForward(15 * 60 * 1000 + 100)
    await expect(landscape).toHaveAttribute('data-weather', type)
    now = new Date(now.getTime() + 15 * 60 * 1000)
  }
  report = null
  await page.clock.fastForward(3 * 60 * 60 * 1000)
  await expect(landscape).toHaveAttribute('data-weather', 'clear')
  await expect(page.locator('.student')).not.toHaveAttribute('data-resting')
})

test('after a minute of inactivity the student stretches, sleeps and wakes on input', async ({ page }) => {
  await page.route(station, route => route.abort())
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.clock.install({ time: new Date('2026-04-10T14:00:00Z') })
  await page.goto('/#intro')
  const student = page.locator('.student')
  const pose = () => student.locator('canvas').evaluate(el => el.toDataURL())
  const working = await pose()
  await page.clock.fastForward(61000)
  await expect(student).toHaveAttribute('data-resting', '')
  const stretching = await pose()
  await page.clock.fastForward(3000)
  expect(new Set([working, stretching, await pose()]).size).toBe(3)
  await page.keyboard.press('Shift')
  await expect(student).not.toHaveAttribute('data-resting')
  await expect.poll(pose).toBe(working)
})

test('the seasonal theme wipe reaches the sky before its reflection', async ({ page }) => {
  await page.route(station, route => route.abort())
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await page.clock.install({ time: new Date('2026-04-10T14:00:00Z') })
  await page.goto('/#intro')
  await page.clock.pauseAt(new Date('2026-04-10T14:00:10Z'))
  await page.locator('#theme-toggle').dispatchEvent('click')
  await page.clock.runFor(410)
  const result = await page.evaluate(() => {
    function pixel(layer, y) {
      return document.querySelector(layer).getContext('2d').getImageData(396, y, 1, 1).data.join()
    }
    return {
      sky: pixel('.sky-wipe', 28) === pixel('.season-night', 28),
      lake: pixel('.sky-wipe', 75) === pixel('.season-day', 75)
    }
  })
  expect(result).toEqual({ sky: true, lake: true })
  await page.clock.runFor(600)
  await expect(page.locator('.sky-wipe')).toHaveCount(0)
  await expect(page.locator('.season-night')).toBeVisible()
})

test('the S coin cycles from the Atlanta season and resets on reload', async ({ page }) => {
  await page.route(station, route => route.abort())
  await page.clock.setFixedTime(new Date('2026-03-01T04:59Z'))
  await page.goto('/#intro')
  const coin = page.locator('.coin-btn')
  const panorama = page.locator('.panorama')
  await expect(panorama).toHaveAttribute('data-season', 'winter')
  for (const season of ['spring', 'summer', 'fall', 'winter', 'spring']) {
    await expect(coin).toHaveAccessibleName(new RegExp('Switch to ' + season))
    await coin.press('Enter')
    await expect(panorama).toHaveAttribute('data-season', season)
    await expect(page.locator('.season-day')).toHaveCount(season === 'fall' ? 0 : 1)
    await expect(page.locator('.sky-wipe')).toHaveCount(0)
  }
  await page.locator('nav a[href="/pics"]').click()
  await expect(panorama).toHaveAttribute('data-season', 'spring')
  await page.reload()
  await expect(panorama).toHaveAttribute('data-season', 'winter')
})

test('rapid season changes reuse the pixel wipe in dark mode', async ({ page }) => {
  await page.route(station, route => route.abort())
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' })
  await page.clock.setFixedTime(new Date('2026-07-01T15:00Z'))
  await page.goto('/#intro')
  const coin = page.locator('.coin-btn')
  await coin.click()
  await expect(page.locator('.sky-wipe')).toBeVisible()
  await coin.click()
  await expect(page.locator('.panorama')).toHaveAttribute('data-season', 'winter')
  await expect(page.locator('.sky-wipe')).toHaveCount(0)
  await expect(page.locator('.season-night')).toBeVisible()
})
