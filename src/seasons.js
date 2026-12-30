import { cue } from './sound.js'

// Day and night share a pixel grid. Read both palettes to distinguish red
// leaves from the sunset, keeping the original branch and sky silhouettes.
const palettes = {
  spring: {
    day: '843c52 ac5061 d26a81 e88499 f899a7 ffb1ba ffcac8 ffdbcc fff0db fff5e4',
    night: '261931 432142 5a294d 75365c 934567 b25b7f cf7696 e697ad f8b6c0 ffdacd',
    meadow: '344434 526444 738250 97a362 bbc778 ead788',
    falling: ['#ffd3ce', '#ea839b', '#fff1d9'], nightfall: ['#e697ad', '#b25b7f', '#934567']
  },
  summer: {
    day: '213e37 2c5240 366442 507645 678d4b 89a44a aabe55 c8d567 e1de82 fce89a',
    night: '091922 0e282e 123336 17403c 215047 326451 537e60 76966a a9b976 e6d795',
    meadow: '294035 385943 557745 7b9748 a6ba57 e6d675',
    falling: ['#748f43', '#a9be5a', '#3d6442'], nightfall: ['#76966a', '#326451', '#215047']
  },
  fall: {
    meadow: '483728 72512d 9e7136 c49140 e5b65a ffe294',
    falling: ['#d65528', '#ea8a30', '#af3926'], nightfall: ['#c88062', '#a8554a', '#893744']
  },
  winter: {
    day: '2e3046 424967 57688a 738cb0 9bb6d5 c4dcf0 e1effb f3faff ffffff fff9ee',
    night: '14172b 202641 30395a 414e71 59678f 7283a7 94a5c6 b0c1d9 d6ddee fff2e0',
    meadow: '323c57 465d82 6885ad 93b3d6 cbe1f6 f9fdff',
    falling: ['#ffffff', '#95bade', '#55749d'], nightfall: ['#b0c1d9', '#7283a7', '#59678f']
  }
}

const seasons = ['spring', 'summer', 'fall', 'winter']
const month = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric' })

export function seasonAt(date) {
  return seasons[Math.floor((Number(month.format(date)) + 9) % 12 / 3)]
}

export function leafColors(season, night) {
  return night ? palettes[season].nightfall : palettes[season].falling
}

function ramp(hex) {
  return hex.split(' ').map(color => color.match(/../g).map(channel => parseInt(channel, 16)))
}

export function meadowColors(season, night) {
  if (!night) return palettes[season].meadow
  return season === 'winter' ? '111828 19243c 2c3954 465471 607394 99a7bd'
    : '09151b 102027 152e30 1d3b36 2d5042 536752'
}

function recolor(day, night, season) {
  const palette = palettes[season]
  const light = ramp(palette.day)
  const dark = ramp(palette.night)
  const grass = ramp(palette.meadow)
  const shadow = ramp(meadowColors(season, true))

  for (let y = 0; y < 93; y++) {
    for (let x = 0; x < 640; x++) {
      const i = (y * 640 + x) * 4
      if (!day[i + 3]) continue
      const r = day[i], g = day[i + 1], b = day[i + 2]
      const canopy = (x >= 108 && x < 370 && y < 55) || (x < 77 && y >= 33 && y < 58)
      const leaves = canopy && r - g > 40 && (night[i] - night[i + 1] > 10 || r - g > 85) && b < 155
      const shore = (x > 535 || (x > 115 && x < 175)) && y >= 54 && y <= 67 && r - b > 84
      if (leaves || shore) {
        const tone = Math.min(9, Math.max(0, Math.floor((r + g - 132) / 33)))
        day.set(light[tone], i)
        night.set(dark[tone], i)
      } else if (x < 329 && y >= 69 && ((g > b && g > r * .52 && r >= g - 10) || r - g > 79)) {
        const tone = Math.min(5, Math.max(0, Math.floor((r + g - 130) / 57)))
        // A blue shadow along the snowbank separates it from the cream paper.
        const edge = season === 'winter' && !day[i + 640 * 4 + 3]
        day.set(grass[edge ? Math.min(tone, 2) : tone], i)
        night.set(shadow[tone], i)
      } else if (season === 'winter' && g > r * .62) {
        // Cool the distance a little but keep the apricot sun.
        day[i] = .91 * r + 9
        day[i + 1] = .94 * g + 12
        day[i + 2] = .94 * b + 28
      }
    }
  }
}

export function initSeasons(panorama, transition) {
  const button = document.querySelector('.coin-btn')
  const hint = document.querySelector('#season-hint')
  let selected, next, flipTimer
  let rotation = 0
  button.addEventListener('click', () => {
    cue('leaves')
    selected = next
    transition(refresh)
    rotation += 720
    button.querySelector('.coin').style.transform = 'rotateY(' + rotation + 'deg)'
    button.classList.add('flipping')
    clearTimeout(flipTimer)
    flipTimer = setTimeout(() => button.classList.remove('flipping'), 1800)
  })

  const sources = [...panorama.querySelectorAll('picture img')]
  const layers = sources.map(image => {
    const layer = document.createElement('canvas')
    layer.width = 640
    layer.height = 122
    layer.className = 'season-' + image.className
    return layer
  })
  const pens = layers.map(layer => layer.getContext('2d', { willReadFrequently: true }))
  let lastKey
  function refresh() {
    const season = selected ?? seasonAt(new Date())
    if (season !== panorama.dataset.season) {
      panorama.dataset.season = season
      next = seasons[(seasons.indexOf(season) + 1) % seasons.length]
      hint.textContent = season[0].toUpperCase() + season.slice(1) + ' · Switch to ' + next
      button.setAttribute('aria-label', 'Switch to ' + next + ', currently ' + season)
    }
    if (!sources.every(image => image.complete && image.naturalWidth)) return
    const key = season + sources.map(image => image.currentSrc).join()
    if (key === lastKey) return
    lastKey = key
    if (season === 'fall') {
      layers.forEach(layer => layer.remove())
      return
    }
    const frames = pens.map((pen, index) => {
      pen.clearRect(0, 0, 640, 122)
      pen.drawImage(sources[index], 0, 0)
      return pen.getImageData(0, 0, 640, 122)
    })
    recolor(frames[0].data, frames[1].data, season)
    pens.forEach((pen, index) => {
      pen.putImageData(frames[index], 0, 0)
      sources[index].parentElement.after(layers[index])
    })
  }
  for (const image of sources) image.addEventListener('load', refresh)
  document.addEventListener('visibilitychange', refresh)
  setInterval(refresh, 60 * 60 * 1000)
  refresh()
}
