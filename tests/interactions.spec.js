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

test('gallery thumbnails, original files, keyboard movement and clear', async ({page}) => {
  await page.goto('/pics')
  for (const [i,file] of ['beanie.jpg','childhood.jpg','recording_booth.jpg'].entries()) {
    const thumbnail = page.locator('.gallery button').nth(i)
    await thumbnail.click()
    const pic = page.locator('#photos img').first()
    await expect(pic).toHaveAttribute('src', '/assets/pics/' + file)
    const pos = await pic.boundingBox()
    await pic.press('ArrowUp')
    await expect.poll(async () => (await pic.boundingBox()).y).toBeLessThan(pos.y)
    await page.locator('#clear-pics').click()
    await expect(page.locator('#photos img')).toHaveCount(0)
  }
  for (const button of await page.locator('.gallery button').all()) await button.press('Enter')
  await expect(page.locator('#photos img')).toHaveCount(3)
  await page.keyboard.press('Escape')
  await expect(page.locator('#photos img')).toHaveCount(0)

})

test('physics runs on demand, dropped photo can be dragged, cleared and resized', async ({page}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/pics')
  expect(await page.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.includes('matter-')))).toBeFalsy()
  await page.locator('.gallery button').first().click()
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
  await page.locator('.gallery button').first().click()
  await expect(page.locator('#notice')).toContainText('Couldn’t load')
  let release
  const hold = new Promise(resolve => { release = resolve })
  await page.route('**/assets/pics/childhood.jpg', async route => {
    await hold
    await route.continue()
  })
  await page.locator('.gallery button').last().click()
  await expect(page.locator('#photos img')).toHaveCount(1)
  const pending = page.waitForRequest('**/assets/pics/childhood.jpg')
  await page.locator('[data-file="childhood.jpg"]').press('Enter')
  await pending
  await page.locator('#clear-pics').click()
  release()
  await expect(page.locator('[aria-busy]')).toHaveCount(0)
  await expect(page.locator('#photos img')).toHaveCount(0)
})
