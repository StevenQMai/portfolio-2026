import beanie from '../assets/art/beanie.webp'
import childhood from '../assets/art/childhood.webp'
import booth from '../assets/art/recording_booth.webp'
import { enterRoom, leaveRoom } from './room.js'
const pics = document.querySelector('#pics')
const finder = pics.querySelector('.finder')
const exposure = pics.querySelector('.exposure')
const lake = exposure.querySelector('canvas')
const pen = lake.getContext('2d')
const photo = exposure.querySelector('img')
const counter = document.querySelector('#frame-number')
const shutter = document.querySelector('#shutter')
const landscape = document.querySelector('.landscape')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const film = [
  { alt: lake.getAttribute('aria-label') },
  { file: 'beanie.jpg', preview: beanie, ratio: 1170/1739, alt: 'Portrait in a dark beanie' },
  { file: 'childhood.jpg', preview: childhood, ratio: 923/1264, alt: 'Childhood portrait in front of the window blinds' },
  { file: 'recording_booth.jpg', preview: booth, ratio: 4/3, alt: 'Holding a yellow foam finger in the recording booth' }
]
let index = 0
let sequence = 0
let trip = []
let lastScroll = -Infinity

// Look across the lake from the right edge of the canopy. Extend the original
// narrow waterline with broken reflections where the banner fades to paper.
function acrossLake() {
  if (pics.hidden) return
  const night = document.documentElement.dataset.theme === 'dark'
  const mode = night ? 'night' : 'day'
  const source = document.querySelector('.season-' + mode) || document.querySelector('.panorama .' + mode)
  if (source.naturalWidth === 0) return
  pen.fillStyle = night ? '#172f49' : '#567780'
  pen.fillRect(0, 0, 240, 120)
  pen.drawImage(source, 269, 0, 240, 68, 0, 0, 240, 68)
  for (let y = 68; y < 120; y++) {
    const depth = y - 68
    const offset = Math.round(Math.sin(y * 15) * depth * .13)
    pen.globalAlpha = .58 - depth * .006
    pen.drawImage(source, 269 + offset, 67 - depth, 240, 1, 0, y, 240, 1)
    // Scatter short horizontal fragments from the original ripples.
    pen.globalAlpha = .83 - depth * .006
    for (let x = 0; x < 240; x += 8) {
      const row = 68 + Math.floor(9 * (.5 + .5 * Math.sin(y * 23 + x * 91)))
      pen.drawImage(source, 269 + x - offset, row, 8, 1, x, y, 8, 1)
    }
    pen.globalAlpha = 1
    if (y % 3) {
      pen.fillStyle = night ? '#fff3ca' : '#ffde99'
      pen.fillRect(126 + offset - y % 5, y, 2 + y % 7, 1)
    }
  }
  lake.dispatchEvent(new Event('paint'))
}

function printLake() {
  const print = document.createElement('canvas')
  print.height = lake.height
  print.width = Math.round(lake.height * finder.clientWidth / finder.clientHeight)
  const left = Math.round((lake.width - print.width) * .54)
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
  lake.hidden = !!index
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

export function cameraTransition(page, previous, outgoing) {
  const entering = page === pics
  // A second navigation can reverse the camera before it reaches the house.
  const active = trip[0]
  const start = active ? 1 - active.currentTime / active.effect.getTiming().duration : 0
  resetCamera()
  landscape.inert = entering
  if (entering) {
    lastScroll = -Infinity
    index = 0
    acrossLake()
    enterRoom(film, lake, show, () => index)
  } else {
    leaveRoom()
    sequence++
    document.querySelector('#clear-pics').click()
  }
  if (reduced.matches) return
  const panorama = landscape.querySelector('.panorama')
  const lamp = panorama.querySelector('.house-light') || document.createElement('span')
  lamp.className = 'house-light'
  if (!lamp.isConnected) panorama.append(lamp)
  const bounds = panorama.getBoundingClientRect()
  const stage = innerHeight - document.querySelector('footer').offsetHeight
  const spill = Math.max(0, stage - landscape.offsetHeight)
  landscape.style.setProperty('--spill', spill + 'px')
  landscape.classList.add('travelling')

  // Track the window in the original 640 × 122 landscape. Keep the top of
  // the sky in frame even when the phone is much taller than the banner.
  const x = landscape.clientWidth / 2 - bounds.left - bounds.width * 99 / 640
  const y = Math.max(0, stage * .44 - bounds.top - bounds.height * 62 / 122)
  const halfway = Math.min(y * .76, bounds.height * 1.25)
  panorama.style.transformOrigin = '15.46875% 50.82%'
  const timing = {
    duration: entering ? 1650 : 920, fill: 'backwards',
    direction: entering ? 'normal' : 'reverse', easing: 'ease-in-out'
  }
  const zoom = panorama.animate([
    { transform: 'translate(0, 0) scale(1)' },
    { transform: `translate(${x * .8}px, ${halfway * .76}px) scale(2.9)`, offset: .38 },
    { transform: `translate(${x * .97}px, ${halfway}px) scale(3.7)`, offset: .53 },
    { transform: `translate(${x}px, ${(halfway + y) / 2}px) scale(5.1)`, offset: .65 },
    { transform: `translate(${x}px, ${y}px) scale(12)` }
  ], timing)
  trip.push(zoom, lamp.animate([
    { opacity: 0 }, { opacity: 0, offset: .42 }, { opacity: 1, offset: .62 }, { opacity: 1 }
  ], timing))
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
    { opacity: 1 }, { opacity: 1, offset: .76 }, { opacity: 0 }
  ], timing), pics.animate([
    { opacity: 0 }, { opacity: 0, offset: .64 }, { opacity: 1, offset: .98 }, { opacity: 1 }
  ], timing))
  if (start > 0) for (const animation of trip) animation.currentTime = start * timing.duration
  zoom.onfinish = () => {
    if (trip.includes(zoom)) resetCamera()
  }
}

export function initViewfinder(print) {
  document.querySelector('#frame-total').textContent = String(film.length).padStart(2, '0')
  const panorama = document.querySelector('.panorama')
  new MutationObserver(acrossLake).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  new MutationObserver(acrossLake).observe(panorama, { childList: true, attributeFilter: ['data-season'] })
  for (const img of panorama.querySelectorAll('img')) img.addEventListener('load', acrossLake)
  document.querySelector('#prev-photo').onclick = () => show(index - 1)
  document.querySelector('#next-photo').onclick = () => show(index + 1)
  shutter.onclick = () => {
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
