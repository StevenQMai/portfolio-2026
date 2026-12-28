import { notify } from './details.js'

const stage = document.querySelector('#photos')
const clearButton = document.querySelector('#clear-pics')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const photos = new Map()
let generation = 0
let simulation

// Limit the physics world to the area above the navigation. DOM images provide
// native alt text, keyboard access and crisp rendering at any device pixel ratio.
function createSimulation({ Engine, Bodies, Body, Composite, Sleeping }) {
  const engine = Engine.create({ enableSleeping: true })
  const footer = document.querySelector('footer')
  let width, height, walls, frame, lastUpdate
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max))

  function measure() {
    width = document.documentElement.clientWidth
    height = Math.max(120, innerHeight - footer.offsetHeight)
    if (walls) Composite.remove(engine.world, walls)
    const fixed = { isStatic: true }
    walls = [
      Bodies.rectangle(width / 2, height + 25, width * 3, 50, fixed),
      Bodies.rectangle(-25, height / 2, 50, height + 1200, fixed),
      Bodies.rectangle(width + 25, height / 2, 50, height + 1200, fixed)
    ]
    Composite.add(engine.world, walls)
    for (const [el, body] of photos) {
      const scale = size(el) / Math.max(el.offsetWidth, el.offsetHeight)
      el.style.setProperty('--cap', size(el) + 'px')
      Body.scale(body, scale, scale)
      place(body, body.position.x, body.position.y)
    }
    if (photos.size) wake()
  }

  function size(image) {
    return Math.min(260, width * .5, height * .52, Math.max(image.naturalWidth, image.naturalHeight))
  }

  function place(body, x, y) {
    const w = (body.bounds.max.x - body.bounds.min.x) / 2
    const h = (body.bounds.max.y - body.bounds.min.y) / 2
    Body.setPosition(body, { x: clamp(x, w, width - w), y: clamp(y, h, height - h) })
    Sleeping.set(body, false)
  }

  function render(el, body) {
    el.style.transform = 'translate(' + body.position.x + 'px,' + body.position.y + 'px) translate(-50%, -50%) rotate(' + body.angle + 'rad)'
  }

  function step(now) {
    frame = null
    if (!photos.size || document.hidden) return
    if (!reduced.matches) {
      Engine.update(engine, Math.min(1000 / 60, now - lastUpdate || 1000 / 60))
      lastUpdate = now
    }
    let awake = false
    for (const [el, body] of photos) {
      render(el, body)
      if (!body.isSleeping && !body.isStatic) awake = true
    }
    if (awake && !reduced.matches) wake()
  }

  function wake() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(step)
  }

  function add(image) {
    if (!photos.size) measure()
    const cap = size(image)
    image.style.setProperty('--cap', cap + 'px')
    image.draggable = false
    image.tabIndex = 0
    image.title = 'Drag or use arrow keys to move. Press Escape to clear photos.'
    stage.append(image)
    const w = image.offsetWidth, h = image.offsetHeight
    const x = w / 2 + Math.random() * (width - w)
    const body = Bodies.rectangle(x, reduced.matches ? height / 2 : -h / 2 - 12, w, h, {
      restitution: .35, friction: .4, frictionAir: .015, density: .002,
      angle: (Math.random() - .5) * .6
    })
    photos.set(image, body)
    Composite.add(engine.world, body)
    render(image, body)
    wake()

    let grab
    image.addEventListener('pointerdown', event => {
      if (!event.isPrimary) return
      image.setPointerCapture(event.pointerId)
      grab = { x: event.clientX - body.position.x, y: event.clientY - body.position.y }
      Body.setStatic(body, true)
      image.style.zIndex = '1'
    })
    image.addEventListener('pointermove', event => {
      if (!grab || !image.hasPointerCapture(event.pointerId)) return
      place(body, event.clientX - grab.x, event.clientY - grab.y)
      render(image, body)
      wake()
    })
    image.addEventListener('lostpointercapture', () => {
      grab = null
      image.style.zIndex = ''
      Body.setStatic(body, false)
      Sleeping.set(body, false)
      wake()
    })
    image.addEventListener('keydown', event => {
      const delta = { ArrowUp: [0,-24], ArrowDown: [0,24], ArrowLeft: [-24,0], ArrowRight: [24,0] }[event.key]
      if (!delta) return
      event.preventDefault()
      place(body, body.position.x + delta[0], body.position.y + delta[1])
      wake()
    })
    clearButton.hidden = false
  }

  function clear() {
    for (const body of photos.values()) Composite.remove(engine.world, body)
    photos.clear()
    stage.replaceChildren()
    clearButton.hidden = true
    cancelAnimationFrame(frame)
    frame = null
    Engine.clear(engine)
  }

  window.addEventListener('resize', measure)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame)
      frame = null
    } else if (photos.size) wake()
  })
  reduced.addEventListener('change', measure)
  return { add, clear }
}

export function initPhotos() {
  let lastButton
  async function drop(button) {
    const request = generation
    lastButton = button
    button.setAttribute('aria-busy', 'true')
    const image = new Image()
    image.alt = button.querySelector('img').alt
    image.src = '/assets/pics/' + button.dataset.file
    try {
      const [{ default: matter }] = await Promise.all([import('matter-js'), image.decode()])
      if (request !== generation) return false
      simulation ??= createSimulation(matter)
      simulation.add(image)
      return true
    } catch {
      notify('Couldn’t load that photo. Please try again.')
      return false
    } finally {
      button.removeAttribute('aria-busy')
    }
  }
  function clear() {
    generation++
    simulation?.clear()
  }
  function dismiss() {
    clear()
    lastButton?.focus({ preventScroll: true })
  }
  for (const button of document.querySelectorAll('.gallery button')) {
    button.addEventListener('click', () => drop(button))
  }
  clearButton.addEventListener('click', dismiss)
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && photos.size && !document.querySelector('dialog[open]')) dismiss()
  })
  return { drop, clear }
}
