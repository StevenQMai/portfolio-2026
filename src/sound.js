// An unhurried progression in D. The keys and interactive sounds share
// a pentatonic scale so a visitor can play along at any point in a phrase.
const chords = [
  [50, 57, 64, 66], [43, 54, 59, 62], [47, 54, 57, 62], [45, 52, 59, 62],
  [43, 50, 59, 66], [50, 57, 62, 64], [40, 52, 59, 67], [45, 52, 57, 62]
]
const phrases = [[69, 76, 74], [71, 69], [66, 69, 64], [62, 64]]
let toggle, context, master, echo, noise
let enabled = false, streaming = false
let bar = 0, nextBar = 0, lastCue = -1
let musicTimer, suspendTimer

function setup() {
  context = new AudioContext()
  master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)

  // A diffuse stereo tail softens the space between notes. Build it only
  // once, on the first user gesture, and share it with the sound effects.
  echo = context.createConvolver()
  const tail = context.createBuffer(2, context.sampleRate * 2, context.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const samples = tail.getChannelData(channel)
    for (let i = 0; i < samples.length; i++) {
      samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 4
    }
  }
  echo.buffer = tail
  const returnLevel = context.createGain()
  returnLevel.gain.value = .22
  echo.connect(returnLevel).connect(master)

  noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
}

function envelope(source, start, attack, duration, level, output = source) {
  const gain = context.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(level, start + attack)
  gain.gain.exponentialRampToValueAtTime(.00001, start + duration)
  output.connect(gain)
  gain.connect(master)
  gain.connect(echo)
  source.start(start)
  source.stop(start + duration)
}

function tone(note, start, attack, duration, level, bend = 0) {
  const voice = context.createOscillator()
  voice.frequency.value = 440 * 2 ** ((note - 69) / 12)
  if (bend) {
    voice.detune.setValueAtTime(0, start)
    voice.detune.linearRampToValueAtTime(bend, start + duration * .4)
  }
  envelope(voice, start, attack, duration, level)
}

function key(note, start, level) {
  tone(note, start, .056, 4.5, level)
  tone(note + 12, start, .035, 1.4, level * .18)
}

function playBar() {
  const night = document.documentElement.dataset.theme === 'dark'
  const room = !document.querySelector('#pics').hidden
  const start = Math.max(nextBar, context.currentTime + .04)
  const beat = night ? 1.28 : 1.1
  const chord = chords[bar % chords.length]
  chord.forEach((note, i) => {
    const at = start + i * .13
    tone(note, at, 2.2, beat * 15, .024)
    tone(note + .055, at, 2.7, beat * 14, .012)
  })
  const phrase = phrases[(bar + Math.floor(bar / chords.length)) % phrases.length]
  phrase.forEach((note, i) => {
    const at = start + beat * [0, 1.5, 2.5][i]
    key(note - (room || night ? 12 : 0), at, .037 - i * .006)
  })
  bar++
  nextBar = start + beat * 6
  musicTimer = setTimeout(playBar, (nextBar - context.currentTime - .25) * 1000)
}

// Use filtered air for paper and leaves, without any sharp click samples.
function rustle(start, duration, frequency) {
  const source = context.createBufferSource()
  source.buffer = noise
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = frequency
  source.connect(filter)
  envelope(source, start, duration * .28, duration, .023, filter)
}

export function cue(action) {
  if (!enabled || streaming || document.hidden || context.state !== 'running') return
  const now = context.currentTime
  if (now - lastCue < .16) return
  lastCue = now
  if (action === 'water') {
    tone(57, now, .026, .4, .037, 750)
    tone(64, now + .09, .025, .24, .021, 480)
  } else if (action === 'leaves') {
    rustle(now, .72, 820)
    rustle(now + .13, .52, 630)
  } else if (action === 'shutter') {
    rustle(now, .14, 600)
    rustle(now + .085, .18, 440)
  } else if (action === 'page') {
    rustle(now, .38, 700)
  } else if (action === 'slide') {
    rustle(now, .52, 360)
    rustle(now + .12, .31, 1050)
  } else if (action === 'binding') {
    tone(38, now, .006, .2, .038, -400)
    rustle(now, .22, 320)
  } else if (action === 'coast') {
    rustle(now, .97, 520)
    rustle(now + .35, .96, 840)
    tone(88, now + .6, .07, .38, .004, -330)
  } else if (action === 'gym') {
    for (const delay of [0, .39, .67]) tone(45, now + delay, .01, .3, .032, -660)
  } else if (action === 'crystal') {
    rustle(now, .9, 640)
    tone(90, now, .09, 2, .008)
    tone(97, now + .32, .09, 2, .005)
  } else if (action === 'city') {
    rustle(now, .97, 220)
    tone(50, now, .5, 1.8, .009, -80)
  } else if (action === 'fire') {
    for (const delay of [0, .08, .4, .74]) rustle(now + delay, .08, 1230)
  } else {
    const notes = {
      stars: [69, 76, 78, 81], catch: [62, 69, 74], bite: [69], pet: [57, 64],
      night: [69, 64, 62], day: [62, 64, 69], wave: [64, 69]
    }
    notes[action].forEach((note, i) => key(note, now + i * .19, .023 - .003 * i))
  }
}

function sync() {
  if (!context) return
  clearTimeout(musicTimer)
  clearTimeout(suspendTimer)
  const playing = enabled && !streaming && !document.hidden
  // A gain ramp also covers quick reversals and notes already scheduled.
  master.gain.setTargetAtTime(playing ? .8 : 0, context.currentTime, playing ? .24 : .025)
  if (playing) {
    context.resume().catch(() => setEnabled(false))
    if (nextBar <= context.currentTime) playBar()
    else musicTimer = setTimeout(playBar, (nextBar - context.currentTime) * 1000)
  } else {
    suspendTimer = setTimeout(() => context.suspend(), 180)
  }
}

export function streamPlaying(active) {
  streaming = active
  sync()
}

function setEnabled(value) {
  enabled = value
  toggle.setAttribute('aria-pressed', String(enabled))
  toggle.title = enabled ? 'Turn sound off' : 'Turn sound on'
  sync()
}

export function initSound() {
  if (!window.AudioContext) return
  toggle = document.querySelector('#sound-toggle')
  toggle.hidden = false
  toggle.addEventListener('click', () => {
    if (!context) {
      try {
        setup()
      } catch {
        context?.close()
        context = null
        toggle.disabled = true
        toggle.title = 'Sound unavailable'
        return
      }
    }
    setEnabled(!enabled)
  })
  document.addEventListener('visibilitychange', sync)
}
