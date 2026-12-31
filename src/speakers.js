import { streamPlaying } from './sound.js'

const speakers = document.querySelector('#listen')
const player = document.querySelector('#room-player')
const slot = player.querySelector('.spotify-slot')
// Keep the order of the linked playlist. A track embed renders its own album art.
const tracks = [
  '5kPCZ0PtjOcvDxUSa5kPiu', // Wild
  '2NfxtzCIrpCmJX5Z2KMdD5', // Myth
  '24bzJwjGBWtGCs7xKIKQsB', // Wildflower
  '5JyJsAZyLTD7W5oWLeB0JK'  // PPP
]
let index = 0
let controller, activeLayer, pending, pinned = false
let hoverTimer, loadTimer, loading = false

function playing(active) {
  if (active === speakers.hasAttribute('data-playing')) return
  speakers.toggleAttribute('data-playing', active)
  streamPlaying(active)
}

function unavailable() {
  clearTimeout(loadTimer)
  loading = false
  pending?.embed?.destroy()
  pending?.layer.remove()
  pending = null
  if (controller) return
  playing(false)
  slot.textContent = 'Player unavailable. Try opening Spotify directly.'
}

function createPlayer(api, nextIndex = index) {
  const layer = document.createElement('div')
  layer.inert = true
  layer.style.opacity = '0'
  const request = { layer }
  pending = request
  const target = document.createElement('div')
  layer.append(target)
  if (!controller) slot.replaceChildren()
  slot.append(layer)
  api.createController(target, { uri: 'spotify:track:' + tracks[nextIndex], width: '100%', height: 80 }, embed => {
    if (pending !== request) return embed.destroy()
    request.embed = embed
    embed.addListener('ready', () => {
      if (pending !== request) return
      clearTimeout(loadTimer)
      pending = null
      const previous = controller
      const outgoing = activeLayer
      controller = embed
      activeLayer = layer
      index = nextIndex
      layer.inert = false
      layer.style.opacity = '1'
      if (previous) {
        previous.pause()
        outgoing.inert = true
        // Leave the old frame fully painted underneath during the dissolve.
        const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220
        const fade = layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing: 'ease-out' })
        fade.onfinish = () => {
          previous.destroy()
          outgoing.remove()
        }
      }
      loading = false
      if (!player.hidden) embed.play()
    })
    let lastPosition = 0
    embed.addListener('playback_update', ({ data }) => {
      if (controller !== embed) return
      if (player.hidden && !data.isPaused) embed.pause()
      const { position, duration, isPaused } = data
      if (!player.hidden && duration > 0 &&
          (position >= duration || (isPaused && position === 0 && lastPosition >= duration - 1200))) {
        changeTrack(1)
        return
      }
      lastPosition = position
      playing(!player.hidden && !data.isPaused && !data.isBuffering)
    })
  })
}

function changeTrack(step) {
  if (!controller || loading) return
  loading = true
  loadTimer = setTimeout(unavailable, 12000)
  createPlayer(spotify, (index + step + tracks.length) % tracks.length)
}

// Load Spotify only on speaker interaction, never during the room transition.
let spotify
function openPlayer() {
  player.hidden = false
  speakers.setAttribute('aria-expanded', 'true')
  if (controller) {
    if (!speakers.hasAttribute('data-playing')) controller.play()
    return
  }
  if (loading) return
  loading = true
  slot.textContent = 'Loading Spotify…'
  loadTimer = setTimeout(unavailable, 12000)
  if (spotify) return createPlayer(spotify)
  window.onSpotifyIframeApiReady = api => {
    spotify = api
    if (loading) createPlayer(api)
  }
  const script = document.createElement('script')
  script.src = 'https://open.spotify.com/embed/iframe-api/v1'
  script.onerror = unavailable
  document.head.append(script)
}

export function stopSpeakers() {
  clearTimeout(hoverTimer)
  pinned = false
  player.hidden = true
  speakers.setAttribute('aria-expanded', 'false')
  speakers.setAttribute('aria-label', 'Play Spotify playlist')
  speakers.title = 'Hover to preview · Click to keep playing'
  controller?.pause()
  playing(false)
}

export function initSpeakers() {
  speakers.onpointerenter = event => {
    if (event.pointerType === 'mouse' && !pinned) hoverTimer = setTimeout(openPlayer, 300)
  }
  speakers.onpointerleave = () => {
    if (!pinned) stopSpeakers()
  }
  speakers.onclick = () => {
    clearTimeout(hoverTimer)
    if (pinned) return stopSpeakers()
    pinned = true
    speakers.setAttribute('aria-label', 'Stop Spotify playlist')
    speakers.title = 'Stop music'
    openPlayer()
  }
  function close() {
    stopSpeakers()
    speakers.focus({ preventScroll: true })
  }
  player.querySelector('.close-player').onclick = close
  player.querySelector('.prev-track').onclick = () => changeTrack(-1)
  player.querySelector('.next-track').onclick = () => changeTrack(1)
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !player.hidden) close()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopSpeakers()
  })
}
