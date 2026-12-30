import snapshot from './activity.json'
import { streamPlaying } from './sound.js'
import { leafColors, meadowColors } from './seasons.js'
import { initRoomItems } from './roomItems.js'

const room = document.querySelector('#room')
const pics = document.querySelector('#pics')
const viewer = document.querySelector('#viewer')
const back = document.querySelector('#back-room')
const pane = themeCanvas(document.querySelector('#room-window'))
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const monitor = document.querySelector('#room-monitor')
const clock = document.querySelector('#room-clock')
const atlanta = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' })
let initialized = false
let activityRequested = false
let flight, lastMinute, lastPaint = -Infinity
const listen = document.querySelector('#listen')
const stream = import.meta.env.VITE_LISTEN_ALONG_URL
let audio

function initAudio() {
  if (!stream) return
  listen.hidden = false
  listen.onclick = async () => {
    if (!audio) {
      audio = new Audio(stream)
      audio.onplaying = () => streamPlaying(true)
      audio.onpause = audio.onended = audio.onerror = () => {
        streamPlaying(false)
        listen.setAttribute('aria-pressed', 'false')
      }
    }
    if (!audio.paused) return audio.pause()
    try {
      await audio.play()
      listen.setAttribute('aria-pressed', 'true')
    } catch {
      listen.title = 'Stream unavailable'
    }
  }
}

export function leaveRoom() {
  audio?.pause()
  flight?.cancel()
}

function time() {
  const now = atlanta.format(new Date())
  if (now === lastMinute) return
  lastMinute = now
  clock.setAttribute('aria-label', now + ' in Atlanta')
  const [h, m] = now.split(':').map(Number)
  const pen = clock.getContext('2d')
  pen.clearRect(0, 0, 25, 25)
  pen.fillStyle = '#281f32'
  for (const [n, length] of [[h / 12 + m / 720, 7], [m / 60, 11]]) {
    const a = n * Math.PI * 2
    for (let i = 0; i <= length; i++) {
      pen.fillRect(12 + Math.round(Math.sin(a) * i), 12 - Math.round(Math.cos(a) * i), 1, 1)
    }
  }
  pen.fillStyle = '#af4829'
  pen.fillRect(11, 11, 3, 3)
}

function chart({ levels, end }) {
  if (!/^[0-4]{140,375}$/.test(levels)) return
  const pen = monitor.querySelector('canvas').getContext('2d')
  pen.fillStyle = '#171823'
  pen.fillRect(0, 0, 170, 86)
  pen.fillStyle = '#f9e5cb'
  pen.font = '12px monospace'
  pen.fillText('StevenQMai', 6, 17)
  pen.fillText('GitHub', 117, 17)
  const palette = ['#343741', '#286343', '#3c935d', '#65bf71', '#a2eb89']
  Array.from(levels).forEach((level,i) => {
    pen.fillStyle = palette[level]
    pen.fillRect(5 + Math.floor(i / 7) * 3, 27 + i % 7 * 7, 2, 5)
  })
  monitor.title = 'GitHub contributions through ' + end
}

// Only paint the active layer. The other holds its last frame while CSS
// blends the two in sync with the room, even if the fade reverses.
export function themeCanvas(day) {
  const night = day.cloneNode()
  night.removeAttribute('id')
  night.removeAttribute('role')
  night.removeAttribute('aria-label')
  night.setAttribute('aria-hidden', 'true')
  night.classList.add('night-layer')
  day.after(night)
  return {
    day, night,
    get current() { return document.documentElement.dataset.theme === 'dark' ? night : day }
  }
}

// Cache the still scene. Only the transparent weather layer changes each tick.
const view = pane.day.cloneNode()
const landscape = view.getContext('2d', { willReadFrequently: true })
let paintedArt, paintedSeason

// Looking out from the house, the tree stands on a point to the left.
// The bank curves back toward the house and widens below the window.
function paintBank(season, night) {
  const grass = meadowColors(season, night).split(' ').map(hex => '#' + hex)
  const leaves = leafColors(season, night)
  const snow = season === 'winter'
  let seed = 73
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let y = 76; y < view.height; y++) {
    const depth = (y - 76) / (view.height - 76)
    const edge = Math.round(106 + 62 * Math.exp(-(((y - 83) / 11) ** 2))
      + 235 * depth ** 3 + 4 * Math.sin(y * .51) + random() * 5)
    landscape.fillStyle = grass[0]
    landscape.fillRect(0, y, edge + 3, 1)
    for (let x = 0; x < edge;) {
      const length = Math.ceil(random() * (4 + 10 * depth))
      const shade = Math.sin(x * .09 + y * .38) + Math.sin(x * .035 - y * .61)
      const sun = Math.min(1, (x / edge) ** 3 + depth * .35)
      const shadow = Math.max(0, 1 - Math.abs(x - 67 + (y - 76) * 2) / 60 - depth * 2)
      const tone = Math.max(0, Math.floor((snow ? 3 : 1) + sun * 2 + shade * .45 + random() - shadow * 2))
      landscape.fillStyle = grass[Math.min(5, tone)]
      landscape.fillRect(x, y, Math.min(length, edge - x), 1)
      if (random() < .32) {
        const height = snow ? 1 : 1 + Math.floor(random() * (2 + depth * 4))
        landscape.fillStyle = grass[Math.min(5, tone + 1)]
        landscape.fillRect(x, y - height, 1, height)
        if (height > 2) landscape.fillRect(x + 1, y - 2, 1, 2)
        if (random() < .16) {
          landscape.fillStyle = leaves[Math.floor(random() * leaves.length)]
          landscape.fillRect(x, y - height, 2, 1)
        }
      }
      x += length
    }
  }
}

function paintLake(art, night, season) {
  landscape.fillStyle = night ? '#172c49' : '#668691'
  landscape.fillRect(0, 0, view.width, view.height)
  landscape.drawImage(art, 147, 0, 296, 78, 0, 0, 296, 78)
  // Reflect the shoreline in broken horizontal strips with a trail of light.
  for (let y = 78; y < view.height; y++) {
    const depth = y - 78
    const drift = Math.sin(y * 31) * (3 + depth * .14)
    const row = 67 - Math.floor(depth * .77)
    landscape.globalAlpha = .52 - depth * .004
    landscape.drawImage(art, 147 + Math.round(drift), row, 296, 1, 0, y, 296, 1)
    for (let x = 0; x < 296; x += 13) {
      const wave = Math.sin(y * 43 + x * 97)
      if (wave < 0) continue
      landscape.fillStyle = Math.abs(x - 247 + drift) < 14
        ? (night ? '#fff4ca' : '#ffcf74')
        : (wave < .6 ? '#e8e3cc' : '#152843')
      landscape.fillRect(x + Math.round(drift), y, Math.round(9 * wave), 1)
    }
  }
  landscape.globalAlpha = 1
  paintBank(season, night)
}

export function windowView(weather) {
  if ((pics.hidden && !pics.classList.contains('preparing')) || room.hidden) return
  // Direct visits enter the room before initLandscape selects a season.
  const season = weather.parentElement.dataset.season
  if (!season) return
  const mode = document.documentElement.dataset.theme === 'dark' ? 'night' : 'day'
  const art = document.querySelector('.season-' + mode) || document.querySelector('.panorama .' + mode)
  if (art.naturalWidth === 0) return
  const now = performance.now()
  if (paintedArt !== art || paintedSeason !== season) {
    paintLake(art, mode === 'night', season)
    paintedArt = art
    paintedSeason = season
  } else if (!reduced.matches && now - lastPaint < 100) return
  lastPaint = now
  const glass = pane.current.getContext('2d')
  glass.drawImage(view, 0, 0)
  glass.drawImage(weather, 147 * weather.width / 640, 0, 296 * weather.width / 640, 95 * weather.height / 122, 0, 0, 296, 95)
  time()
}

function decorate(film, lake, open) {
  for (const print of room.querySelectorAll('.print')) {
    const i = Number(print.dataset.frame)
    const frame = film[i]
    const photo = i ? new Image() : null
    const canvas = print.querySelector('canvas')
    const layers = i ? null : themeCanvas(canvas)
    const paint = () => {
      const preview = photo || lake.current
      print.preview = preview
      const pen = (layers ? layers.current : canvas).getContext('2d')
      if (layers) pen.imageSmoothingQuality = 'high'
      const width = preview.naturalWidth || preview.width
      const height = preview.naturalHeight || preview.height
      const scale = Math.max(canvas.width / width, canvas.height / height)
      pen.drawImage(preview, (canvas.width - width * scale) / 2, (canvas.height - height * scale) / 2, width * scale, height * scale)
    }
    if (i) {
      photo.onload = paint
      photo.src = frame.preview
    } else {
      paint()
      lake.day.addEventListener('paint', paint)
      lake.night.addEventListener('paint', paint)
    }
    print.setAttribute('aria-label', 'Open ' + frame.alt)
    print.addEventListener('click', () => {
      const from = print.getBoundingClientRect()
      room.hidden = true
      viewer.hidden = false
      open(i)
      back.focus({ preventScroll: true })
      fly(print, from, photoBounds(frame), false)
    })
  }
}

function photoBounds(frame) {
  const box = document.querySelector('.finder').getBoundingClientRect()
  if (!frame.ratio) return box
  const width = Math.min(box.width, box.height * frame.ratio)
  const height = width / frame.ratio
  return { width, height, top: box.top + (box.height - height) / 2, left: box.left + (box.width - width) / 2 }
}

function fly(button, from, to, returning) {
  flight?.cancel()
  if (reduced.matches) return
  const source = button.preview
  if (!source.width || !from.width || !to.width) return
  const copy = document.createElement('canvas')
  const pen = copy.getContext('2d')
  let raf
  const start = performance.now()
  function sharpen(now) {
    const stage = Math.min(4, Math.floor((now - start) / 100))
    const width = 20 * 2 ** (returning ? 4 - stage : stage)
    if (copy.width !== width) {
      copy.width = width
      copy.height = Math.round(width * source.height / source.width)
      pen.drawImage(source, 0, 0, copy.width, copy.height)
    }
    if (stage < 4) raf = requestAnimationFrame(sharpen)
  }
  sharpen(start)
  Object.assign(copy.style, {
    position: 'fixed', pointerEvents: 'none', zIndex: 6, imageRendering: 'pixelated',
    left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px',
    transformOrigin: '0 0', border: '3px solid #fff5dc'
  })
  document.body.append(copy)
  if (!returning) viewer.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 260, delay: 160, fill: 'backwards'
  })
  flight = copy.animate([
    { transform: 'none', opacity: returning ? .2 : 1 },
    { opacity: 1, offset: returning ? .5 : .82 },
    { transform: 'translate(' + (to.left-from.left) + 'px,' + (to.top-from.top) + 'px) scale(' + to.width/from.width + ',' + to.height/from.height + ')', opacity: returning ? 1 : 0 }
  ], { duration: 480, easing: 'cubic-bezier(.24,.7,.24,1)' })
  flight.onfinish = flight.oncancel = () => {
    cancelAnimationFrame(raf)
    copy.remove()
  }
}

export function enterRoom(film, lake, open, current) {
  room.hidden = false
  viewer.hidden = true
  if (!initialized) {
    initialized = true
    initAudio()
    initRoomItems(themeCanvas)
    decorate(film, lake, open)
    // Also update when reduced motion pauses the animation clock.
    new MutationObserver(() => {
      if (!pics.hidden) time()
    }).observe(document.querySelector('#clock'), {childList: true})
    for (const image of document.querySelectorAll('.panorama img')) {
      image.addEventListener('load', () => windowView(document.querySelector('#weather')))
    }
    chart(snapshot)
    const close = () => {
      const i = current()
      const from = photoBounds(film[i])
      document.querySelector('#clear-pics').click()
      viewer.hidden = true
      room.hidden = false
      const button = room.querySelector('[data-frame="' + i + '"]')
      button.focus({ preventScroll: true })
      button.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      fly(button, from, button.getBoundingClientRect(), true)
      windowView(document.querySelector('#weather'))
    }
    back.onclick = close
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !pics.hidden && !viewer.hidden && !document.querySelector('dialog[open],#photos img')) {
        e.preventDefault()
        close()
      }
    })
  }
  if (!pics.hidden && !activityRequested) {
    activityRequested = true
    fetch('/api/activity').then(r => r.json()).then(chart).catch(() => { /* Static build uses the bundled calendar. */ })
  }
  windowView(document.querySelector('#weather'))
}
