import { inkTendrils } from './ink-tendrils.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let undoInk
const spread = phase => phase ** 1.42

// Compute an arrival time for each artwork pixel once. Thin veins run ahead
// of the main stain, then bleed into the surrounding paper from both sides.
function stain(cx, cy, width, height, pieces, dark) {
  const size = Math.max(3, Math.ceil(Math.max(width, height) / 300))
  const w = Math.ceil(width / size), h = Math.ceil(height / size)
  const ox = cx / size, oy = cy / size
  const radius = Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy))
  const times = new Float32Array(w * h).fill(Infinity)
  // The same paper grain and branches run backwards on the return trip.
  let seed = 173
  function rand() {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }

  function branch(x, y, angle, length, time, depth) {
    let bend = 0
    const speed = (.36 + .24 * rand()) / radius
    for (let i = 0; i < length; i++) {
      if (x < 0 || y < 0 || x >= w || y >= h) break
      const p = Math.floor(y) * w + Math.floor(x)
      times[p] = Math.min(times[p], time)
      if (depth && rand() < .06) {
        branch(x, y, angle + (rand() < .5 ? -1 : 1) * (.4 + rand()),
          length * (.12 + .25 * rand()), time, depth - 1)
      }
      bend = .79 * bend + (rand() - .5) * .069
      angle += bend
      x += Math.cos(angle)
      y += Math.sin(angle)
      time += speed
    }
  }
  for (let i = 0; i < 38; i++) {
    branch(ox, oy, (i + rand()) * Math.PI * 2 / 38, radius * (.32 + rand() * .63), 0, 2)
  }

  // Two distance passes let the branches thicken without drawing overlapping
  // circles for every point on every frame.
  const bleed = 8 / radius
  for (const dir of [1, -1]) {
    for (let p = dir === 1 ? 0 : times.length - 1; p >= 0 && p < times.length; p += dir) {
      const x = p % w, prev = p - dir * w
      const left = x - dir >= 0 && x - dir < w
      if (left) times[p] = Math.min(times[p], times[p - dir] + bleed)
      if (prev < 0 || prev >= times.length) continue
      times[p] = Math.min(times[p], times[prev] + bleed)
      if (left) times[p] = Math.min(times[p], times[prev - dir] + bleed * 1.41)
      if (x + dir >= 0 && x + dir < w) times[p] = Math.min(times[p], times[prev + dir] + bleed * 1.41)
    }
  }

  let last = 0
  for (let p = 0; p < times.length; p++) {
    const x = p % w - ox, y = Math.floor(p / w) - oy
    const distance = Math.hypot(x, y) / radius
    const ripple = Math.sin(x * .12 + Math.sin(y * .14)) * Math.sin(y * .11 + x * .04)
    const grain = (rand() - .5) * .036 + ripple * .047
    const pool = distance + grain * Math.min(1, distance * 8)
    times[p] = Math.min(times[p] + grain * .42, pool)
    last = Math.max(last, times[p])
  }

  // Keep a little paper under each lifted piece until it has travelled
  // away. Otherwise a second copy can show through a fast vein of ink.
  for (const piece of pieces) {
    const x = ox + piece.x / size, y = oy + piece.y / size
    const rx = piece.width / (2 * size), ry = piece.height / (2 * size)
    // On the way back clear the night copy before the tip delivers the piece.
    const release = spread(dark ? piece.grip + piece.pull * .76 : 1 - piece.reach)
    for (let j = Math.max(0, Math.floor(y - ry - 9)); j < Math.min(h, y + ry + 9); j++) {
      for (let i = Math.max(0, Math.floor(x - rx - 9)); i < Math.min(w, x + rx + 9); i++) {
        const edge = Math.hypot(Math.max(0, Math.abs(i - x) - rx), Math.max(0, Math.abs(j - y) - ry))
        const fringe = edge / (3 + 6 * rand())
        const p = j * w + i
        times[p] = Math.max(times[p], last * Math.min(1, release + .065 * rand()) * (1 - fringe))
      }
    }
  }

  // A single clip path of horizontal runs keeps both snapshots at their
  // native resolution. Only the advancing edge uses the pixel grid.
  return progress => {
    if (progress <= 0) return 'M0 0Z'
    if (progress >= 1) return 'M0 0H' + width + 'V' + height + 'H0Z'
    const t = progress * last
    let path = ''
    for (let y = 0; y < h; y++) {
      const row = w * y
      for (let x = 0; x < w;) {
        if (times[row + x] >= t) { x++; continue }
        const start = x
        while (x < w && times[row + x] < t) x++
        path += 'M' + start * size + ' ' + y * size + 'H' + x * size + 'v' + size + 'H' + start * size + 'Z'
      }
    }
    return path
  }
}

export function spreadInk(button, change) {
  if (undoInk) return undoInk()
  if (reduced.matches || document.hidden || !document.startViewTransition ||
      !('pseudoElement' in KeyframeEffect.prototype)) return change()
  const root = document.documentElement
  const box = button.getBoundingClientRect()
  const dark = root.dataset.theme === 'light'
  const x = box.left + box.width / 2, y = box.top + box.height / 2
  const tendrils = inkTendrils(x, y, dark)
  const draw = stain(x, y, innerWidth, innerHeight, tendrils.items, dark)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('style', 'position:fixed;width:0;height:0;pointer-events:none')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = '<defs><clipPath id="ink-mask"><path clip-rule="evenodd" fill-rule="evenodd"/></clipPath></defs>'
  const path = svg.querySelector('path')
  // Punch the stain out of daylight, or retain it as the last of the night.
  const paper = dark ? 'M0 0H' + innerWidth + 'V' + innerHeight + 'H0Z' : ''
  path.setAttribute('d', paper + draw(dark ? 0 : 1))
  document.body.append(svg)

  let frame, applied = false
  function apply() {
    if (applied) return
    applied = true
    root.classList.add('inking')
    tendrils.capture()
    change()
  }
  const transition = document.startViewTransition(apply)
  const events = new AbortController()
  function undo() {
    // Restore the live page before lifting the mask on a rapid second tap.
    apply()
    change()
    stop()
  }
  function stop() {
    if (undoInk !== undo) return
    apply()
    transition.skipTransition()
    events.abort()
    cancelAnimationFrame(frame)
    tendrils.remove()
    root.classList.remove('inking')
    svg.remove()
    undoInk = undefined
  }
  undoInk = undo
  const top = scrollY
  window.addEventListener('scroll', () => {
    if (scrollY !== top) stop()
  }, { signal: events.signal })
  for (const name of ['resize', 'pagehide', 'popstate']) {
    window.addEventListener(name, stop, { signal: events.signal })
  }
  reduced.addEventListener('change', stop, { signal: events.signal })
  document.addEventListener('click', event => {
    if (!button.contains(event.target)) stop()
  }, { signal: events.signal, capture: true })
  transition.finished.then(stop, stop)
  transition.ready.then(() => {
    if (undoInk !== undo) return
    const duration = 1850
    tendrils.start(duration)
    const start = document.timeline.currentTime
    function paint(now) {
      const t = Math.max(0, now - start) / duration
      if (t >= 1) return stop()
      const phase = dark ? t : 1 - t
      // Let the leading strands reach the paper before the stain catches up.
      path.setAttribute('d', paper + draw(spread(phase)))
      // Only the stain reverses. Both launches start at the same instant.
      tendrils.paint(t)
      frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
  }, stop)
}
