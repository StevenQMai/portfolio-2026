import { leafColors } from './seasons.js'
import { cue } from './sound.js'
import beanie from '../assets/art/beanie.webp'
import childhood from '../assets/art/childhood.webp'
import booth from '../assets/art/recording_booth.webp'
import { enterRoom, leaveRoom, themeCanvas } from './room.js'
const pics = document.querySelector('#pics')
const finder = pics.querySelector('.finder')
const exposure = pics.querySelector('.exposure')
const lakeLayers = themeCanvas(exposure.querySelector('canvas'))
const photo = exposure.querySelector('img')
const counter = document.querySelector('#frame-number')
const shutter = document.querySelector('#shutter')
const landscape = document.querySelector('.landscape')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const film = [
  { alt: lakeLayers.day.getAttribute('aria-label') },
  { file: 'beanie.jpg', preview: beanie, ratio: 1170/1739, alt: 'Portrait in a dark beanie' },
  { file: 'childhood.jpg', preview: childhood, ratio: 923/1264, alt: 'Childhood portrait in front of the window blinds' },
  { file: 'recording_booth.jpg', preview: booth, ratio: 4/3, alt: 'Holding a yellow foam finger in the recording booth' }
]
let index = 0
let sequence = 0
let trip = []
const lakeSources = new WeakMap()
let lastScroll = -Infinity

// Keep the maple and the light on opposite thirds of the wide print.
function acrossLake() {
  if (pics.hidden && !pics.classList.contains('preparing')) return
  const night = document.documentElement.dataset.theme === 'dark'
  const mode = night ? 'night' : 'day'
  const source = document.querySelector('.season-' + mode) || document.querySelector('.panorama .' + mode)
  if (source.naturalWidth === 0) return
  const season = landscape.querySelector('.panorama').dataset.season || 'fall'
  const lake = lakeLayers.current
  const key = season + landscape.querySelector('.panorama .' + mode).currentSrc
  const cached = lakeSources.get(lake)
  if (cached?.source === source && cached.key === key) return
  lakeSources.set(lake, { source, key })
  const pen = lake.getContext('2d', { willReadFrequently: true })
  const { width, height } = lake
  const left = 160
  const light = 396 - left
  // Stable grain keeps the wall print, viewfinder and shutter in sync.
  let seed = 173
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const water = pen.createLinearGradient(0, 68, 0, height)
  water.addColorStop(0, night ? '#253e60' : '#799593')
  water.addColorStop(.55, night ? '#17294c' : '#577889')
  water.addColorStop(1, night ? '#0b152e' : '#283e55')
  pen.fillStyle = water
  pen.fillRect(0, 0, width, height)

  // Reflect the mountains, sky and canopy in progressively broader ripples.
  for (let y = 68; y < height; y++) {
    const depth = (y - 68) / (height - 68)
    const row = Math.floor(67 - depth * 65)
    for (let x = 0; x < width;) {
      const length = 3 + Math.floor(random() * (6 + depth * 17))
      const drift = Math.round((random() - .5) * (3 + depth * 26))
      pen.globalAlpha = (.72 - depth * .49) * (.6 + random() * .4)
      pen.drawImage(source, left + x + drift, row, length, 1, x, y, length, 1)
      pen.globalAlpha = .08 + random() * .22
      pen.fillStyle = random() < .5 ? '#0a1b35' : night ? '#859ac4' : '#ffdfac'
      pen.fillRect(x, y, Math.ceil(length * random()), 1)
      x += length
    }
    pen.fillStyle = night ? '#fff4ca' : '#ffcf76'
    for (let i = 0; i < 6; i++) {
      const offset = (random() + random() - 1) * (14 + 32 * depth)
      pen.globalAlpha = random() * (1 - depth * .65)
      pen.fillRect(light + Math.round(offset) - 2, y, 1 + Math.floor(random() * 8), 1)
    }
  }
  pen.globalAlpha = 1
  // The banner already has a dithered edge below the roots and far shore.
  pen.drawImage(source, left, 0, width, 122, 0, 0, width, 122)

  if (night) {
    for (let i = 0; i < 45; i++) {
      pen.fillStyle = random() < .3 ? '#fff2c9' : '#b2c8ea'
      pen.fillRect(174 + Math.floor(random() * 175), Math.floor(random() * 26), 1, 1)
    }
  } else {
    pen.fillStyle = '#493746'
    for (const [x, y] of [[174, 46], [183, 42], [190, 45]]) {
      pen.fillRect(x, y, 2, 1)
      pen.fillRect(x + 2, y + 1, 1, 1)
      pen.fillRect(x + 3, y, 2, 1)
    }
  }

  // Near-bank reeds frame the water without obscuring the light trail.
  const leaves = leafColors(season, night)
  for (let i = 0; i < 185; i++) {
    const side = random() < .65 ? 1 : -1
    const reach = side === 1 ? 142 : 74
    const distance = Math.floor(random() * reach)
    const x = side === 1 ? distance : width - 1 - distance
    const h = Math.floor((1 - distance / reach) * (6 + random() * 21))
    const lean = (random() - .4) * .6
    pen.fillStyle = night ? '#090f21' : '#262739'
    for (let j = 0; j < h; j++) {
      pen.fillRect(x + Math.round(j * lean), height - 1 - j, j < h / 2 ? 2 : 1, 1)
    }
    if (h > 5 && random() < .28) {
      pen.fillStyle = leaves[i % 3]
      pen.fillRect(x + Math.round(h * lean), height - h - 2, 2, 3)
    }
  }
  lake.dispatchEvent(new Event('paint'))
}

function printLake() {
  const lake = lakeLayers.current
  const print = document.createElement('canvas')
  print.height = lake.height
  print.width = Math.round(lake.height * finder.clientWidth / finder.clientHeight)
  const left = Math.round((lake.width - print.width) * .66)
  print.getContext('2d').drawImage(lake, left, 0, print.width, print.height, 0, 0, print.width, print.height)
  return print.toDataURL()
}

function focus() {
  if (reduced.matches) return
  exposure.animate([
    { filter: 'blur(6px)', transform: 'scale(1.045)' },
    { filter: 'blur(0)', transform: 'scale(1)' }
  ], { duration: 410, easing: 'ease-out' })
}

function show(next) {
  cue('page')
  lastScroll = -Infinity
  const direction = next < index ? -1 : 1
  const request = ++sequence
  index = (next + film.length) % film.length
  const frame = film[index]
  const previous = counter.textContent
  counter.textContent = String(index + 1).padStart(2, '0')
  document.querySelector('#frame-caption').textContent = frame.alt
  if (!reduced.matches && previous !== counter.textContent) {
    const old = document.createElement('span')
    old.setAttribute('aria-hidden', 'true')
    old.textContent = previous
    counter.parentElement.append(old)
    const timing = { duration: 220, easing: 'ease-out' }
    const shift = sign => 'translateY(' + sign * 100 + '%)'
    old.animate({ transform: ['none', shift(-direction)] }, timing).onfinish = () => old.remove()
    counter.animate({ transform: [shift(direction), 'none'] }, timing)
  }
  lakeLayers.day.hidden = lakeLayers.night.hidden = !!index
  photo.hidden = !index
  if (!index) {
    acrossLake()
    focus()
    return
  }
  photo.alt = frame.alt
  photo.src = frame.preview
  focus()
  // Show the small preview immediately, then swap in the decoded original.
  const original = new Image()
  original.src = '/assets/pics/' + frame.file
  original.decode().then(() => {
    if (sequence === request) photo.src = original.src
  }).catch(() => { /* The preview remains usable if the original is offline. */ })
}

function resetCamera() {
  for (const animation of trip) animation.cancel()
  trip = []
  landscape.querySelector('.panorama').classList.remove('panning')
  landscape.classList.remove('travelling')
  landscape.style.removeProperty('--spill')
  const previous = document.querySelector('main > .departing')
  if (previous) {
    previous.classList.remove('departing')
    previous.style.removeProperty('--previous-bounds')
    previous.inert = false
  }
}

reduced.addEventListener('change', resetCamera)

function mobileCamera(bounds, windowX, x, y) {
  // Centering at 1x would expose the left edge of the artwork. Pan as far
  // as the image allows, then finish centering as the zoom adds coverage.
  const pan = bounds.width * .145 - windowX
  const smooth = t => t * t * (3 - 2 * t)
  // Sample the curve once so the browser can play it in either direction.
  return Array.from({ length: 101 }, (_, i) => {
    const travel = smooth(Math.min(1, i / 36))
    const zoom = smooth(Math.max(0, (i - 36) / 64))
    const scale = 12 ** zoom
    const left = pan * travel + (x - pan) * zoom
    const down = y * (Math.sqrt(scale) - 1) / (Math.sqrt(12) - 1)
    return { transform: `translate(${left}px, ${down}px) scale(${scale})` }
  })
}

export function cameraTransition(page, previous, outgoing) {
  const entering = page === pics
  // A second navigation can reverse the camera before it reaches the house.
  const active = trip[0]
  const start = active ? 1 - active.currentTime / active.effect.getTiming().duration : 0
  resetCamera()
  landscape.inert = entering
  if (entering) {
    pics.classList.remove('preparing')
    lastScroll = -Infinity
    index = 0
    acrossLake()
    enterRoom(film, lakeLayers, show, () => index)
  } else {
    leaveRoom()
    sequence++
    document.querySelector('#clear-pics').click()
  }
  if (reduced.matches) return
  const panorama = landscape.querySelector('.panorama')
  const bounds = panorama.getBoundingClientRect()
  const center = landscape.clientWidth / 2
  const stage = innerHeight - document.querySelector('footer').offsetHeight
  const spill = Math.max(0, stage - landscape.offsetHeight)
  landscape.style.setProperty('--spill', spill + 'px')
  landscape.classList.add('travelling')

  // Track the window in the original 640 × 122 landscape. Keep the top of
  // the sky in frame even when the phone is much taller than the banner.
  const windowX = bounds.left + bounds.width * 99 / 640
  const x = center - windowX
  const y = Math.max(0, stage * .44 - bounds.top - bounds.height * 62 / 122)
  const halfway = Math.min(y * .76, bounds.height * 1.25)
  panorama.style.transformOrigin = '15.46875% 50.82%'
  const cropped = windowX < 0
  panorama.classList.toggle('panning', cropped)
  const timing = {
    duration: cropped ? 1600 : (entering ? 1650 : 920), fill: 'backwards',
    direction: entering ? 'normal' : 'reverse', easing: 'ease-in-out'
  }
  const frames = cropped ? mobileCamera(bounds, windowX, x, y) : [
    { transform: 'translate(0, 0) scale(1)' },
    { transform: `translate(${x * .8}px, ${halfway * .76}px) scale(2.9)`, offset: .38 },
    { transform: `translate(${x * .97}px, ${halfway}px) scale(3.7)`, offset: .53 },
    { transform: `translate(${x}px, ${(halfway + y) / 2}px) scale(5.1)`, offset: .65 },
    { transform: `translate(${x}px, ${y}px) scale(12)` }
  ]
  const zoom = panorama.animate(frames, cropped ? { ...timing, easing: 'linear' } : timing)
  trip.push(zoom)
  if (!cropped) {
    const lamp = panorama.querySelector('.house-light') || document.createElement('span')
    lamp.className = 'house-light'
    if (!lamp.isConnected) panorama.append(lamp)
    trip.push(lamp.animate([
      { opacity: 0 }, { opacity: 0, offset: .42 }, { opacity: 1, offset: .62 }, { opacity: 1 }
    ], timing))
  }
  if (outgoing) {
    const { top, right, bottom, left } = outgoing
    previous.style.setProperty('--previous-bounds',
      `${top}px ${innerWidth - right}px ${innerHeight - bottom}px ${left}px`)
    previous.inert = true
    previous.classList.add('departing')
    // Fade the text while the lake is still close to its resting position.
    const content = entering ? previous : page
    trip.push(content.animate([
      { opacity: 1 }, { opacity: 0, offset: .09 }, { opacity: 0 }
    ], timing))
  }
  // Crossfade at full width so no inset rectangle appears around the room.
  trip.push(landscape.animate([
    { opacity: 1 }, { opacity: 1, offset: cropped ? .88 : .76 }, { opacity: 0 }
  ], timing), pics.animate([
    { opacity: 0 }, { opacity: 0, offset: cropped ? .8 : .64 }, { opacity: 1, offset: .98 }, { opacity: 1 }
  ], timing))
  if (start > 0) for (const animation of trip) animation.currentTime = start * timing.duration
  zoom.onfinish = () => {
    if (trip.includes(zoom)) resetCamera()
  }
}

export function initViewfinder(print) {
  document.querySelector('#frame-total').textContent = String(film.length).padStart(2, '0')
  const panorama = document.querySelector('.panorama')
  // Prepare the portrait room while idle, before the first tap on Pics.
  const prepare = () => {
    if (!pics.hidden || trip.length || !matchMedia('(max-width: 46rem) and (orientation: portrait)').matches) return
    pics.classList.add('preparing')
    acrossLake()
    enterRoom(film, lakeLayers, show, () => index)
  }
  if (window.requestIdleCallback) window.requestIdleCallback(prepare)
  else setTimeout(prepare, 250)
  new MutationObserver(acrossLake).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  new MutationObserver(acrossLake).observe(panorama, { childList: true, attributeFilter: ['data-season'] })
  for (const img of panorama.querySelectorAll('img')) img.addEventListener('load', acrossLake)
  document.querySelector('#prev-photo').onclick = () => show(index - 1)
  document.querySelector('#next-photo').onclick = () => show(index + 1)
  shutter.onclick = () => {
    cue('shutter')
    if (!reduced.matches) finder.animate([{ opacity: .32 }, { opacity: 1 }], { duration: 240 })
    print(shutter, index ? '/assets/pics/' + film[index].file : printLake(), film[index].alt)
  }
  const active = () => !pics.hidden && !document.querySelector('#viewer').hidden && !document.querySelector('dialog[open]')
  document.addEventListener('keydown', event => {
    if (!active() || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return
    if (!['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(event.key)) return
    event.preventDefault()
    show(index + (['ArrowRight','ArrowDown'].includes(event.key) ? 1 : -1))
  })
  window.addEventListener('wheel', event => {
    if (!active() || event.ctrlKey || event.target.closest('footer')) return
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
    if (!delta) return
    event.preventDefault()
    const now = performance.now()
    if (now - lastScroll > 280 && Math.abs(delta) >= 1) show(index + Math.sign(delta))
    lastScroll = now
  }, { passive: false })
  let start
  finder.addEventListener('touchstart', event => { start = event.touches.length === 1 ? event.touches[0] : null })
  finder.addEventListener('touchend', event => {
    if (!start) return
    const dx = start.clientX - event.changedTouches[0].clientX
    const dy = start.clientY - event.changedTouches[0].clientY
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 36) show(index + Math.sign(Math.abs(dx) > Math.abs(dy) ? dx : dy))
    start = null
  })
}
