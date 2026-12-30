import { cue } from './sound.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n))

// Work in artwork pixels. The same positions drive both sides of a theme fade.
function surface(layers, width, height, draw) {
  for (const canvas of [layers.day, layers.night]) {
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    const pen = canvas.getContext('2d')
    pen.imageSmoothingEnabled = false
    pen.clearRect(0, 0, width, height)
    draw((x, y, w, h, color) => {
      pen.fillStyle = color
      pen.fillRect(Math.round(x), Math.round(y), w, h)
    }, canvas === layers.night, pen)
  }
}

function spring() {
  return { position: 0, speed: 0, target: 0 }
}

function step(body, dt, stiffness, drag) {
  if (body.held) return false
  const distance = body.target - body.position
  if (reduced.matches || (Math.abs(distance) < .001 && Math.abs(body.speed) < .01)) {
    body.position = body.target
    body.speed = 0
    return false
  }
  body.speed += (distance * stiffness - body.speed * drag) * dt
  body.position += body.speed * dt
  return true
}

// Capture on the handle so a throw outside the room still releases cleanly.
// A tap or keyboard activation travels to the opposite stop.
function handle(button, body, axis, travel, animate, onGrab) {
  let drag, moved
  const quilt = button.id === 'blanket'
  const stops = button.id === 'blind' ? 2 : 1
  const settle = value => {
    body.held = false
    body.target = value
    button.setAttribute('aria-pressed', value > 0 && value < 1 ? 'mixed' : String(!!value))
    animate()
  }
  const toggle = () => {
    cue('leaves')
    settle(body.target >= .5 ? 0 : 1)
  }
  button.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return
    button.setPointerCapture(event.pointerId)
    moved = false
    onGrab?.(event)
    drag = { id: event.pointerId, start: event[axis], origin: body.position, range: travel(),
      previous: body.position, rest: body.target, time: event.timeStamp, speed: 0 }
  }
  button.onpointermove = event => {
    if (drag?.id !== event.pointerId) return
    const delta = event[axis] - drag.start
    const change = delta / drag.range
    if (!moved && Math.abs(change * drag.range) < 3) return
    if (!moved) cue('leaves')
    moved = true
    const value = drag.origin + change
    const elapsed = Math.max(8, event.timeStamp - drag.time)
    drag.speed = clamp((value - drag.previous) * 1000 / elapsed, -4, 4)
    drag.time = event.timeStamp
    drag.previous = value
    body.held = true
    body.position = body.target = clamp(value)
    body.speed = drag.speed
    animate()
  }
  button.onpointerup = event => {
    if (drag?.id !== event.pointerId) return
    if (moved) {
      const speed = event.timeStamp - drag.time < 90 ? drag.speed : 0
      body.speed = speed * .55
      if (quilt) {
        // Keep intermediate folds where released, with a short coast on flicks.
        const end = reduced.matches ? body.position : clamp(body.position + speed * .018)
        settle(end < .05 ? 0 : end > .95 ? 1 : end)
      } else {
        const projected = clamp(body.target + speed * .085)
        settle(Math.round(projected * stops) / stops)
      }
    } else toggle()
    drag = null
  }
  button.onlostpointercapture = () => {
    if (drag) settle(drag.rest)
    drag = null
  }
  // Pointer releases already activated the handle. Keep keyboard/AT clicks.
  button.onclick = event => { if (!event.detail) toggle() }
  button.onkeydown = event => {
    const arrows = axis === 'clientY' ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight']
    const direction = quilt && ['ArrowUp', 'ArrowDown'].includes(event.key)
      ? Number(event.key === 'ArrowDown') : arrows.indexOf(event.key)
    if (direction < 0 || drag) return
    event.preventDefault()
    const value = clamp(body.target + (direction ? 1 : -1) * Math.sign(travel()) / stops)
    if (value !== body.target) {
      cue('leaves')
      settle(value)
    }
  }
}

function drawBlind(rect, night, width, height, end, sway) {
  const [edge, wood, light, cord] = night
    ? ['#211e38', '#553648', '#936052', '#e6ad69']
    : ['#573342', '#b76a45', '#e39e63', '#ffe3a0']
  // The same stack of slats unfolds between the headrail and the pull.
  const count = Math.ceil(height / 5)
  rect(0, 0, width, end, wood)
  for (let i = 0; i < count; i++) {
    const y = end - Math.ceil((height - 4) * (count - i) / count)
    if (y < 0) continue
    rect(0, y, width, 1, light)
    rect(0, y - 1, width, 1, edge)
  }
  rect(0, 0, width, 1, edge)
  rect(0, 2, width, 1, light)
  rect(0, 4, width, 1, edge)
  for (const x of [20, width - 21]) rect(x, 0, 1, end, edge)
  rect(0, end, width, 4, edge)
  rect(0, end + 1, width, 2, light)
  // A brass loop swings underneath the rail.
  const x = Math.round(width * .68)
  const length = Math.min(height - end - 6, 17)
  for (let i = 0; i < length; i++) {
    const dx = Math.round(sway * i / length)
    rect(x + dx, end + 3 + i, 2, edge)
    rect(x + dx, end + 3 + i, 1, cord)
  }
  const loop = end + length + 1
  rect(x + sway - 2, loop, 6, 5, edge)
  rect(x + sway - 1, loop + 1, 4, 3, cord)
  rect(x + sway, loop + 1, 2, 2, wood)
}

// The three room compositions have matching day/night silhouettes. Sample
// the same inline images as the CSS, in their original pixel grid.
async function clothTextures(room, win, cover, height) {
  const images = ['::before', '::after'].map(layer => {
    const image = new Image()
    image.src = getComputedStyle(room, layer).backgroundImage.slice(5, -2)
    return image
  })
  const style = getComputedStyle(room)
  const offset = (Number(style.getPropertyValue('--bleed')) - Number(style.getPropertyValue('--width'))) / 2
  const left = offset + Number(win.getPropertyValue('--x')) - 11
  const top = Number(win.getPropertyValue('--y')) - 6
  const width = Number(win.getPropertyValue('--w')) + 22
  const bedX = offset + Number(cover.getPropertyValue('--x'))
  const bedY = Number(cover.getPropertyValue('--y'))
  await Promise.all(images.map(image => image.decode()))
  // Trace the gold piping on the left panel. Its right counterpart is
  // mirrored, with a vine over it, so use the same outline for both.
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height + 12
  const pen = canvas.getContext('2d')
  pen.drawImage(images[0], -left, -top)
  const pixels = pen.getImageData(0, 0, width, canvas.height).data
  const lengths = []
  for (let y = 0; y < canvas.height; y++) {
    let x = 29
    while (x > 10) {
      const i = 4 * (width * y + x)
      if (pixels[i] === 255 && pixels[i + 1] === 216 && pixels[i + 2] === 141) break
      x--
    }
    lengths.push(x > 10 ? x + 1 : Math.min(12, lengths[y - 1] || 12))
  }
  // Extract the foreground from the daytime palette so night uses exactly
  // the same leaf edges. The wide artwork cuts the left sprig off at the
  // rod, so continue it with the matching sprig from the opposite corner.
  const ivy = images.map(image => {
    const leaves = document.createElement('canvas')
    leaves.width = width
    leaves.height = 22
    const ctx = leaves.getContext('2d')
    for (let y = 0; y < leaves.height; y++) {
      for (let x = 0; x < 20; x++) {
        const right = width - 1 - x
        for (const dest of [x, right]) {
          const src = height === 95 ? right : dest
          const i = 4 * (width * y + src)
          if (pixels[i + 1] > pixels[i]) {
            ctx.drawImage(image, left + src, top + y, 1, 1, dest, y, 1, 1)
          }
        }
      }
    }
    return leaves
  })

  // Stretch a continuous strip, keeping the same six pleats throughout
  // the slide. Rounding each pleat individually made the highlights jump.
  const cloth = images.map(image => {
    const strip = document.createElement('canvas')
    strip.width = 48
    strip.height = 1
    const ctx = strip.getContext('2d')
    const x = left + (height === 76 ? 18 : 17)
    const y = top + (height === 86 ? 4 : 0)
    for (let i = 0; i < strip.width; i += 8) ctx.drawImage(image, x, y, 8, 1, i, 0, 8, 1)
    return strip
  })
  return { images, ivy, cloth, lengths, bedX, bedY }
}

// Third-pixel horizontal steps allow slow movement without blurring the art.
const resolution = 3

function drawCurtain(pen, art, night, side, fold) {
  const reach = clamp(fold.position)
  if (!reach) return
  const strip = art.cloth[Number(night)]
  const width = pen.canvas.width
  pen.save()
  if (side) {
    pen.translate(width, 0)
    pen.scale(-1, 1)
  }
  pen.globalAlpha = Math.min(1, reach * 14)
  const height = art.lengths.length
  for (let y = 0; y < height; y++) {
    const t = y / height
    const distance = Math.abs(t - (fold.grip ?? .5))
    const progress = clamp(reach + (fold.trail.position - reach) * distance * .55)
    const rest = art.lengths[y] * resolution
    const edge = Math.round(rest + (width / 2 - rest) * progress) - resolution
    const curve = Math.round(Math.sin(t * Math.PI) * 1.5 * resolution)
    if (y >= height - 2) {
      for (let i = 0; i < 6; i += 2) {
        const x = Math.round(i * edge / 6)
        pen.drawImage(strip, i * 8, 0, 8, 1, x, y, Math.round(edge / 6), 1)
      }
    } else {
      pen.drawImage(strip, -curve, y, edge + curve, 1)
    }
    if (y === height - 6 || y === 3) {
      pen.fillStyle = '#783d5538'
      pen.fillRect(0, y, edge, 1)
    }
    pen.fillStyle = night ? '#ffbc72' : '#ffd88d'
    pen.fillRect(edge, y, resolution, 1)
  }
  pen.restore()
}

// Turn the right cuff back across the bed. The returning layer uses the
// same stripes in reverse order, with a rounded rise over the sleeping cat.
const cuff = 9
function smooth(t) {
  t = clamp(t)
  return t * t * (3 - 2 * t)
}

function drawBlanket(pen, art, night, width, cat, pull, lag) {
  if (!pull) return
  const { images, bedX, bedY } = art
  const image = images[Number(night)]
  const scale = resolution
  const edge = width - cuff - pull
  const turn = smooth(pull / cuff)
  const first = Math.round(edge * scale)
  // Reveal the mattress and frame behind the lifted hem.
  pen.drawImage(image, bedX + width + 1, bedY + 6, 1, 31,
    first, 42 * scale, pen.canvas.width - first, 31 * scale)
  for (let i = first; i < width * scale; i++) {
    const x = i / scale
    const distance = (i - first) / scale
    const dome = 1 - smooth((Math.abs(x - cat - 13) - 10) / 16)
    const rise = turn * smooth(distance / 8)
    const lift = rise * (3 + 12 * dome)
    const hem = rise * (7 + 3 * dome + lag * .3)
    const top = Math.round((35 - lift) * scale)
    const bottom = Math.round((66 - hem) * scale)
    const src = bedX + width - 1 - Math.floor(distance)
    const trim = distance < cuff
    const start = trim ? -1 : 6
    pen.drawImage(image, src, bedY + start, 1, 30 - start, i, top, 1, bottom - top)
    pen.drawImage(image, src, bedY + 30, 1, 7, i, bottom, 1, 7 * scale)
  }
}

const face = [
  'x         x',
  'xox     xox',
  'xporxxxxopx',
  'xoorororooox',
  'xoooooooooox',
  'xoxxooooxxox',
  'xowwoooowwox',
  'xppwwwwwwppx',
  ' xwwwrwwwwx',
  '  xwwwwwwx',
  '   xxxxxxx'
]
const heart = [' rr rr ', 'rprrrrr', 'rrrrrrr', ' rrrrr ', '  rrr  ', '   r   ']

function pet(rect, night, x, age) {
  const colors = night
    ? { x: '#412636', o: '#c47c34', p: '#ffac8a', w: '#ffda9c', r: '#b3513d' }
    : { x: '#773d30', o: '#fa9c35', p: '#ffac85', w: '#ffe8a6', r: '#ac4a2d' }
  function sprite(rows, left, top, palette) {
    rows.forEach((row, y) => {
      for (let i = 0; i < row.length; i++) {
        if (palette[row[i]]) rect(left + i, top + y, 1, 1, palette[row[i]])
      }
    })
  }
  const still = reduced.matches
  const lift = still ? 3 : Math.round(clamp(Math.min(age / .14, (1.9 - age) / .3)) * 4)
  // A curled tail flicks, then the ears settle back into the sleeping pose.
  if (!still) {
    for (let i = 0; i < 12; i++) {
      const angle = i * .23 + Math.sin(age * 10) * .35
      rect(x + 3 - 8 * Math.sin(angle), 32 - lift * (1 - Math.cos(angle)), 3, 3,
        i > 9 ? colors.w : i % 5 === 0 ? colors.r : colors.o)
    }
  }
  // Cover the sleeping face with the chest as the head lifts.
  rect(x + 15, 30, 11, 4, colors.o)
  rect(x + 17, 31, 8, 4, colors.w)
  sprite(face, x + 14, 24 - lift, colors)
  const rise = still ? 0 : Math.round(age * 7)
  sprite(heart, x + 19 + (still ? 0 : Math.sin(age * 5)), 13 - rise, { r: '#e54c59', p: '#ffd4a4' })
}

export function initRoomItems(themeCanvas) {
  const room = document.querySelector('.bedroom')
  const windowFrame = room.querySelector('.drapes')
  const bed = room.querySelector('.bed')
  const blind = themeCanvas(room.querySelector('.shade'))
  const curtains = themeCanvas(windowFrame.querySelector('canvas'))
  const quilt = themeCanvas(bed.querySelector('canvas'))
  const handles = [...room.querySelectorAll('.curtain')]
  const rail = spring(), swing = spring(), blanket = spring()
  const folds = handles.map(() => ({ ...spring(), trail: spring() }))
  const foldEdge = spring(), hem = spring()
  let width, height, bedWidth, cat, petTime = -Infinity
  let frame, last, lastDrape, art
  const pull = room.querySelector('#blind')

  function paint(now) {
    const age = (now - petTime) / 1000
    bed.classList.toggle('pet', age < 1.9)
    if (!art) return
    const end = 5 + Math.round(clamp(rail.position) * (height - 9))
    surface(blind, width, height, (pixel, night, pen) => {
      pen.save()
      pen.clip(art.opening)
      drawBlind(pixel, night, width, height, end, swing.position)
      pen.restore()
    })
    pull.style.top = 'calc(' + Math.min(height - 27, end - 4) + ' * var(--u))'
    // Skip the pleats entirely during a tail flick or a tug on the quilt.
    const drape = [width, ...folds.flatMap(fold => [fold.position, fold.trail.position])].join()
    if (drape !== lastDrape) {
      lastDrape = drape
      surface(curtains, (width + 22) * resolution, height + 12, (_, night, pen) => {
        folds.forEach((fold, i) => drawCurtain(pen, art, night, i, fold))
        const leaves = art.ivy[Number(night)]
        pen.drawImage(leaves, 0, 0, pen.canvas.width, leaves.height)
      })
      handles.forEach((button, i) => {
        const reach = 14 + clamp(folds[i].position) * (width / 2 - 14)
        button.style.width = 'calc(' + (11 + reach) + ' * var(--u))'
      })
    }
    const pullX = clamp(foldEdge.position) * (bedWidth - cuff)
    const lag = clamp((foldEdge.position - hem.position) * bedWidth, -10, 10)
    const covered = bedWidth - pullX <= cat + 27
    catButton.hidden = covered
    bed.classList.toggle('covered', covered)
    bed.style.setProperty('--lift', 'calc(' + (covered ? 16 : 1) + ' * var(--u))')
    surface(quilt, (bedWidth + 1) * resolution, 84 * resolution, (pixel, night, pen) => {
      pen.save()
      pen.scale(resolution, resolution)
      if (!covered && age < 1.9) pet(pixel, night, cat, age)
      pen.restore()
      drawBlanket(pen, art, night, bedWidth, cat, pullX, lag)
    })
  }

  function simulate(dt) {
    let moving = step(rail, dt, 350, 25)
    swing.target = clamp(rail.speed, -4, 4)
    if (step(swing, dt, 95, 6)) moving = true
    for (const fold of folds) {
      if (step(fold, dt, 155, 22)) moving = true
      fold.trail.target = fold.position
      if (step(fold.trail, dt, 320, 30)) moving = true
    }
    if (step(blanket, dt, 190, 26)) moving = true
    // Filter gaps between pointer events, then let the heavier hem catch up.
    foldEdge.target = blanket.position
    if (step(foldEdge, dt, 1600, 70)) moving = true
    hem.target = foldEdge.position
    if (step(hem, dt, 240, 24)) moving = true
    return moving
  }

  function tick(now) {
    frame = null
    let elapsed = clamp((now - last) / 1000, .001, .05)
    last = now
    let moving
    // Small integration steps keep the fabric stable on slower displays.
    while (elapsed > 0) {
      const dt = Math.min(elapsed, 1 / 120)
      moving = simulate(dt)
      elapsed -= dt
    }
    paint(now)
    if (moving || (!reduced.matches && now - petTime < 1900)) frame = requestAnimationFrame(tick)
  }
  function animate() {
    if (frame) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  handle(pull, rail, 'clientY', () => windowFrame.getBoundingClientRect().height * (height - 9) / height, animate)
  handles.forEach((button, i) => handle(button, folds[i], 'clientX', () => {
    const row = Math.floor((folds[i].grip ?? .5) * (height + 12))
    const distance = width / 2 + 11 - (art?.lengths[row] ?? 12)
    return (i ? -1 : 1) * distance * windowFrame.getBoundingClientRect().width / width
  }, animate, event => {
      const box = button.getBoundingClientRect()
      folds[i].grip = (event.clientY - box.top) / box.height
    }))
  handle(room.querySelector('#blanket'), blanket, 'clientX',
    () => -bed.getBoundingClientRect().width * (bedWidth - cuff) / bedWidth, animate)
  let sleep
  const catButton = room.querySelector('#pet-cat')
  function wakeCat() {
    cue('pet')
    petTime = performance.now()
    clearTimeout(sleep)
    sleep = setTimeout(animate, 1950)
    animate()
  }
  // Browsers can suppress the next synthetic click immediately after a drag.
  catButton.onpointerup = event => {
    if (event.isPrimary && event.button === 0 && event.pointerType === 'touch') wakeCat()
  }
  catButton.onclick = event => {
    if (event.pointerType !== 'touch') wakeCat()
  }
  reduced.addEventListener('change', animate)
  new ResizeObserver(async () => {
    const win = getComputedStyle(windowFrame)
    const cover = getComputedStyle(bed)
    const next = Number(win.getPropertyValue('--w'))
    if (!room.offsetWidth || next === width) return
    width = next
    height = Number(win.getPropertyValue('--h'))
    bedWidth = Number(cover.getPropertyValue('--w'))
    cat = Number(cover.getPropertyValue('--cat'))
    art = null
    lastDrape = null
    const textures = await clothTextures(room, win, cover, height)
    if (width !== next) return
    art = textures
    art.opening = new Path2D()
    for (let y = 0; y < height; y++) {
      const margin = Math.max(0, art.lengths[y + 6] - 11)
      art.opening.rect(margin, y, width - 2 * margin, 1)
    }
    paint(performance.now())
  }).observe(room)
}
