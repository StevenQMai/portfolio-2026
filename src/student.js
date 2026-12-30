import studentSheet from '../assets/art/student.png'

// This small patch starts at (232, 48) on the landscape. Draw relative to
// the student's top left, with the grass at y = 17.
const scene = document.querySelector('.student')
const canvas = scene.querySelector('canvas')
const output = canvas.getContext('2d')
const frame = canvas.cloneNode()
const pen = frame.getContext('2d', { willReadFrequently: true })
pen.translate(26, 12)
const sheet = new Image()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

const colors = {
  '#': '#272337', x: '#483648', s: '#465763', a: '#90afac',
  w: '#fff1c5', p: '#eac48d', b: '#b37e52', h: '#f0b195',
  r: '#ac4a2d', R: '#db6533', o: '#ffad50', y: '#ffe8a6',
  g: '#34615b', G: '#74af84', t: '#9ae5d8', B: '#6798bb',
  _: '#24193480'
}

function sprite(x, y, rows) {
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      const color = colors[row[dx]]
      if (!color) continue
      pen.fillStyle = color
      pen.fillRect(x + dx, y + dy, 1, 1)
    }
  })
}

function monitor() {
  sprite(17, 6, [
    ' ############ ',
    '#sssssssssssa#',
    '#stttsssyyyys#',
    '#ssstttssssss#',
    '#sssyysssttss#',
    '#stttttssssss#',
    '#ssssssssssss#',
    ' ##########G# ',
    '      #s#     ',
    '      #s#     ',
    '   ##saaa##   ',
    ' __########__ ',
    '   ________   '
  ])
}

function circuits() {
  // Red jumper lead from the laptop to the breadboard, loose coil on the right.
  sprite(16, 10, [
    '          o        ',
    '      s  #R#  xx   ',
    '  RR  a   #  x  x  ',
    ' R  R#######x   #  ',
    'R   #Gg##gGp#  #   ',
    '    #pg##ggg# # oo ',
    '    #GgGppgG#  b  R',
    '    _#######_   RR ',
    '     _______  ____ '
  ])
}

function books() {
  sprite(-23, 8, [
    '  xrrrrrrr# ',
    '  rwpppppr# ',
    '  xxxxxxxx# ',
    ' #BBBBBBBBB#',
    ' #sgwwwwwws#',
    ' #ggggggggg#',
    '  #ooooooo# ',
    '  #bpppppy# ',
    ' _#xxxxxxx#_'
  ])
  sprite(18, 13, [
    '  pwwp   pwwp  ',
    ' wwwwypbpwwyww ',
    ' wppwwybywppww ',
    'wwwwwwpbpwwwwww',
    'rpppppprppppppr',
    ' xxxxxxrxxxxxx '
  ])
}

function mailbox() {
  sprite(-19, -2, [
    '         RRRR ',
    '         RooR ',
    '         r    ',
    '  #######r##  ',
    ' #RRooooorRR# ',
    '#rrrrRRRRrRr# ',
    '#xrrr#RRRyRr# ',
    '#xxxx#rrrrrr# ',
    '#xrrr#rrrrrr# ',
    '############# ',
    '     xbpbx    ',
    '     #bbx     ',
    '     #bpx     ',
    '     #bpx     ',
    '     #bbx     ',
    '     #bpx     ',
    '     #bpx     ',
    '    g#bbxg    ',
    '   ___xx___   '
  ])
}

function camera() {
  if (lift > 0) {
    sprite(7, 8, [' RRr', ' rRRrh', '  Rrhhh', '   rrhh'])
    sprite(9, 2 + lift, [
      '  ###      ',
      ' #aaa## ## ',
      ' #s###s#sa#',
      ' #x###s#wt#',
      ' hh####s#B#',
      ' hh##hhh## '
    ])
    return
  }
  // Viewfinder at eye level, with both hands around the lens and a hanging strap.
  sprite(6, 2, [
    '     ###      ',
    '   ##aaa## ## ',
    '   #s###ss#sa#',
    '   #x###ss#wt#',
    '   hh####s#Bs#',
    '  Rhh##hhh### ',
    ' RRr  hh#  x  ',
    'rRr  Rr x  x  ',
    'rRrRRr  x  x  ',
    ' rrxx    xx   '
  ])
}

function lost(waving) {
  pen.drawImage(sheet, 0, 0, 11, 12, 0, -4, 11, 12)
  sprite(2, 8, [
    'rRRrrrrr ',
    'xxxxxxxx ',
    '###xx### ',
    '###  #x# ',
    '###  #x# ',
    '###  #x# ',
    '###  ### ',
    '##ss ##ss',
    '#### ####',
    '_________'
  ])
  if (waving) return
  // The compass points south, with a folded trail across the other panels.
  sprite(8, 1, [
    '         #ppp ',
    'pwwp   pwppww#',
    'pwGwpwpwpw#ww#',
    'pGGwpwBwpw#ww#',
    'pwwGpBBwpRRRw#',
    'hhBBpwwwpwRwhh',
    'hhwwpRRwpwwwhh',
    'rrpRpwRwpwwpp#',
    'x  ppwwwpb    '
  ])
  sprite(13, -10, [
    ' ### ',
    '#yyy#',
    '#y#y#',
    '  #y#',
    ' #y# ',
    '  #  ',
    '  y  '
  ])
}

function greet(page, raised) {
  // Turn to face the viewer and wave with the near arm.
  pen.clearRect(0, -1, 11, 8)
  sprite(1, -1, [
    '  #####  ',
    ' #xxxxx# ',
    '##xx#####',
    '###hhh###',
    '#h#hhh#h#',
    ' hhhhhhh ',
    '  hhbhh  ',
    '   hhh   '
  ])
  sprite(-4, 2, raised ?
    ['   hh ', '   hh ', '  RR  ', '  Rr  ', '  Rr  ', '  rRR ', '   rRRR', '    rrR'] :
    ['hh    ', 'hh    ', ' RR   ', '  Rr  ', '   Rr ', '   rRR', '    rRR', '     rR'])
  if (page === 'pics' || page === 'missing') {
    sprite(8, 10, page === 'pics' ? ['##s# ', '#s#sa', '###st'] : ['pwwpp', 'pGwpG', 'pwwpw'])
  }
}

const props = { experience: monitor, projects: circuits, education: books, pics: camera, contact: mailbox }

function rest(page, action) {
  const sleeping = action === 'sleep'
  // Lower the head onto the collar, keeping the original hair and jacket.
  pen.drawImage(sheet, 0, 7, 9, 6, 0, 7, 9, 6)
  pen.drawImage(sheet, 0, 13, 19, 5, 0, 13, 19, 5)
  pen.drawImage(sheet, 0, 0, 11, 7, sleeping ? 2 : 0, sleeping ? 2 : 0, 11, 7)
  if (page === 'pics') {
    sprite(9, 9, [' ##s# ', '#s#s#a', '####st', ' #### '])

  } else {
    sprite(9, 10, action === 'closing'
      ? ['      s ', '    ss  ', '  as    ']
      : ['        ', '        ', 'ssaaass '])
    props[page]?.()
  }
  if (action === 'stretch') {
    sprite(-1, -3, [
      'h h        h h',
      ' hh        hh ',
      ' rR        Rr ',
      ' rR        Rr ',
      ' rR        Rr ',
      '  rR      Rr  ',
      '  rR      Rr  ',
      '  rR      Rr  ',
      '   rR    Rr   ',
      '   rR    Rr   ',
      '   rRR  RRr   ',
      '    rR  Rr    '
    ])
  } else {
    sprite(6, 10, [' Rr   ', ' rRrhh', '  rhhh'])
  }
  if (sleeping) {
    sprite(14, 0, ['yyy', ' y ', 'yyy'])
    sprite(18, -5, ['wwww', '  w ', ' w  ', 'wwww'])
  }
}

function pose(page, action) {
  pen.clearRect(-26, -12, canvas.width, canvas.height)
  const waving = action === 'wave' || action === 'raised'
  if (page === 'missing') {
    lost(waving)
    if (waving) {
      pen.save()
      pen.translate(0, -4)
      greet(page, action === 'raised')
      pen.restore()
    }
  } else if (!waving && action !== 'work' && action !== 'glance') {
    rest(page, action)
  } else if (page === 'pics') {
    // Keep the original head, jacket and legs. Leave out the keyboard and lid.
    pen.drawImage(sheet, 0, 0, 11, 11, 0, 0, 11, 11)
    pen.drawImage(sheet, 0, 11, 9, 2, 0, 11, 9, 2)
    pen.drawImage(sheet, 0, 13, 19, 5, 0, 13, 19, 5)
  } else {
    pen.drawImage(sheet, action === 'glance' ? 19 : 0, 0, 19, 18, 0, 0, 19, 18)
  }
  if (waving && page !== 'missing') greet(page, action === 'raised')
  if (action === 'work' || action === 'glance' || (waving && page !== 'pics')) props[page]?.()
  return pen.getImageData(0, 0, canvas.width, canvas.height)
}

// A short upward pixel dissolve keeps shared pixels still. Start from the
// displayed frame even when another link is clicked halfway through.
let current, target, started, action = 'work'
let waveStart = -Infinity
let lift = 0, cameraStart

export function wave() {
  waveStart = performance.now()
  settleScene()
}
const order = Float32Array.from({ length: canvas.width * canvas.height }, (_, i) =>
  .55 * Math.random() + .45 * (1 - Math.floor(i / canvas.width) / canvas.height))

export function setScene(page) {
  if (scene.dataset.page === page) return
  scene.dataset.page = page
  waveStart = -Infinity
  cameraStart = performance.now()
  lift = page === 'pics' && !reduced.matches ? 6 : 0
  if (!sheet.naturalWidth) return
  action = 'work'
  scene.removeAttribute('data-resting')
  target = pose(page, action)
  started = performance.now()
  if (!current || reduced.matches) settleScene()
}

export function settleScene() {
  if (!target) return
  current = target
  target = null
  output.putImageData(current, 0, 0)
}

function activity(glancing, idle) {
  const sinceWave = performance.now() - waveStart
  if (sinceWave < 1550) return reduced.matches || Math.floor(sinceWave / 210) % 2 ? 'raised' : 'wave'
  if (scene.dataset.page === 'missing') return 'work'
  if (idle < 60) return glancing ? 'glance' : 'work'
  if (idle < 60.3) return 'closing'
  if (idle < 60.7) return 'closed'
  if (idle < 62.2) return 'stretch'
  if (idle < 63) return 'closed'
  return 'sleep'
}

export function drawStudent(glancing, idle) {
  if (!current) {
    action = activity(glancing, idle)
    scene.toggleAttribute('data-resting', idle >= 60 && scene.dataset.page !== 'missing')
    return
  }
  if (target) {
    const progress = (performance.now() - started) / (scene.dataset.page === 'pics' ? 160 : 340)
    if (progress >= 1 || reduced.matches) return settleScene()
    const pixels = new Uint32Array(current.data.buffer)
    const next = new Uint32Array(target.data.buffer)
    for (let i = 0; i < pixels.length; i++) {
      if (order[i] <= progress) pixels[i] = next[i]
    }
    output.putImageData(current, 0, 0)
    return
  }
  if (lift) {
    const elapsed = performance.now() - cameraStart
    const offset = reduced.matches ? 0 : Math.min(6, Math.max(0, Math.ceil((530 - elapsed) / 55)))
    if (lift !== offset) {
      lift = offset
      target = pose(scene.dataset.page, action)
      settleScene()
    }
  }
  const next = activity(glancing, idle)
  if (next !== action) {
    action = next
    scene.toggleAttribute('data-resting', idle >= 60 && scene.dataset.page !== 'missing')
    target = pose(scene.dataset.page, action)
    settleScene()
  }
}

sheet.onload = () => {
  target = pose(scene.dataset.page, action)
  settleScene()
}
sheet.src = studentSheet
