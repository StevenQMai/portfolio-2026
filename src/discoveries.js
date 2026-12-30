import { fishAtLake } from './fishing.js'
import { cue } from './sound.js'

const guide = document.querySelector('#field-guide')
const entries = [...guide.querySelectorAll('[data-egg]')]
const signature = document.querySelector('#portrait-toggle')
const portrait = document.querySelector('#portrait')
const leaf = document.querySelector('#keepsake')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

function mark(entry) {
  entry.classList.add('found')
  const prefix = document.createElement('span')
  prefix.className = 'sr-only'
  prefix.textContent = 'Found. '
  entry.prepend(prefix)
}

export function found(id) {
  const entry = entries.find(item => item.dataset.egg === id)
  if (entry.classList.contains('found')) return
  mark(entry)
  try { localStorage.setItem('found-' + id, '1') } catch { /* This visit only */ }
}

function badge(canvas, rows, palette) {
  const pen = canvas.getContext('2d')
  pen.clearRect(0, 0, canvas.width, canvas.height)
  rows.forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      if (line[x] === '.') continue
      pen.fillStyle = palette[line[x]]
      pen.fillRect(x, y, 1, 1)
    }
  })
  canvas.hidden = false
  if (!reduced.matches) canvas.animate([
    { transform: 'translateY(5px)', opacity: 0 },
    { transform: 'translateY(-2px)', offset: .65 },
    { transform: 'none', opacity: 1 }
  ], { duration: 280 })
}

export function initGuide() {
  try {
    for (const entry of entries) {
      if (localStorage.getItem('found-' + entry.dataset.egg)) mark(entry)
    }
  } catch { /* Storage may be disabled. */ }
  document.querySelector('#egg-toggle').addEventListener('click', () => {
    const count = guide.querySelectorAll('.found').length
    document.querySelector('#found-count').textContent = count + ' of ' + entries.length + ' found'
    guide.showModal()
  })
  for (const dialog of [guide, document.querySelector('#fishing')]) {
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return
      const box = dialog.getBoundingClientRect()
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) dialog.close()
    })
    window.addEventListener('popstate', () => dialog.close())
  }
  let taps = 0, last
  signature.addEventListener('click', () => {
    const now = performance.now()
    taps = now - last < 1000 ? taps + 1 : 1
    last = now
    if (taps < 5) return
    taps = 0
    if (!portrait.hidden) {
      portrait.hidden = true
      return
    }
    found('portrait')
    // Navy knit cap and black shirt from beanie.jpg.
    badge(portrait, [
      '......######......',
      '....##aabba#X#....',
      '...#baabaababX#...',
      '..#bababbababbX#..',
      '..#abababbababX#..',
      '..#bbbbbbbbbbbX#..',
      '..#XXppppppppXX#..',
      '..#XpfffffffppX#..',
      '..#pfffffffpftp#..',
      '..#pfXXXffXXXft#..',
      '..tpff#ffff#fft#..',
      '..tpwfffpfffwpt#..',
      '...tpfpftpfpppt...',
      '....tpfppppppt....',
      '....#ppprrrpt#....',
      '.....#tppppt#.....',
      '....##XttttX##....',
      '..##XXXxppxXXX##..',
      '.#bXXXXXxxXXXXXb#.',
      '.#XXX#XXXXXX#XXX#.'
    ], { '#':'#191b29', X:'#292633', x:'#654038', a:'#505468', b:'#333949', f:'#ffcfaa', p:'#eaa47d', t:'#ab654d', w:'#ffad92', r:'#a34f4a' })
  })
}

const leafPalette = {
  spring: ['#cc6680', '#ffb1ba'], summer: ['#43633b', '#a2bf53'],
  fall: ['#bb4727', '#f59a39'], winter: ['#506892', '#c2d9ef']
}

function catchLeaf(season) {
  const [a,b] = leafPalette[season]
  found('leaf')
  badge(leaf, [
    '.......a....',
    '....a.aab.a.',
    '...ba.aabba.',
    '.a.abaabab..',
    '.aaaabaabaaa',
    '..aababaabb.',
    '...aabaab...',
    '.aaaXaaaa...',
    '...X..ab....',
    '..X.........',
    '.X..........'
  ], { a, b, X:'#795034' })
}

// Cancer, just left of the moon. Both legs branch from Asellus Australis.
const cancer = [[369, 9], [367, 21], [366, 26], [355, 37], [381, 42]]
function constellation(stars, edges = stars.slice(1).map((_, i) => [i, i + 1])) {
  return { stars, edges }
}
const sky = [
  constellation(cancer, [[0, 1], [1, 2], [2, 3], [2, 4]]),
  constellation([[31, 10], [46, 6], [69, 14], [77, 27], [98, 20], [93, 9]]),
  constellation([[480, 10], [502, 17], [528, 10], [560, 19], [574, 6]])
]
const points = sky.flatMap(group => group.stars)
const distance = (x, y, point) => Math.hypot(x - point[0], y - point[1])

// All hit testing uses the same native coordinates as the panorama. Repaint
// static feedback on demand when the ambient animation loop is disabled.
export function interactions(canvas, dot, redraw, wave) {
  const panorama = canvas.parentElement
  const night = () => document.documentElement.dataset.theme === 'dark'
  const leaves = new Map()
  const splashes = []
  const caught = new Set()
  let activeStars = sky[0]
  let burst = [], waterTaps = 0, lastTap = 0, starTime = -Infinity
  const timers = new Map()

  function drop(id, x, y, color) {
    leaves.set(id, [x, y])
    if (caught.has(id)) return false
    dot(x, y, color)
    return true
  }

  function shake() {
    found('tree')
    const now = performance.now()
    for (const id of caught) if (typeof id === 'string') caught.delete(id)
    burst = Array.from({ length: 12 }, (_, i) => ({
      x: 172 + (i * 61) % 162,
      y: 19 + i * 13 % 24,
      start: now + i * 45,
      duration: 3400 + i * 145
    }))
  }

  function splash(x, y) {
    found('ripples')
    const now = performance.now()
    waterTaps = now - lastTap < 1100 ? waterTaps + 1 : 1
    lastTap = now
    splashes.push({ x, y: Math.min(89, y), start: now })
    if (splashes.length > 6) splashes.shift()
    if (waterTaps === 5) {
      waterTaps = 0
      found('fishing')
      fishAtLake()
    }
  }

  function activate(x, y, key) {
    const student = x >= 254 && x <= 280 && y >= 52 && y <= 81
    const hit = [...leaves].find(([id,point]) => !caught.has(id) && distance(x, y, point) < 6)
    const tree = (x >= 112 && x <= 365 && y < 52) || (x >= 198 && x <= 245 && y <= 76)
    const water = (x > 311 && y >= 66 && y < 103) || (x > 280 && y >= 67 && y <= 76)
    if (!key) {
      if (student) key = 'w'
      else if (distance(x, y, [396, 34]) <= (night() ? 15 : 18)) key = 'm'
      else if (hit) key = 'l'
      else if (night() && cancer.some(point => distance(x, y, point) < 6)) key = 's'
      else if (tree && !(night() && x >= 340 && y < 26)) key = 't'
      else if (water) key = 'r'
      else if (night() && y < 50) key = 's'
    }
    if (key !== 'r') waterTaps = 0
    if (key === 'm') {
      found('sun-moon')
      document.querySelector('#theme-toggle').click()
      return
    }
    if (key === 'w') {
      cue('wave')
      found('wave')
      wave()
    } else if (key === 'l') {
      const id = hit?.[0] ?? [...leaves.keys()].find(item => !caught.has(item))
      if (id === undefined) return
      cue('leaves')
      caught.add(id)
      catchLeaf(panorama.dataset.season)
    } else if (key === 't') {
      cue('leaves')
      shake()
    } else if (key === 'r') {
      cue('water')
      splash(x, y)
    } else if (key === 's' && night()) {
      cue('stars')
      const nearest = points.reduce((a, b) => distance(x, y, a) < distance(x, y, b) ? a : b)
      activeStars = sky.find(group => group.stars.includes(nearest))
      found('stars')
      starTime = performance.now()
    }
    redraw()
    if (reduced.matches) {
      const delay = { w: 1600, r: 1450, t: 5800, s: 8100 }[key]
      clearTimeout(timers.get(key))
      if (delay) timers.set(key, setTimeout(redraw, delay))
    }
  }

  canvas.addEventListener('click', event => {
    const rect = canvas.getBoundingClientRect()
    activate((event.clientX - rect.left) * 640 / rect.width, (event.clientY - rect.top) * 122 / rect.height)
  })
  canvas.addEventListener('keydown', event => {
    const key = event.key.toLowerCase()
    if (!['t','l','w','s','r','m'].includes(key) || event.altKey || event.metaKey || event.ctrlKey || event.repeat) return
    event.preventDefault()
    activate(396, key === 's' ? 10 : 75, key)
  })

  function paint(palette) {
    const now = performance.now()
    const still = reduced.matches
    if (now - burst[0]?.start > 5700) burst = []
    burst.forEach(({x, y, start, duration}, i) => {
      const progress = still ? .48 : (now - start) / duration
      if (progress < 0 || progress >= 1) return
      const left = x + Math.sin(progress * 9 + i) * 5 + 9 * progress
      const top = y + (77 - y) * progress
      if (drop('burst' + i, left, top, palette[i % 3])) {
        dot(left + 1, top - 1, palette[(i + 1) % 3])
        dot(left + 1, top, palette[(i + 2) % 3])
      }
    })
    while (splashes.length && now - splashes[0].start > 1400) splashes.shift()
    for (const splash of splashes) {
      for (const delay of [0, 260]) {
        const age = still ? (delay ? .3 : .66) : (now - splash.start - delay) / 1140
        if (age < 0 || age >= 1) continue
        const radius = 2 + age * 18
        const color = age < .7 ? '#fff3cd' : '#ffeec583'
        for (let i = 0; i < radius * 6; i++) {
          const a = i / radius
          dot(splash.x + radius * Math.cos(a), splash.y + radius * .25 * Math.sin(a), color)
        }
      }
    }
    if (!night()) {
      starTime = -Infinity
      return
    }
    for (const [x, y] of points) dot(x, y, '#fff1c7')
    const age = now - starTime
    if (age >= 8000) return
    const { stars, edges } = activeStars
    for (const [i, [from, to]] of edges.entries()) {
      if (!still && age < i * 150) break
      const [x, y] = stars[from]
      const [endX, endY] = stars[to]
      const dx = endX - x, dy = endY - y
      const length = Math.max(Math.abs(dx), Math.abs(dy))
      for (let j = 0; j < length; j++) dot(x + dx * j / length, y + dy * j / length, '#fceac88c')
      for (const [sx, sy] of [stars[from], stars[to]]) {
        dot(sx - 1, sy, '#fff0c7', 3)
        dot(sx, sy - 1, '#fff0c7', 1, 3)
        dot(sx, sy, '#fffde5')
      }
    }
  }

  function beginFrame() {
    for (const id of caught) {
      if (!leaves.has(id)) caught.delete(id)
    }
    leaves.clear()
  }
  function reset() {
    waterTaps = 0
    starTime = -Infinity
    splashes.length = burst.length = 0
    caught.clear()
    timers.forEach(timer => clearTimeout(timer))
    timers.clear()
  }
  return { beginFrame, drop, paint, reset }
}
