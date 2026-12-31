const clamp = t => Math.max(0, Math.min(1, t))
const smooth = t => t * t * (3 - 2 * t)
const { sin, PI } = Math

// Only lift small, independent pieces. The room, navigation and surrounding
// text stay in layout, including when the page is scrolled partway down.
const pieces = [
  '.signature', '#clock', '.bio .pixel', '.socials .pixel',
  'section > h1:not(.sr-only)', 'article h2', '.subhead', '.skills dt',
  '.directory dd', '.print', '#room-clock', '#listen', '#shutter', '.cat'
].join(',')

function targets(cx, cy) {
  const items = []
  const footer = document.querySelector('footer').getBoundingClientRect()
  const radius = Math.hypot(innerWidth, innerHeight)
  const range = document.createRange()
  for (const el of document.querySelectorAll(pieces)) {
    if (el.closest('section[hidden]')) continue
    const box = el.getBoundingClientRect()
    if (!box.width || box.top < 0 || box.bottom > innerHeight ||
        (box.bottom > footer.top && !el.closest('footer'))) continue
    // A block heading's actual text can be much shorter than its line box.
    range.selectNodeContents(el)
    const text = range.getBoundingClientRect()
    const x = (text.width ? text.left + text.width / 2 : box.left + box.width / 2) - cx
    const y = box.top + box.height / 2 - cy
    const length = Math.hypot(x, y)
    if (length < 65 || x + cx < 0 || x + cx > innerWidth) continue
    const i = items.length
    const distance = length / radius
    const launch = .7
    const grip = (.105 + distance * .34 + (i * 7 % 5) * .023) * launch
    items.push({
      el, name: 'ink-piece-' + i, x, y, length, grip, width: text.width || box.width, height: box.height,
      reach: grip - (.095 + distance * .17) * launch, pull: .19 + distance * .19,
      bend: (i % 2 ? -1 : 1) * Math.min(85, length * (.08 + (i % 3) * .035)),
      pivot: (x + cx - box.left) / box.width * 100 + '% 50%'
    })
    if (items.length === 10) break
  }
  return items
}

// Shared by the tip of the strand and the piece it carries. A small
// counter-movement puts tension on the strand before it snaps back.
function tug(t) {
  if (t < .15) return -.022 * sin(PI * t / .15)
  return smooth((t - .15) / .85)
}

const extend = t => 1 - (1 - t) ** 2

function lift(item, duration, dark) {
  const frames = []
  for (let i = 0; i <= 24; i++) {
    // Daylight pieces ride the tip out. At night they ride it back.
    const t = i / 24, progress = dark ? tug(t) : 1 - extend(1 - t)
    const dx = -item.x * progress, dy = -item.y * progress
    const tilt = Math.sign(item.bend) * (sin(t * PI) * 13 + progress * 42)
    frames.push({
      transformOrigin: item.pivot,
      transform: `translate(${dx}px,${dy}px) rotate(${tilt}deg) scale(${1 - progress * .92})`,
      opacity: clamp((1 - t) * 4)
    })
  }
  return document.documentElement.animate(frames, {
    pseudoElement: '::view-transition-image-pair(' + item.name + ')',
    duration: (dark ? item.pull : item.grip - item.reach) * duration,
    delay: (dark ? item.grip : item.reach) * duration,
    direction: dark ? 'normal' : 'reverse', fill: 'both'
  })
}

function strand(ctx, item, phase) {
  const { x, y, length, grip, reach, pull, bend } = item
  if (phase <= reach || phase >= grip + pull) return
  const extension = clamp((phase - reach) / (grip - reach))
  const caught = clamp((phase - grip) / pull)
  const span = length * extend(extension) * (1 - tug(caught))
  if (span < 1) return
  const tension = 1 - smooth(clamp((extension + caught - .82) * 2))
  const bow = bend * (.24 + tension) * span / length
  const width = Math.min(1, span / 110) * (6 + Math.abs(bend) * .065)
  ctx.save()
  ctx.rotate(Math.atan2(y, x))
  // Tapered ribbons with a second curl, a steel-blue ridge and split tips.
  function ribbon(start, end, offset, curl, thick, color, tip = 0) {
    ctx.beginPath()
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 32; i++) {
        const t = side < 0 ? i / 32 : 1 - i / 32
        const u = start + (end - start) * t
        const wave = sin(u * PI) * (1 + .36 * sin(10 * u + 15 * phase))
        const arc = bow * wave + curl * t * t + offset * (1 - t)
        const edge = tip * t + thick * (1 - t) * (1 + .28 * sin(23 * u + 20 * phase) + .09 * sin(72 * u))
        ctx.lineTo(span * u, arc + side * edge)
      }
    }
    ctx.fillStyle = color
    ctx.fill()
  }
  const ink = '#0d111e'
  ribbon(0, 1, 0, 0, width, ink, width * extension * .21)
  ribbon(0, .93, -width * .55, 0, width * .15, '#425068')
  ribbon(.24, .82, 0, -bow * .75, width * .42, ink)
  ribbon(.64, 1, 0, bow * .36, width * .4, ink)
  // The fork folds around the object just as the long strand straightens.
  const hook = width * smooth(clamp((extension - .75) * 4))
  for (const side of [-1, 1]) {
    const size = side === -1 ? hook : hook * .72
    ctx.beginPath()
    ctx.moveTo(span, 0)
    ctx.bezierCurveTo(span - size, side * size, span + size, side * size * 2, span + size * 1.6, side * size * .5)
    ctx.quadraticCurveTo(span, side * size * 1.6, span + size * .23, 0)
    ctx.fill()
  }
  ctx.restore()
}

function shake(duration) {
  const strength = innerWidth < 600 ? 2 : 4
  const impacts = [
    [0, 0, 0], [.13, 0, 0], [.15, -1, -.5], [.17, .7, .6], [.2, -.3, 0], [.23, 0, 0],
    [.36, 0, 0], [.39, 1, .6], [.41, -.8, -1], [.43, .5, .5], [.46, -.3, -.2],
    [.5, 0, 0], [.61, 0, 0], [.63, -.6, .5], [.66, .4, -.3], [.7, 0, 0], [1, 0, 0]
  ]
  const frames = impacts.map(([offset, x, y]) => ({
    offset, translate: `${strength * x}px ${strength * y}px`
  }))
  const timing = { duration }
  // Overscan the outgoing snapshot just during impacts to hide its edges.
  const camera = impacts.map(([, x, y], i) => ({
    ...frames[i], scale: 1 + 2.2 * strength * Math.max(Math.abs(x), Math.abs(y)) / Math.min(innerWidth, innerHeight)
  }))
  const animations = [document.documentElement.animate(camera, { ...timing, pseudoElement: '::view-transition' })]
  for (const el of document.querySelectorAll('main > section:not([hidden], #pics), .panorama, nav, #viewer:not([hidden])')) {
    animations.push(el.animate(frames, timing))
  }
  // Keep the full-bleed room inside its clipping frame. Moving #pics itself
  // would resize the mobile layout viewport and abort the transition.
  const bedroom = document.querySelector('#pics:not([hidden]) #room:not([hidden]) .bedroom')
  if (bedroom) {
    animations.push(bedroom.animate(impacts.map(([offset, x, y]) => ({
      offset, transform: `translate(${strength * x}px,${strength * y}px)`
    })), timing))
  }
  return animations
}

export function inkTendrils(cx, cy, dark) {
  const items = targets(cx, cy)
  const canvas = document.createElement('canvas')
  canvas.className = 'ink-tendrils'
  canvas.setAttribute('aria-hidden', 'true')
  const width = innerWidth, height = innerHeight
  const pixel = Math.max(2, Math.ceil(Math.max(width, height) / 600))
  canvas.width = Math.ceil(width / pixel)
  canvas.height = Math.ceil(height / pixel)
  const ctx = canvas.getContext('2d')
  ctx.scale(canvas.width / width, canvas.height / height)
  ctx.translate(cx, cy)
  const animations = []

  // Name only the daylight versions. They can travel independently above
  // the night scene without cloning links or moving any actual hit areas.
  function separate(on) {
    for (const item of items) item.el.style.viewTransitionName = on ? item.name : ''
  }
  separate(dark)
  return {
    items,
    capture() {
      separate(!dark)
      document.body.append(canvas)
    },
    start(duration) {
      animations.push(...shake(duration))
      for (const item of items) animations.push(lift(item, duration, dark))
      // Use the same timeline as the canvas, including on a slow first frame.
      for (const animation of animations) animation.startTime = document.timeline.currentTime
    },
    paint(phase) {
      ctx.clearRect(-cx, -cy, width, height)
      for (const item of items) strand(ctx, item, phase)
    },
    dissolve() {
      // Settle the grabbed pieces without replaying the camera shake.
      const lifts = animations.slice(animations.length - items.length)
      for (const animation of animations) animation.pause()
      for (const animation of animations) animation.currentTime = 0
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const pixels = image.data
      const ash = [], sparks = []
      function scatter(x, y, life) {
        sparks.push({ x: x / pixel, y: y / pixel, life })
      }
      for (let i = 0; i < pixels.length; i += 4) {
        if (!pixels[i + 3]) continue
        const x = i / 4 % canvas.width, y = Math.floor(i / 4 / canvas.width)
        const life = .12 + Math.random() * .38 + y / canvas.height * .22
        ash.push({ i, life, alpha: pixels[i + 3] })
        if (Math.random() < .035) sparks.push({ x, y, life })
      }
      ctx.resetTransform()
      function paint(heat, time) {
        for (const lift of lifts) lift.currentTime = time
        for (const { i, life, alpha } of ash) {
          const glow = clamp((heat - life + .14) / .14)
          if (glow > 0) {
            pixels[i] = 255
            pixels[i + 1] = 142 + glow * 90
            pixels[i + 2] = 66 + glow * 100
          }
          pixels[i + 3] = alpha * (1 - glow)
        }
        ctx.putImageData(image, 0, 0)
        for (const { x, y, life } of sparks) {
          const age = (heat - life) / .28
          if (age <= 0 || age >= 1) continue
          ctx.globalAlpha = (1 - age) * clamp((1 - heat) * 5)
          ctx.fillStyle = age < .4 ? '#fff2ad' : '#f59149'
          ctx.fillRect(Math.round(x + sin(x + age * 4) * 2), Math.round(y - age * 12), 1, 1)
        }
      }
      return { scatter, paint }
    },
    remove() {
      for (const animation of animations) animation.cancel()
      separate(false)
      canvas.remove()
    }
  }
}
