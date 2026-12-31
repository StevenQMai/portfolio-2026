import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('https://api.weather.gov/**', route => route.abort())
})

test('external links use original profiles', async ({page,context}) => {
  // The test checks the destination of each navigation without contacting a third party.
  await context.route(/^https:\/\//, route => route.fulfill({status:200,body:'Destination intercepted'}))
  const destinations = {
    github: 'https://github.com/StevenQMai', instagram: 'https://www.instagram.com/realstvn/',
    linkedin: 'https://www.linkedin.com/in/steven-mai7/'
  }
  await page.goto('/')
  for (const cmd of ['github','linkedin']) {
    const popup = page.waitForEvent('popup')
    await page.locator('.socials a[href="' + destinations[cmd] + '"]').click()
    const tab = await popup
    await expect(tab).toHaveURL(destinations[cmd])
    await tab.close()
  }
})

test('viewfinder, original files, keyboard movement and clear', async ({page}) => {
  await page.goto('/pics')
  await page.locator('.framed').click()
  const shutter = page.locator('#shutter')
  await expect(page.locator('.exposure canvas[role="img"]')).toBeVisible()
  for (const [i,file] of ['beanie.jpg','childhood.jpg','recording_booth.jpg'].entries()) {
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('#frame-number')).toHaveText('0' + (i + 2))
    await shutter.click()
    const pic = page.locator('#photos img').first()
    await expect(pic).toHaveAttribute('src', '/assets/pics/' + file)
    const pos = await pic.boundingBox()
    await pic.press('ArrowUp')
    await expect.poll(async () => (await pic.boundingBox()).y).toBeLessThan(pos.y)
    await page.locator('#clear-pics').click()
    await expect(page.locator('#photos img')).toHaveCount(0)
  }
  await page.mouse.move(500, 300)
  await page.mouse.wheel(0, 100)
  await expect(page.locator('#frame-number')).toHaveText('01')
  for (let i = 0; i < 3; i++) await shutter.press('Enter')
  await expect(page.locator('#photos img')).toHaveCount(3)
  await page.keyboard.press('Escape')
  await expect(page.locator('#photos img')).toHaveCount(0)

})

test('physics runs on demand, dropped photo can be dragged, cleared and resized', async ({page}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/pics')
  await page.locator('.framed').click()
  expect(await page.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.includes('matter-')))).toBeFalsy()
  await page.locator('#shutter').click()
  const pic = page.locator('#photos img')
  await expect(pic).toBeVisible()
  await expect.poll(async () => (await pic.boundingBox()).y).toBeGreaterThan(330)
  await page.waitForTimeout(1000)
  const rect = await pic.boundingBox()
  await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2)
  await page.mouse.down()
  await page.mouse.move(615,240,{steps:10})
  await expect.poll(async () => (await pic.boundingBox()).y).toBeLessThan(200)
  await page.mouse.up()
  await page.setViewportSize({width:375,height:667})
  await expect.poll(async () => (await pic.boundingBox()).x).toBeLessThan(260)
  await page.locator('#clear-pics').click()
  await expect(pic).toHaveCount(0)
})

test('project links point to their GitHub repositories', async ({ page, context }) => {
  await context.route('https://github.com/**', route => route.fulfill({ status: 200, body: 'Intercepted' }))
  await page.goto('/projects')
  const repos = [
    'Powering-the-Peach-State', 'network_monitor', 'BuzzBoard', 'Noted',
    'Buzz-Blitz', 'SCOMP-Frequency-Measurement-Peripheral', 'SpendWise'
  ]
  await expect(page.locator('#projects article a')).toHaveCount(repos.length)
  for (const [i, repo] of repos.entries()) {
    const popup = page.waitForEvent('popup')
    await page.locator('#projects article a').nth(i).click()
    const tab = await popup
    await expect(tab).toHaveURL('https://github.com/StevenQMai/' + repo)
    await tab.close()
  }
})

test('failed image loads are announced and a pending photo does not return after clear', async ({ page }) => {
  await page.route('**/assets/pics/beanie.jpg', route => route.abort())
  await page.goto('/pics')
  await page.locator('.framed').click()
  await page.locator('#next-photo').click()
  await page.locator('#shutter').click()
  await expect(page.locator('#notice')).toContainText('Couldn’t load')
  let release
  const hold = new Promise(resolve => { release = resolve })
  await page.route('**/assets/pics/childhood.jpg', async route => {
    await hold
    await route.continue()
  })
  await page.locator('#prev-photo').click()
  await page.locator('#shutter').click()
  await expect(page.locator('#photos img')).toHaveCount(1)
  const pending = page.waitForRequest('**/assets/pics/childhood.jpg')
  await page.locator('#next-photo').click()
  await page.locator('#next-photo').click()
  await page.locator('#shutter').press('Enter')
  await pending
  await page.locator('#clear-pics').click()
  release()
  await expect(page.locator('[aria-busy]')).toHaveCount(0)
  await expect(page.locator('#photos img')).toHaveCount(0)
})

test('room art survives failed image requests across layouts and themes', async ({ page }) => {
  await page.route('**/room-*.webp*', route => route.abort())
  await page.goto('/pics')
  const scene = page.locator('.room-scene')
  for (const [width, expected] of [[800, 920], [520, 512], [300, 392]]) {
    await scene.evaluate((el, w) => {
      el.style.flex = 'none'
      el.style.width = w + 'px'
      el.style.height = '400px'
    }, width)
    const sources = new Set()
    for (const theme of ['light', 'dark']) {
      const art = await scene.evaluate(async (el, mode) => {
        document.documentElement.dataset.theme = mode
        const layer = mode === 'dark' ? '::after' : '::before'
        const background = getComputedStyle(el.querySelector('.bedroom'), layer).backgroundImage
        const image = new Image()
        image.src = background.slice(5, -2)
        await image.decode()
        return { width: image.naturalWidth, src: image.src }
      }, theme)
      expect(art.width).toBe(expected)
      sources.add(art.src)
    }
    expect(sources.size).toBe(2)
  }
})

test('room art, window and lake print fade together and reverse without flashing', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await page.goto('/pics')
  const bedroom = page.locator('.bedroom')
  const toggle = page.locator('#theme-toggle')
  const opacity = () => bedroom.evaluate(el => [
    getComputedStyle(el, '::after').opacity,
    ...Array.from(el.querySelectorAll('.night-layer'), layer => getComputedStyle(layer).opacity)
  ].map(Number))
  // The room pseudo-layer plus day/night copies of the blind, curtains and
  // three bed layers, CRT and PS5 all cross-fade as one.
  const day = Array(10).fill(0)
  expect(await opacity()).toEqual(day)
  await toggle.click()
  // Seek the actual CSS transitions to the midpoint rather than sleeping.
  await bedroom.evaluate(el => {
    for (const animation of el.getAnimations({ subtree: true })) {
      if (animation.transitionProperty !== 'opacity') continue
      animation.pause()
      animation.currentTime = 350
    }
  })
  for (const value of await opacity()) expect(value).toBeCloseTo(.5, 2)
  await toggle.click()
  await expect.poll(opacity).toEqual(day)
  await toggle.click()
  await expect.poll(opacity).toEqual(Array(10).fill(1))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await toggle.click()
  expect(await opacity()).toEqual(day)
})

test('the desk photo clears the speakers and both sit on the desktop', async ({ page }) => {
  await page.goto('/pics')
  for (const width of [1280, 900, 390]) {
    await page.setViewportSize({ width, height: 800 })
    const desk = await page.locator('.desk-top').boundingBox()
    const photo = await page.locator('.print.desk').boundingBox()
    const speakers = await page.locator('#listen').boundingBox()
    expect(photo.x + photo.width).toBeLessThan(speakers.x)
    expect(speakers.x + speakers.width).toBeLessThan(desk.x + desk.width)
    const leftGap = speakers.x - photo.x - photo.width
    const rightGap = desk.x + desk.width - speakers.x - speakers.width
    expect(Math.abs(leftGap - rightGap)).toBeLessThan(.15)
    expect(speakers.width % 2).toBe(0)
    expect(Math.abs(speakers.y + speakers.height - desk.y)).toBeLessThan(1)
  }
})

test('speaker hover previews, click pins and leaving Pics pauses Spotify', async ({ page }) => {
  await page.route('https://open.spotify.com/embed/iframe-api/v1', route => route.fulfill({
    contentType: 'text/javascript',
    body: `window.onSpotifyIframeApiReady({
      createController(target, options, callback) {
        const events = {}
        target.textContent = options.uri
        callback({
          destroy() { target.remove() },
          addListener(name, handler) { events[name] = handler },
          play() {
            events.playback_update({data: {isPaused: false, playingURI: 'spotify:track:' + '1'.repeat(22)}})
            target.dataset.state = 'playing'
          },
          pause() { events.playback_update({data: {isPaused: true}}); target.dataset.state = 'paused' }
        })
        target.onclick = () => events.playback_update({data: {isPaused:false, position:30000, duration:30000}})
        setTimeout(events.ready, 250)
      }
    })`
  }))
  await page.goto('/pics')
  const speakers = page.locator('#listen')
  const embed = page.locator('.spotify-slot > div:not([inert]) > div')
  await speakers.hover()
  await expect(embed).toHaveAttribute('data-state', 'playing')
  await page.mouse.move(1, 1)
  await expect(embed).toHaveAttribute('data-state', 'paused')
  await speakers.hover()
  await expect(embed).toHaveAttribute('data-state', 'playing')
  await speakers.click()
  await page.mouse.move(1, 1)
  await expect(embed).toHaveAttribute('data-state', 'playing')
  await expect(embed).toHaveText('spotify:track:5kPCZ0PtjOcvDxUSa5kPiu')
  await page.locator('.prev-track').click()
  await expect(page.locator('.spotify-slot > div')).toHaveCount(2)
  await expect(embed).toHaveText('spotify:track:5kPCZ0PtjOcvDxUSa5kPiu')
  await expect(embed).toHaveText('spotify:track:5JyJsAZyLTD7W5oWLeB0JK')
  await embed.click()
  await expect(embed).toHaveText('spotify:track:5kPCZ0PtjOcvDxUSa5kPiu')
  await page.locator('.next-track').click()
  await expect(embed).toHaveText('spotify:track:2NfxtzCIrpCmJX5Z2KMdD5')
  await page.keyboard.press('Escape')
  await expect(embed).toHaveAttribute('data-state', 'paused')
  await speakers.press('Enter')
  await expect(embed).toHaveAttribute('data-state', 'playing')
  await page.locator('nav a[href="/projects"]').click()
  await expect(embed).toHaveAttribute('data-state', 'paused')
})

test('room previews load and each photo returns to its own position', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/pics')
  await expect(page.locator('#room')).toBeVisible()
  await expect(page.locator('#viewer')).toBeHidden()
  await expect(page.locator('#room-clock')).toHaveAttribute('aria-label', /in Atlanta/)
  for (const print of await page.locator('.print').all()) {
    const index = Number(await print.getAttribute('data-frame'))
    await expect.poll(() => print.locator('canvas:not(.night-layer)').evaluate(el =>
      el.getContext('2d').getImageData(0, 0, el.width, el.height).data.some(Boolean)
    )).toBe(true)
    await print.click()
    await expect(page.locator('#frame-number')).toHaveText('0' + (index + 1))
    await page.keyboard.press('Escape')
    await expect(print).toBeFocused()
  }
  await page.locator('.board').click()
  await page.keyboard.press('ArrowRight')
  await page.locator('#back-room').click()
  await expect(page.locator('.desk')).toBeFocused()
  const before = await page.locator('.framed canvas:not(.night-layer)').evaluate(canvas => canvas.toDataURL())
  await page.locator('#theme-toggle').click()
  const night = page.locator('.framed .night-layer')
  await expect(night).toHaveCSS('opacity', '1')
  expect(await night.evaluate(canvas => canvas.toDataURL())).not.toBe(before)
})

test('the house pan, photo pickup and return settle without leaving overlays', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/#intro')
  await page.locator('nav a[href="/pics"]').click()
  await expect(page.locator('.house-light')).toBeAttached()
  await expect(page.locator('#pics')).toHaveCSS('opacity', '1')
  await page.locator('.mirror').click()
  await expect(page.locator('.exposure img')).toHaveAttribute('alt', /yellow foam finger/)
  await page.locator('#back-room').click()
  await expect(page.locator('.mirror')).toBeFocused()
  await expect(page.locator('body > canvas')).toHaveCount(0)
  await page.locator('nav a[href="/"]').click()
  await expect(page.locator('.landscape')).toHaveCSS('opacity', '1')
})

for (const [width, height] of [[320, 568], [390, 844], [430, 932]]) {
  test(`mobile pans before zooming in both directions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/experience')
    const panorama = page.locator('.panorama')
    const original = await panorama.boundingBox()
    expect(original.x + original.width * 99 / 640).toBeLessThan(0)
    await page.locator('#more').click()
    await page.locator('nav a[href="/pics"]').click()
    for (const entering of [true, false]) {
      if (!entering) await page.locator('nav a[href="/projects"]').click()
      const samples = await panorama.evaluate(el => {
        const zoom = el.getAnimations().find(a => a.effect.getKeyframes()[0].transform)
        zoom.pause()
        return Array.from({ length: 101 }, (_, i) => {
          zoom.currentTime = zoom.effect.getTiming().duration * Math.min(i / 100, .99999)
          const rect = el.getBoundingClientRect()
          return { x: rect.left + rect.width * 99 / 640, width: rect.width, left: rect.left, top: rect.top }
        })
      })
      if (!entering) samples.reverse()
      expect(samples[36].x).toBeGreaterThan(width * .24)
      expect(samples[100].x).toBeCloseTo(width / 2, 1)
      for (const [i, frame] of samples.entries()) {
        expect(frame.left).toBeLessThanOrEqual(0)
        expect(frame.top).toBeLessThanOrEqual(original.y + .1)
        if (i <= 36) expect(frame.width).toBeCloseTo(original.width, 1)
        if (!i) continue
        const prev = samples[i - 1]
        expect(frame.x - prev.x).toBeGreaterThanOrEqual(-.01)
        expect(frame.x - prev.x).toBeLessThan(width * .035)
        expect(frame.width / prev.width).toBeLessThan(1.065)
      }
      await panorama.evaluate(el => el.getAnimations().forEach(a => a.finish()))
      await expect(page.locator('.travelling')).toHaveCount(0)
    }
  })
}
test('the house zoom extends beyond the banner and cleans up after a reversal', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/experience')
  const banner = page.locator('.landscape')
  const originalHeight = await banner.evaluate(el => el.offsetHeight)
  await page.locator('nav a[href="/pics"]').click()
  const midway = await banner.evaluate(el => {
    for (const animation of el.getAnimations({ subtree: true })) {
      if (animation.effect.getTiming().iterations !== 1) continue
      animation.pause()
      animation.currentTime = animation.effect.getTiming().duration / 2
    }
    return { height: el.offsetHeight, mask: getComputedStyle(el).maskImage }
  })
  expect(midway.height).toBeGreaterThan(originalHeight * 2)
  expect(midway.mask).toContain('linear-gradient')
  await page.locator('nav a[href="/projects"]').click()
  await expect(page.locator('.travelling, .departing')).toHaveCount(0)
  expect(await banner.evaluate(el => el.offsetHeight)).toBe(originalHeight)
  await expect(page.locator('#projects')).toHaveCSS('opacity', '1')
  await expect(page.locator('#pics')).toBeHidden()
  await expect(page.locator('main [inert]')).toHaveCount(0)
})
