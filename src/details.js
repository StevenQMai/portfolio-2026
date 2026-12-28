const root = document.documentElement
const toggle = document.querySelector('#theme-toggle')
const preference = matchMedia('(prefers-color-scheme: dark)')
const note = document.querySelector('#notice')
let noticeTimer, changeTimer
let manual = false
try { manual = ['light', 'dark'].includes(localStorage.getItem('theme')) } catch { /* Session only */ }

export function notify(text) {
  clearTimeout(noticeTimer)
  note.textContent = text
  noticeTimer = setTimeout(() => { note.textContent = '' }, 2300)
}

export async function copy(text) {
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(text)
    else {
      const field = document.createElement('textarea')
      field.value = text
      field.style.position = 'fixed'
      field.style.opacity = 0
      const previous = document.activeElement
      document.body.append(field)
      field.select()
      try {
        if (!document.execCommand('copy')) throw new Error('Clipboard unavailable')
      } finally {
        field.remove()
        previous.focus()
      }
    }
    notify('Copied to clipboard')
  } catch {
    notify('Couldn’t copy. Select the text to copy it manually.')
  }
}

function labelTheme() {
  toggle.title = root.dataset.theme === 'light' ? 'Switch to night' : 'Switch to sunset'
  toggle.setAttribute('aria-label', toggle.title)
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--paper').trim()
}

export function setTheme(theme, persist = true) {
  const next = theme || (root.dataset.theme === 'light' ? 'dark' : 'light')
  clearTimeout(changeTimer)
  root.classList.add('changing-theme')
  root.dataset.theme = next
  changeTimer = setTimeout(() => root.classList.remove('changing-theme'), 600)
  if (persist) {
    manual = true
    try { localStorage.setItem('theme', next) } catch { /* Session only */ }
  }
  labelTheme()
  return next
}

const eastern = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'
})
let clockTimer
function updateClock() {
  clearTimeout(clockTimer)
  if (document.hidden) return
  const clock = document.querySelector('#clock')
  const now = new Date()
  clock.dateTime = now.toISOString()
  clock.textContent = eastern.format(now)
  clockTimer = setTimeout(updateClock, 60015 - now.getTime() % 60000)
}

export function initDetails() {
  labelTheme()
  toggle.addEventListener('click', () => setTheme())
  preference.addEventListener('change', () => {
    if (!manual) setTheme(preference.matches ? 'dark' : 'light', false)
  })
  updateClock()
  document.addEventListener('visibilitychange', updateClock)

  const button = document.querySelector('.coin-btn')
  let rotation = 0
  let flipTimer
  button.addEventListener('click', () => {
    const heads = Math.random() < .5
    rotation += (4 + Math.floor(Math.random() * 3)) * 360 + (heads ? 0 : 180) - rotation % 360
    button.querySelector('.coin').style.transform = 'rotateY(' + rotation + 'deg)'
    button.classList.add('flipping')
    button.setAttribute('aria-label', 'Flip coin, landed on ' + (heads ? 'S' : 'M'))
    clearTimeout(flipTimer)
    flipTimer = setTimeout(() => button.classList.remove('flipping'), 2350)
  })

  for (const copyButton of document.querySelectorAll('.copy-value')) {
    copyButton.addEventListener('click', () => copy(copyButton.previousElementSibling.textContent))
  }
}
