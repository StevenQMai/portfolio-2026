import { test, expect } from '@playwright/test'

const input = '#terminal-input'
const output = '#terminal-out'
async function command(page, value) {
  await page.locator(input).fill(value)
  await page.locator(input).press('Enter')
}

test('type anywhere, command errors, help, clipboard and clear', async ({page,context}) => {
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await page.goto('/')
  await page.keyboard.type('help')
  await page.keyboard.press('Enter')
  await expect(page.locator(output)).toContainText('resume —')
  await command(page,'nonesuch')
  await expect(page.locator('.error')).toHaveText('command not found: nonesuch')
  await page.locator('.error').click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('command not found: nonesuch')
  await command(page,'clear')
  await expect(page.locator(output)).toBeEmpty()
  await page.locator('#help-toggle').click()
  await expect(page.locator(output)).toContainText('shortcuts')
})

test('terminal contact aliases, arrow selection, click and cancel', async ({page}) => {
  await page.goto('/terminal')
  await page.locator('.commands [data-cmd="contact"]').click()
  await page.keyboard.press('ArrowUp')
  await expect(page.locator('.contact-menu .active')).toHaveText('phone')
  await page.keyboard.press('Enter')
  await expect(page.locator(output)).toContainText('470-357-8505')
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('.contact-menu .active')).toHaveText('linkedin')
  await page.locator('.contact-menu button').getByText('email').click()
  await expect(page.locator(output)).toContainText('stevenmai77777@gmail.com')
  await page.keyboard.press('Escape')
  await expect(page.locator(output)).toContainText('cancelled')
  for (const name of ['number','phone number','phone#','phone','4703578505','470-357-8505','email']) {
    await command(page,name)
    await expect(page.locator('.term-line').last()).toHaveText(name === 'email' ? 'stevenmai77777@gmail.com' : '470-357-8505')
  }
})

test('external handoffs from commands and links use original profiles', async ({page,context}) => {
  // The test checks the destination of each navigation without contacting a third party.
  await context.route(/^https:\/\//, route => route.fulfill({status:200,body:'Destination intercepted'}))
  await page.goto('/terminal')
  const destinations = {
    github: 'https://github.com/StevenQMai', instagram: 'https://www.instagram.com/realstvn/',
    linkedin: 'https://www.linkedin.com/in/steven-mai7/'
  }
  for (const [cmd,url] of Object.entries(destinations)) {
    const popup = page.waitForEvent('popup')
    await command(page,cmd)
    const tab = await popup
    await expect(tab).toHaveURL(url)
    await tab.close()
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

test('theme commands, opt-in trail, download y/n', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/terminal')
  for (const [name,theme] of [['dark','dark'],['toggle','light'],['theme','dark'],['light','light']]) {
    await command(page,name)
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme)
  }
  await command(page,'trail')
  await page.mouse.move(40,40)
  await expect(page.locator('.trail').first()).toBeAttached()
  await expect(page.locator('#name .word')).toHaveCount(2)
  await command(page,'trail')
  await expect(page.locator('.trail')).toHaveCount(0)
  await expect(page.locator('#name .word')).toHaveCount(0)
  for (const confirm of ['no','y']) {
    const popup = page.waitForEvent('popup')
    await page.locator('.commands [data-cmd="resume"]').click()
    await (await popup).close()
    await expect(page.locator(output)).toContainText('download resume? [y/n]')
    const download = confirm === 'y' ? page.waitForEvent('download') : null
    await command(page,confirm)
    if (download) expect((await download).suggestedFilename()).toBe('steven-mai-resume.pdf')
    else await expect(page.locator('.term-line').last()).toHaveText('cancelled')
  }
})

test('gallery thumbnails, original files, keyboard movement, terminal tree and clear', async ({page}) => {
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
  await page.goto('/terminal')
  await command(page,'pics')
  await expect(page.locator('.tree button')).toHaveCount(3)
  await page.locator('.tree button').last().click()
  await expect(page.locator('#photos img')).toHaveCount(1)
  await command(page,'clear')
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

test('project links point to the three public repositories', async ({ page, context }) => {
  await context.route('https://github.com/**', route => route.fulfill({ status: 200, body: 'Intercepted' }))
  await page.goto('/projects')
  for (const [i,repo] of ['BuzzBoard','Noted','Buzz-Blitz'].entries()) {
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
  await page.goto('/terminal')
  await command(page,'pics')
  const pending = page.waitForRequest('**/assets/pics/childhood.jpg')
  await page.getByText('childhood.jpg', { exact: true }).filter({visible:true}).click()
  await pending
  await command(page,'clear')
  release()
  await expect(page.locator('[aria-busy]')).toHaveCount(0)
  await expect(page.locator('#photos img')).toHaveCount(0)
  await expect(page.locator('#terminal-out')).toBeEmpty()
})
