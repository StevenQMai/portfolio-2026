import { streamPlaying } from './sound.js'

const speakers = document.querySelector('#listen')
const player = document.querySelector('#room-player')
const slot = player.querySelector('.spotify-slot')
// Spotify audioPreview files only. Never fall back to a full track.
const bloom = 'bb9f22f4b196fa10308d77a7'
const depressionCherry = '9b7190e673e46271b2754aab'
const tracks = [
  ['Wild', bloom, '8babdd129f1d60e2df3b7e733b06b95331ac14b9'],
  ['Myth', bloom, 'e18b87998d4ef815d29abbb987142b5be933dd51'],
  ['Wildflower', depressionCherry, '3281229c4648bc6d5f1a0e21f228e4fc155b0165'],
  ['PPP', depressionCherry, '332149aea3c5fb2d1bb3aa9ff550d1e778828d00']
]
const audio = slot.querySelector('audio')
const status = slot.querySelector('small')
const toggle = slot.querySelector('button')
let index = 0, pinned = false, hoverTimer

function playing(active) {
  toggle.classList.toggle('is-playing', active)
  toggle.setAttribute('aria-label', active ? 'Pause preview' : 'Play preview')
  if (active === speakers.hasAttribute('data-playing')) return
  speakers.toggleAttribute('data-playing', active)
  streamPlaying(active)
}

async function openPlayer() {
  player.hidden = false
  speakers.setAttribute('aria-expanded', 'true')
  const [title, album, clip] = tracks[index]
  const url = 'https://p.scdn.co/mp3-preview/' + clip
  if (audio.src !== url || audio.error) {
    audio.src = url
    slot.querySelector('strong').textContent = title
    slot.querySelector('img').src = 'https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e02' + album
  }
  status.textContent = 'Spotify · 30s preview'
  try {
    await audio.play()
  } catch (error) {
    if (error.name === 'AbortError' || player.hidden || audio.src !== url) return
    playing(false)
    status.textContent = error.name === 'NotAllowedError' ? 'Click to preview' : 'Preview unavailable'
  }
}

function changeTrack(step) {
  index = (index + step + tracks.length) % tracks.length
  openPlayer()
}

audio.onplaying = () => playing(!player.hidden)
audio.onpause = () => { if (audio.paused) playing(false) }
audio.onended = () => { if (!player.hidden) changeTrack(1) }
toggle.onclick = () => audio.paused ? openPlayer() : audio.pause()

export function stopSpeakers() {
  clearTimeout(hoverTimer)
  pinned = false
  player.hidden = true
  speakers.setAttribute('aria-expanded', 'false')
  speakers.setAttribute('aria-label', 'Play Spotify previews')
  speakers.title = 'Hover to preview · Click to keep previews playing'
  audio.pause()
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
