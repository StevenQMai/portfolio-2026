import { test, expect } from '@playwright/test'

const titles = ['Steel Ball Run', 'Slam Dunk', 'Land of the Lustrous', 'REAL', 'Berserk']

test('the journal opens from each spine and returns focus to the selected book', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/pics')
  const books = page.getByRole('group', { name: 'Favorite manga' }).getByRole('button')
  const journal = page.getByRole('dialog', { name: 'Manga reading journal' })
  await expect(books).toHaveCount(5)
  for (const [i, title] of titles.entries()) {
    await expect(books.nth(i)).toHaveAccessibleName(title)
    await books.nth(i).press('Enter')
    await expect(journal.getByRole('heading')).toHaveText(title)
    await journal.getByRole('button', { name: 'Cover' }).click()
    await expect(journal.locator('.cover')).toBeVisible()
    await expect(journal.locator('.to-cover')).toBeHidden()
    await journal.getByLabel('Open book').click()
    await expect(journal.locator('.to-cover')).toBeVisible()
    await expect(journal.getByRole('heading')).toHaveText(title)
    await journal.locator('.diorama').click()
    if (await journal.locator('.manga-panel').count()) {
      const zoom = page.getByRole('dialog', { name: 'Enlarged manga page' })
      await expect(zoom.getByRole('img')).toHaveAccessibleName(i === 0 ? /Steel Ball Run Chapter 39 cover/ : /.+/)
      await page.keyboard.press('Escape')
      await expect(zoom).toBeHidden()
      await expect(journal).toBeVisible()
    }
    await page.keyboard.press('Escape')
    await expect(journal).toBeHidden()
    await expect(books.nth(i)).toBeFocused()
  }
  await books.first().click()
  await expect(journal.locator('.shelve')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(journal.getByRole('heading')).toHaveText('Berserk')
  await page.mouse.click(5, 5)
  await expect(journal).toBeHidden()
  await expect(books.last()).toBeFocused()
  expect(errors).toEqual([])
})

test('on a phone a swipe reveals the notes and the folded corner advances to the next book', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce', colorScheme: 'dark', baseURL: test.info().project.use.baseURL })
  await page.goto('/pics')
  await page.getByRole('button', { name: 'Steel Ball Run' }).tap()
  const journal = page.locator('#reading')
  const panel = journal.locator('.manga-panel')
  await expect(panel).toBeVisible()
  const box = await panel.boundingBox()
  const touch = await page.context().newCDPSession(page)
  for (const x of [.85, .65, .4, .15, 0]) {
    await touch.send('Input.dispatchTouchEvent', {
      type: x === .85 ? 'touchStart' : x ? 'touchMove' : 'touchEnd',
      touchPoints: x ? [{ x: box.x + box.width*x, y: box.y + box.height/2 }] : []
    })
  }
  await expect(journal.getByRole('heading')).toHaveText(titles[0])
  await journal.locator('.to-cover').tap()
  await journal.getByLabel('Open book').tap()
  await expect(journal.getByRole('heading')).toHaveText(titles[0])
  await journal.getByLabel('Next page').tap()
  await expect(journal.getByLabel('Slam Dunk — Enlarge manga page')).toBeVisible()
  await journal.getByLabel('Return book to shelf').tap()
  await expect(journal).toBeHidden()
  await expect(page.getByRole('button', { name: 'Slam Dunk' })).toBeFocused()
  await page.close()
})
