import { clamp, ring, plan, tipAt, drawRopes } from './ink-motion.js'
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
    items.push({
      el, name: 'ink-piece-' + i, x, y, width: text.width || box.width, height: box.height,
      hx: (text.width || box.width) / 2, hy: box.height / 2,
      pivot: (x + cx - box.left) / box.width * 100 + '% 50%'
    })

  }
  // Spread the grabs across the visible page, including the navigation cat.
  const limit = innerWidth < 600 ? 5 : 6
  if (items.length <= limit) return items
  return Array.from({ length: limit }, (_, i) => items[Math.round(i * (items.length - 1) / (limit - 1))])
}

function lift(item, duration, dark, clock) {
  const frames = []
  const span = dark ? item.te - item.th : item.th - item.t0
  const tip = [0, 0]
  for (let i = 0; i <= 30; i++) {
    const t = i / 30
    tipAt(clock, item, item.th + (dark ? t : -t) * span, tip)
    const dx = tip[0] - item.x, dy = tip[1] - item.y
    const progress = dark ? clamp((item.th + t * span - item.tr) / (item.te - item.tr)) ** 1.7 : 1 - (1 - t) ** 1.5
    const tilt = item.spin * (sin(t * PI) * 13 + progress * 42)
    frames.push({
      transformOrigin: item.pivot,
      transform: `translate(${dx}px,${dy}px) rotate(${tilt}deg) scale(${1 - progress * .92})`,
      opacity: clamp((1 - t) * 4)
    })
  }
  return document.documentElement.animate(frames, {
    pseudoElement: '::view-transition-image-pair(' + item.name + ')',
    duration: span * duration,
    delay: (dark ? item.th : item.t0) * duration,
    direction: dark ? 'normal' : 'reverse', fill: 'both'
  })
}

function shake(duration, items) {
  const strength = innerWidth < 600 ? 2 : 4
  // Each strike and tear sends a short damped impulse through the camera.
  const impacts = Array.from({ length: 61 }, (_, i) => {
    const t = i / 60
    let x = 0, y = 0
    for (const item of items) {
      const kick = ring(t - item.th, .032, 144) - ring(t - item.tr, .041, 108)
      x += kick * Math.cos(item.a)
      y += kick * Math.sin(item.a)
    }
    return [t, Math.tanh(x), Math.tanh(y)]
  })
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
  const canvas = document.createElement('canvas')
  canvas.className = 'ink-tendrils'
  canvas.setAttribute('aria-hidden', 'true')
  const width = innerWidth, height = innerHeight
  const unit = clamp(Math.min(height, width * 1.25) / 900, .55, 1.35)
  const clock = { T: 0, sec: 0, unit, ox: 0, oy: 0 }
  const items = plan(targets(cx, cy), unit)
  const pixel = Math.max(2, Math.ceil(Math.max(width, height) / 420))
  canvas.width = Math.ceil(width / pixel)
  canvas.height = Math.ceil(height / pixel)
  const ctx = canvas.getContext('2d')
  ctx.scale(canvas.width / width, canvas.height / height)
  ctx.translate(cx, cy)
  const lastPull = Math.max(0, ...items.map(item => item.te))
  let cleared = false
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
      animations.push(...shake(duration, items))
      for (const item of items) animations.push(lift(item, duration, dark, clock))
      // Use the same timeline as the canvas, including on a slow first frame.
      for (const animation of animations) animation.startTime = document.timeline.currentTime
    },
    paint(phase, seconds) {
      if (cleared) return
      cleared = phase >= lastPull
      ctx.clearRect(-cx, -cy, width, height)
      drawRopes(ctx, items, clock, phase, seconds)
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
