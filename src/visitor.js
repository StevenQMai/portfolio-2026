// A smaller tabby in the same ginger and cream as the navigation cat.
// Each frame is grounded at the paws, including the turn to walk home.
const walk = [
  '             ',
  '       x  x  ',
  'x     xoxox  ',
  'r     xoooRx ',
  ' rxRRorRoxwx ',
  '  xoroRrowx  ',
  '  xrRRRRwx   ',
  '   r    r    ',
  '   w    w    '
]
const sit = [
  '       x  x  ',
  '      xoxox  ',
  '      xoooRx ',
  '     xRroxwx ',
  '    xoorowx  ',
  '   xRroRwwx  ',
  '   xororwwx  ',
  '   xRRRorwx  ',
  ' rRrrrrwwwx  '
]
const colors = {
  x: '#462b32', r: '#a24929', R: '#d76427', o: '#ffa444', w: '#ffe2a6'
}
const stride = [
  ['  r      r   ', '  w      w   '],
  ['   r    r    ', '    w  w     '],
  ['    r  r     ', '   w    w    '],
  ['  r      r   ', ' w        w  ']
]

export function visitor(ctx, t, night) {
  const age = (t + 90) % 106
  if (age > 33) return
  const leaving = age >= 27
  const walking = age < 6 || leaving
  const distance = Math.min(6, age, 33 - age)
  const x = Math.round(211 + distance * 6)
  const y = 68 + Math.round(distance * .4)
  const step = Math.floor(t * 6) % 4
  ctx.save()
  // The tabby emerges from behind the tree trunk.
  ctx.beginPath()
  ctx.rect(224, 64, 40, 18)
  ctx.clip()
  ctx.translate(x + (leaving ? 12 : 0), y)
  if (leaving) ctx.scale(-1, 1)
  ctx.fillStyle = '#24142770'
  ctx.fillRect(1, 9, 11, 1)
  if (night) ctx.globalAlpha = .82
  const rows = walking ? walk : sit
  for (let row = 0; row < rows.length; row++) {
    const line = walking && row >= 7 ? stride[step][row - 7] : rows[row]
    for (let col = 0; col < line.length; col++) {
      const color = colors[line[col]]
      if (!color) continue
      ctx.fillStyle = color
      ctx.fillRect(col, row, 1, 1)
    }
  }
  if (!walking) {
    ctx.fillStyle = colors.o
    ctx.fillRect(0, Math.sin(t * 2) > .55 ? 6 : 7, 1, 1)
    ctx.fillRect(1, 7, 1, 1)
  }
  ctx.restore()
}
