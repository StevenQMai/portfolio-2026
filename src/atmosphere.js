function clouds(dot, t, night, heavy) {
  const shade = night ? '#626f9f80' : '#bd919074'
  const light = night ? '#a6b5da8a' : '#fff0c9b8'
  for (let i = 0; i < (heavy ? 9 : 5); i++) {
    const x = (i * 167 + 60 + t * (1 + i % 3 * .35)) % 730 - 80
    const y = 9 + i * 17 % 33
    const w = 9 + (i * 7) % 24
    // Taper at the edges of the canopy instead of crossing over the leaves.
    const gap = Math.max(110 - (x + w * 2), x - 364)
    if (gap <= 0) continue
    const span = Math.min(1, gap / 24)
    dot(x + w * .3, y - 2, shade, Math.ceil(w * span), 2)
    dot(x, y, shade, Math.ceil(w * 2 * span), 2)
    dot(x - 5, y + 2, light, Math.ceil((w + 8) * span))
    dot(x + w + 7, y + 2, light, Math.ceil(w * .5 * span))
  }
}

function lightning(dot, t) {
  // A single distant fork over the hills. Never flash the whole scene.
  const age = (t + 32) % 45
  if (age >= .55) return
  const x = Math.floor(t / 45) % 2 ? 112 : 427
  const color = age < .18 ? '#fff7dddf' : '#ede5ff70'
  for (let y = 0; y < 23; y++) {
    const dx = y < 9 ? -y * .7 : y < 12 ? y - 15 : 6 - y * .75
    dot(x + dx, y + 14, color, y < 12 ? 2 : 1)
    if (y > 6 && y < 15) dot(x - 5 + (y - 7) * .65, y + 14, color)
  }
}

export function atmosphere(dot, t, night, weather) {
  const { type, heavy } = weather
  if (type === 'clear') return
  const storm = type === 'storm'
  clouds(dot, t, night, heavy || storm)
  if (type === 'clouds') return
  if (storm) lightning(dot, t)
  const snow = type === 'snow'
  const count = heavy || storm ? 185 : 105
  for (let i = 0; i < count; i++) {
    const speed = snow ? 6 + i % 7 : 54 + i % 36
    const ground = 70 + i * 11 % 18
    const y = (t * speed + i * 43.3) % (ground + 12) - 6
    const x = (i * 173.7 + 13) % 650
    if (snow) {
      const drift = 5 * Math.sin(t * .8 + i) - y * .09
      if (night) {
        dot(x + drift, y, i % 3 ? '#fff8e7cb' : '#deeaff88')
      } else {
        // Keep a bright face on each flake, even against the pale sky.
        dot(x + drift, y + 1, i % 3 ? '#415d87bd' : '#5677a18c')
        dot(x + drift, y, i % 3 ? '#ffffff' : '#e4f3ffdf')
      }
    } else if (y < ground - 3) {
      dot(x - y * .18, y, night ? '#bfddff70' : '#cedffd9c', 1, i % 2 + 2)
    } else if (x > 345 && y < ground && ground < 83) {
      dot(x - y * .18 - 1, ground, '#fffde89a', 3)
    }
  }
}
