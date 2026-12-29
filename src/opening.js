export function initOpening() {
  const root = document.documentElement
  if (!root.classList.contains('opening')) return

  const mark = document.querySelector('.opening-mark')
  const coin = document.querySelector('.coin')
  const events = new AbortController()
  const { signal } = events
  let frame, fallback
  function finish() {
    events.abort()
    cancelAnimationFrame(frame)
    clearTimeout(fallback)
    root.classList.remove('opening', 'playing')
    mark.style.removeProperty('--dx')
    mark.style.removeProperty('--dy')
  }

  // Measure again after the serif font loads, while the letter is still centered.
  function align() {
    if (signal.aborted) return
    const rect = coin.getBoundingClientRect()
    mark.style.setProperty('--dx', rect.x + rect.width / 2 - innerWidth / 2 + 'px')
    mark.style.setProperty('--dy', rect.y + rect.height / 2 - innerHeight / 2 + 'px')
  }
  // A cold renderer can spend several frames rasterizing its first layers.
  // Keep the outline in place until we have a short run of steady frames.
  const started = performance.now()
  let last = started
  let stableSince = started
  function start(now) {
    if (!root.classList.contains('opening')) return finish()
    if (now - last > 36) stableSince = now
    last = now
    if (now - stableSince < 85 && now - started < 1200) {
      frame = requestAnimationFrame(start)
      return
    }
    align()
    root.classList.add('playing')
    fallback = setTimeout(finish, 2600)
  }
  frame = requestAnimationFrame(start)
  document.fonts.ready.then(align)
  for (const name of ['pointerdown', 'keydown', 'wheel', 'popstate', 'pagehide', 'click']) {
    window.addEventListener(name, finish, { signal, capture: true, passive: true })
  }
  window.addEventListener('resize', align, { signal })
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', finish, { signal })
  document.querySelector('footer').addEventListener('animationend', event => {
    if (event.animationName === 'opening-reveal') finish()
  }, { signal })
}
