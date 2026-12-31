import { cameraTransition } from './viewfinder.js'
import { setScene } from './student.js'
import { cue } from './sound.js'

const nav = document.querySelector('nav')
const cat = nav.querySelector('.cat')
const more = document.querySelector('#more')
const extras = document.querySelector('#extras')
const compact = matchMedia('(max-width: 46rem)')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const pages = [...document.querySelectorAll('main > section')]
const links = [...nav.querySelectorAll('a')]
let travel

function closeMore() {
  more.setAttribute('aria-expanded', 'false')
}

function seatCat(walk = false) {
  const active = nav.querySelector('[aria-current]')
  cat.hidden = !active
  if (!active) {
    travel?.cancel()
    travel = null
    cat.classList.remove('walking')
    return
  }
  const target = compact.matches && extras.contains(active) ? more : active
  const x = target.offsetLeft + target.offsetWidth / 2
  if (travel && !reduced.matches && cat.style.left === x + 'px') return
  const start = parseFloat(getComputedStyle(cat).left)
  const distance = x - start
  const moving = (walk || !!travel) && !reduced.matches && Math.abs(distance) > 1
  travel?.cancel()
  travel = null
  cat.style.left = x + 'px'
  cat.classList.toggle('walking', moving)
  if (moving) {
    cat.classList.toggle('left', distance < 0)
    const duration = Math.min(1100, 280 + Math.abs(distance) * 1.65)
    const motion = cat.animate([{ left: start + 'px' }, { left: x + 'px' }], { duration })
    travel = motion
    motion.onfinish = () => {
      if (travel !== motion) return
      travel = null
      cat.classList.remove('walking')
    }
  }
}

function showPage(push = false, initial = false) {
  const path = location.pathname.replace(/\/(index\.html)?$/, '') || '/'
  const link = links.find(a => a.pathname === path)
  const current = link ? (path.slice(1) || 'intro') : 'missing'
  const page = document.getElementById(current)
  const previous = pages.find(section => !section.hidden)
  if (!initial && previous !== page) cue('page')
  const wasPics = previous?.id === 'pics'
  const entering = current === 'pics'
  const changingScene = entering !== wasPics || (initial && entering)
  const outgoing = !initial && changingScene ? previous?.getBoundingClientRect() : null
  setScene(current)
  document.title = current === 'intro' ? 'Steven Mai' : page.querySelector('h1').textContent + ' · Steven Mai'
  for (const section of pages) section.hidden = section !== page
  for (const a of links) {
    if (a === link) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  }
  closeMore()
  const secondary = extras.contains(link || null)
  more.classList.toggle('selected', secondary)
  more.textContent = secondary ? link.textContent : 'more'
  more.setAttribute('aria-label', secondary ? link.textContent + ', more pages' : 'More')
  if (!initial) seatCat(true)
  if (push) scrollTo(0, 0)
  if (changingScene) cameraTransition(page, previous, outgoing)
  if (!initial) {
    page.tabIndex = -1
    page.focus({ preventScroll: true })
    if (!reduced.matches && !changingScene) page.animate([{ opacity: .78 }, { opacity: 1 }], { duration: 150 })
  }
}

function navigate(url) {
  if (location.pathname !== url) history.pushState(null, '', url)
  showPage(true)
}

export function initNavigation() {
  showPage(false, true)
  new ResizeObserver(() => seatCat()).observe(nav)
  document.fonts.ready.then(() => seatCat())
  compact.addEventListener('change', closeMore)
  reduced.addEventListener('change', () => seatCat())
  more.addEventListener('click', () => {
    more.setAttribute('aria-expanded', more.getAttribute('aria-expanded') !== 'true')
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && more.getAttribute('aria-expanded') === 'true') {
      closeMore()
      more.focus()
      event.preventDefault()
    }
  })
  document.addEventListener('focusin', event => {
    if (!extras.contains(event.target) && event.target !== more) closeMore()
  })
  document.addEventListener('click', event => {
    if (!nav.contains(event.target)) closeMore()
    const link = event.target.closest('a')
    if (!link || (!links.some(a => a.pathname === link.pathname) && link.pathname !== '/lost') || link.hash ||
      link.origin !== location.origin || event.ctrlKey || event.metaKey ||
      event.shiftKey || event.altKey || link.target || event.defaultPrevented) return
    event.preventDefault()
    link.closest('dialog')?.close()
    navigate(link.pathname)
  })
  window.addEventListener('popstate', () => showPage())
}
