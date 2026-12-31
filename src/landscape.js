import { windowView } from './room.js'
import { initSeasons, leafColors } from './seasons.js'
import { watchWeather } from './weather.js'
import { atmosphere } from './atmosphere.js'
import { visitor } from './visitor.js'
import { found, initGuide, interactions } from './discoveries.js'
import { drawStudent, settleScene, wave } from './student.js'

// Draw only the moving pixels. Coordinates match the PNGs, including on phones.
const canvas = document.querySelector('#weather')
const ctx = canvas.getContext('2d')
const student = document.querySelector('.student')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const { sin, cos, PI } = Math
// Half-pixel movement keeps small sprites legible on high-density displays.
const scale = window.devicePixelRatio >= 1.5 ? 2 : 1
canvas.width *= scale
canvas.height *= scale
ctx.scale(scale, scale)

function dot(x, y, color, w = 1, h = 1) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x * scale) / scale, Math.round(y * scale) / scale, w, h)
}

function birds(t) {
  // A few seconds apart, with different flapping and gliding rhythms.
  const pass = (t + 4) % 49
  if (pass > 22) return
  for (let i = 0; i < 4; i++) {
    const x = 333 + 10 * pass - i * 8
    const y = 11 + [3, 1, 6, 8][i] + sin(t * .77 + i) * 1.4 + (pass - 4) * .54
    const ink = '#3a3441'
    const wing = [-1, -1, -1, -1, 0, 1, 0, -1][Math.floor(5 * t + i * 2.3) % 8]
    dot(x, y, ink, 2)
    dot(x - 1, y + wing, ink)
    dot(x + 2, y + wing, ink)
    if (i === 1 || i === 2) {
      dot(x - 2, y + (wing * 2 || -1), ink)
      dot(x + 3, y + (wing * 2 || -1), ink)
    }
  }
}

function ripples(t, night) {
  for (let i = 0; i < 23; i++) {
    const wave = sin(t * (1.4 + (i % 3) * .14) + i * 2.4)
    if (wave < .56) continue
    const y = 69 + (i * 11) % 19
    const x = 396 + sin(i * 17) * (y - 59) * (i % 5 ? .8 : 4) + cos(t + i)
    dot(x, y, night ? '#ffebbf' : '#fff9db', Math.ceil((wave - .55) * 9))
  }
}

function leaves(t, night) {
  const season = panorama.dataset.season
  const palette = leafColors(season, night)
  const perches = [[279, 42], [167, 48], [304, 35], [197, 43], [240, 22], [323, 42]]
  for (const [i, [x, y]] of perches.entries()) {
    const age = ((t + 2 + i * 5.4) % 32.4) / 7.7
    if (age > 1 || (season === 'summer' && i % 3) || (season === 'winter' && i % 2)) continue
    const a = age * PI * 4
    const left = x + age * 12 + 4 * sin(a)
    const top = y + (76 - y) * age + 1.5 * cos(a * 2)
    if (!eggs.drop(i, left, top, palette[i % 3])) continue
    if (season !== 'winter' && Math.abs(sin(a)) > .34) dot(left + sin(a), top - 1, palette[(i + 1) % 3])
  }
  for (const [x, y] of [[321,36], [151,43], [273,35], [339,21], [304,17], [199,28]]) {
    const breeze = sin(t * 1.8 + x) * cos(.51 * t)
    if (breeze > .6) {
      dot(x, y, palette[2], 2)
      dot(x + 2, y + 1, palette[1])
    }
  }
}

function stars(t) {
  for (let i = 0; i < 56; i++) {
    const x = (i * 237 + 28) % 640
    const y = 1 + (i * 19) % 44
    if ((x > 114 && x < 337) || (x < 100 && y > 15) ||
        (x > 419 && y > 19) || (x > 377 && x < 415 && y > 14)) continue
    const brightness = cos(t * .93 + i * i)
    dot(x, y, brightness > .65 ? '#ffe9be' : '#b5cae595')
    if (brightness > .975 && i % 5 === 0) {
      dot(x - 1, y, '#ffedc899', 3)
      dot(x, y - 1, '#ffedc899', 1, 3)
    }
  }
  const streak = (t + 40) % 61
  if (streak < 1.4) {
    for (let i = 0; i < 8; i++) {
      dot(446 - streak * 21 + i, 7 + streak * 14 - i / 3, i < 2 ? '#fff6d9' : '#cfdaff60')
    }
  }
}

function fireflies(t) {
  for (let i = 0; i < 10; i++) {
    const pulse = sin(t + i * 1.8)
    if (pulse < .28) continue
    const x = 171 + i * 15 + 5 * sin(t * .54 + i)
    const y = 61 + 8 * cos(t * .41 + i * 2)
    dot(x - 1, y - 1, '#ffcf4d30', 3, 3)
    dot(x, y, pulse > .7 ? '#ffe57b' : '#d5a04c')
  }
}

let weather = { type: 'clear' }
let lastActivity = performance.now()
let reflectedNight, eggs, midnight

function draw(t, visitTime = t) {
  const night = document.documentElement.dataset.theme === 'dark'
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const cloud = night ? '#c5c6e453' : '#fff9dfde'
  dot(379 + 10 * sin(t * .056), 30, cloud, 14)
  dot(401 + 8 * sin(t * .075), 41, cloud, 19)
  dot(426 + 8 * sin(t * .075), 41, cloud, 5)
  if (weather.type === 'clear' || weather.type === 'clouds') {
    if (night) stars(t)
    else birds(t)
  }
  if (night && weather.type !== 'storm') fireflies(t)
  ripples(t, reflectedNight ?? night)
  eggs.beginFrame()
  leaves(t, night)
  const glance = (t + 6) % 23
  const page = student.dataset.page
  const asleep = midnight && page === 'intro'
  const idle = asleep ? 65 : reduced.matches ? 0 : (performance.now() - lastActivity) / 1000
  drawStudent(glance < 1.7 || (glance > 2.1 && glance < 2.7), idle)
  if (visitor(ctx, visitTime, night, page !== 'pics' && page !== 'missing')) found('cat')
  eggs.paint(leafColors(panorama.dataset.season, night))
  atmosphere(dot, t, night, weather)
  if (page === 'pics') windowView(canvas)
}

export function initLandscape() {
  initSeasons(panorama, refresh => changeSky(document.documentElement.dataset.theme, refresh))
  initGuide()
  const hour = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', hourCycle: 'h23', hour: 'numeric'
  })
  midnight = student.dataset.page === 'intro' && Number(hour.format(new Date())) < 5
  if (midnight) found('midnight')
  if (student.dataset.page === 'missing') found('map')
  const active = event => {
    lastActivity = performance.now()
    if (midnight && ['pointerdown', 'keydown', 'popstate'].includes(event?.type)) {
      midnight = false
      sync()
    }
  }
  for (const event of ['pointermove', 'pointerdown', 'keydown', 'scroll', 'popstate', 'pageshow']) {
    window.addEventListener(event, active, { passive: true })
  }
  let visible = true
  let frame, visitTimer, visibleSince
  let elapsed = 0
  let previous, lastPaint
  const interval = 1000 / 24
  function tick(now) {
    elapsed += Math.max(0, now - previous) / 1000
    previous = now
    // Keep the enlarged weather canvas static during the mobile camera move.
    if (now - lastPaint >= interval && !panorama.classList.contains('panning')) {
      draw(elapsed)
      lastPaint = now - (now - lastPaint) % interval
    }
    frame = requestAnimationFrame(tick)
  }
  function sync() {
    cancelAnimationFrame(frame)
    clearTimeout(visitTimer)
    if (visibleSince != null) {
      elapsed += (performance.now() - visibleSince) / 1000
      visibleSince = null
    }
    // The journal keeps the room and its window in view around the pages.
    if (!visible || document.hidden || document.querySelector('dialog[open]:not(#reading)')) return settleScene()
    if (reduced.matches) {
      // Show the two resting poses without animating the walk or jump.
      visibleSince = performance.now()
      const cycle = Math.floor(elapsed / 106)
      const start = cycle * 106 + (cycle ? 26 : 22)
      const end = cycle * 106 + (cycle ? 40 : 43)
      const seated = elapsed >= start && elapsed < end
      draw(0, seated ? start : 0)
      const next = elapsed < start ? start : seated ? end : (cycle + 1) * 106 + 26
      visitTimer = setTimeout(sync, (next - elapsed) * 1000 + 1)
    } else if (document.documentElement.classList.contains('opening')) draw(0)
    else {
      previous = lastPaint = performance.now()
      draw(elapsed)
      frame = requestAnimationFrame(tick)
    }
  }
  eggs = interactions(canvas, dot, sync, wave)
  // A visit behind a modal shouldn't unlock a discovery the visitor can't see.
  const dialogs = new MutationObserver(sync)
  for (const dialog of document.querySelectorAll('dialog')) {
    dialogs.observe(dialog, { attributeFilter: ['open'] })
  }
  new MutationObserver(() => {
    if (student.dataset.page === 'missing') found('map')
    eggs.reset()
    sync()
  }).observe(student, { attributeFilter: ['data-page'] })
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe(canvas)
  new MutationObserver(sync).observe(panorama, { attributeFilter: ['data-season'] })
  new MutationObserver(sync).observe(document.documentElement, {
    attributeFilter: ['data-theme', 'class']
  })
  reduced.addEventListener('change', sync)
  document.addEventListener('visibilitychange', () => {
    active()
    sync()
  })
  watchWeather(report => {
    weather = report
    panorama.dataset.weather = weather.type
    if (reduced.matches) sync()
  })
  sync()
}

// Keep the current composite on a second canvas so a quick reversal starts
// from the pixels already on screen. Weather and the student stay above it.
const panorama = canvas.parentElement
const sky = document.createElement('canvas')
sky.className = 'sky-wipe'
sky.width = 640
sky.height = 122
const paint = sky.getContext('2d')
let wipeFrame

function artwork(theme) {
  const name = theme === 'dark' ? 'night' : 'day'
  return panorama.querySelector('.season-' + name) || panorama.querySelector('.' + name)
}

export function changeSky(theme, refreshSeason) {
  cancelAnimationFrame(wipeFrame)
  const previous = document.documentElement.dataset.theme
  const source = artwork(previous)
  if (reduced.matches || source.naturalWidth === 0 || artwork(theme).naturalWidth === 0 ||
      panorama.getBoundingClientRect().bottom <= 0) {
    reflectedNight = undefined
    sky.remove()
    refreshSeason?.()
    return
  }
  if (previous !== theme) reflectedNight ??= previous === 'dark'
  if (!sky.isConnected) {
    paint.clearRect(0, 0, sky.width, sky.height)
    paint.drawImage(source, 0, 0)
    panorama.insertBefore(sky, student)
  }
  // Seasonal recoloring reuses the same canvases, so capture the old scene first.
  refreshSeason?.()
  const target = artwork(theme)

  // Switch one artwork pixel at a time, with a single canvas write per frame.
  const current = paint.getImageData(0, 0, sky.width, sky.height)
  const pixels = new Uint32Array(current.data.buffer)
  paint.clearRect(0, 0, sky.width, sky.height)
  paint.drawImage(target, 0, 0)
  const next = new Uint32Array(paint.getImageData(0, 0, sky.width, sky.height).data.buffer)
  paint.putImageData(current, 0, 0)

  const band = 60
  const lag = 34
  const thresholds = new Uint8Array(pixels.length)
  for (let i = 0; i < pixels.length; i++) {
    const x = i % sky.width, y = Math.floor(i / sky.width)
    // Let the sky change first, then carry the new light across the lake.
    const water = y < 68 ? 0 : Math.min(1, Math.max(0, (x - 300) / 40))
    thresholds[i] = y + Math.random() * band + water * (lag + 4 * sin(y * 2))
  }
  const start = performance.now()
  function reveal(now) {
    const edge = (now - start) / 800 * (sky.height + band)
    if (edge > 73 + band / 2 + lag) reflectedNight = undefined
    if (reduced.matches || edge >= sky.height + band + lag + 4) {
      reflectedNight = undefined
      sky.remove()
      return
    }
    for (let i = 0; i < pixels.length; i++) {
      if (thresholds[i] < edge) pixels[i] = next[i]
    }
    paint.putImageData(current, 0, 0)
    wipeFrame = requestAnimationFrame(reveal)
  }
  wipeFrame = requestAnimationFrame(reveal)
}
