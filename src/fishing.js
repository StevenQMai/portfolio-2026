// Keep the fishing clock inside the dialog. No timers run after it closes.
const lake = document.querySelector('#fishing')
const button = lake.querySelector('#cast')
const status = lake.querySelector('#fish-status')
const score = lake.querySelector('#fish-score')
const pen = lake.querySelector('canvas').getContext('2d')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const fish = [['bluegill', '#7bc4b1'], ['bass', '#b6cd78'], ['goldfish', '#ffab58']]
let phase, caught, species, timer, frame

function paint(time = 0) {
  const night = document.documentElement.dataset.theme === 'dark'
  const t = reduced.matches ? 0 : time / 1000
  const rect = (x, y, w, h, color) => {
    pen.fillStyle = color
    pen.fillRect(Math.round(x), Math.round(y), w, h)
  }
  const sky = night ? '#252844' : '#ffd5aa'
  const glow = night ? '#fff3cc' : '#ff9550'
  rect(0, 0, 160, 66, sky)
  for (let i = -7; i <= 7; i++) {
    const radius = Math.round(Math.sqrt(52 - i * i))
    rect(115 - radius, 13 + i, radius * 2, 1, glow)
  }
  for (let x = 0; x < 160; x++) {
    const height = 5 + Math.sin(x * .092) * 3 + Math.cos(x * .29) * 1.5
    rect(x, 26 - height, 1, 14, night ? '#494971' : '#bd9690')
    rect(x, 26 - Math.abs(Math.cos(x * .036)) * 6 - x % 3, 1, 14, night ? '#131e30' : '#586b60')
  }
  rect(0, 26, 160, 40, night ? '#183047' : '#48787c')
  rect(0, 27, 160, 1, night ? '#536788' : '#94bab0')
  for (let i = 0; i < 46; i++) {
    const x = i * 47 % 159
    rect(x + 2 * Math.sin(t + i), 29 + i * 23 % 37, 2 + i % 7, 1,
      Math.abs(x - 115) < 10 ? glow : '#c2e3d652')
  }
  // Pier and fishing rod
  for (const x of [2, 13, 24]) rect(x, 43, 3, 15, '#352c36')
  rect(0, 41, 29, 5, '#573637')
  rect(0, 40, 29, 2, '#d49868')
  for (let i = 0; i < 54; i++) rect(21 + i, 40 - i + i * i * .008, 2, 2, night ? '#d39564' : '#422d32')
  const bite = phase === 'bite'
  const landed = phase === 'caught' || phase === 'done'
  const y = landed ? 24 : bite ? 52 : 39 + Math.sin(t * 3)
  rect(75, 11, 1, y - 11, '#fff1d4')
  rect(73, y - 2, 5, 3, '#fff6d6')
  rect(73, y + 1, 5, 3, '#fb582f')
  if (bite) {
    rect(74, 29, 2, 7, '#ffdd72')
    rect(74, 38, 2, 2, '#ffdd72')
    rect(65, 45, 21, 1, '#fff1c9')
    rect(69, 47, 13, 1, '#fff1c9')
  }
  if (landed || bite) {
    const color = fish[species][1]
    rect(72, y + 5, 13, 5, color)
    rect(75, y + 4, 8, 7, color)
    rect(85, y + 6, 3, 3, color)
    rect(88, y + 4, 2, 7, color)
    rect(74, y + 6, 2, 2, '#302533')
    rect(76, y + 9, 6, 1, '#fff3cc')
  }
  if (!reduced.matches && lake.open) frame = requestAnimationFrame(paint)
}

function show(next, message, label) {
  phase = next
  status.textContent = message
  score.textContent = caught + ' / 3 caught'
  button.textContent = label
  cancelAnimationFrame(frame)
  paint()
}

function reset() {
  caught = 0
  show('ready', 'Wait for the bobber to dip, then reel in.', 'Cast line')
}

button.addEventListener('click', () => {
  clearTimeout(timer)
  if (phase === 'done') return reset()
  if (phase === 'waiting') return show('miss', 'A little early. Wait for a bite.', 'Cast again')
  if (phase === 'bite') {
    caught++
    if (caught === 3) return show('done', 'Three caught and released. Nice fishing!', 'Play again')
    return show('caught', 'You caught a ' + fish[species][0] + '!', 'Cast again')
  }
  species = Math.floor(Math.random() * fish.length)
  show('waiting', 'Waiting for a bite…', 'Reel in')
  timer = setTimeout(() => {
    show('bite', 'A bite! Reel in now!', 'Reel in')
    if (!reduced.matches) timer = setTimeout(() => {
      show('miss', 'It got away.', 'Cast again')
    }, 2400)
  }, 1100 + Math.random() * 2400)
})

lake.addEventListener('close', () => {
  clearTimeout(timer)
  cancelAnimationFrame(frame)
})

export function fishAtLake() {
  lake.showModal()
  reset()
  button.focus()
}
