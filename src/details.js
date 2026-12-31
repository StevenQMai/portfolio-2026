import { changeSky } from './landscape.js'
import { cue } from './sound.js'
import { spreadInk } from './theme-ink.js'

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

async function copy(text) {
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

function setTheme(theme, persist = true) {
  const next = theme || (root.dataset.theme === 'light' ? 'dark' : 'light')
  if (next === root.dataset.theme) return next
  changeSky(next)
  clearTimeout(changeTimer)
  root.classList.add('changing-theme')
  root.dataset.theme = next
  if (persist) cue(next === 'dark' ? 'night' : 'day')
  changeTimer = setTimeout(() => root.classList.remove('changing-theme'), 850)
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
  root.classList.toggle('is-hidden', document.hidden)
  if (document.hidden) return
  const clock = document.querySelector('#clock')
  const now = new Date()
  clock.dateTime = now.toISOString()
  clock.textContent = eastern.format(now)
  clockTimer = setTimeout(updateClock, 60015 - now.getTime() % 60000)
}

function downloadResume(resume) {
  const link = document.createElement('a')
  link.href = resume
  link.download = 'steven-mai-resume.pdf'
  document.body.append(link)
  link.click()
  link.remove()
  notify('Resume download started')
}

export function initDetails() {
  const dialog = document.querySelector("#download")
  let resume
  for (const link of document.querySelectorAll('a[data-resume]')) {
    link.addEventListener('click', () => {
      resume = link.href
      dialog.returnValue = ''
      dialog.showModal()
    })
  }
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'yes') downloadResume(resume)
  })
  dialog.addEventListener('keydown', event => {
    if (event.key === 'y' || event.key === 'n') dialog.close(event.key === 'y' ? 'yes' : 'no')
  })


  labelTheme()
  toggle.addEventListener('click', () => spreadInk(toggle, () => setTheme()))
  preference.addEventListener('change', () => {
    if (!manual) setTheme(preference.matches ? 'dark' : 'light', false)
  })
  updateClock()
  document.addEventListener('visibilitychange', updateClock)

  for (const copyButton of document.querySelectorAll('.copy-value')) {
    copyButton.addEventListener('click', () => copy(copyButton.previousElementSibling.textContent))
  }
}
