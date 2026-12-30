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
  sprite(-12, 8, [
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

function map() {
  sprite(8, 5, [
    '         bpp ',
    ' pwp   pwppw#',
    ' pwwwpwppwGw#',
    ' pGGwpwBpGGw#',
    ' pwwGpBBpwwR#',
    'hhwBBpwwpRwhh',
    'hhBwwpRRpwwhh',
    'rrpRRpwwpwpp#',
    'x  ppwwwpb   '
  ])
  sprite(6, -9, [
    ' ### ',
    '#yyy#',
    '#y#y#',
    '  #y#',
    ' #y# ',
    '  #  ',
    '  y  '
  ])
}

const props = { experience: monitor, projects: circuits, education: books, pics: camera, contact: mailbox, missing: map }

function pose(page, typing) {
  pen.clearRect(-26, -12, canvas.width, canvas.height)
  if (page === 'pics' || page === 'missing') {
    // Keep the original head, jacket and legs. Leave out the keyboard and lid.
    pen.drawImage(sheet, 0, 0, 11, 11, 0, 0, 11, 11)
    pen.drawImage(sheet, 0, 11, 9, 2, 0, 11, 9, 2)
    pen.drawImage(sheet, 0, 13, 19, 5, 0, 13, 19, 5)
  } else {
    pen.drawImage(sheet, typing ? 19 : 0, 0, 19, 18, 0, 0, 19, 18)
  }
  props[page]?.()
  return pen.getImageData(0, 0, canvas.width, canvas.height)
}

// A short upward pixel dissolve keeps shared pixels still. Start from the
// displayed frame even when another link is clicked halfway through.
let current, target, started, typing = false
const order = Float32Array.from({ length: canvas.width * canvas.height }, (_, i) =>
  .55 * Math.random() + .45 * (1 - Math.floor(i / canvas.width) / canvas.height))

export function setScene(page) {
  if (scene.dataset.page === page) return
  scene.dataset.page = page
  if (!sheet.naturalWidth) return
  target = pose(page, typing)
  started = performance.now()
  if (!current || reduced.matches) settleScene()
}

export function settleScene() {
  if (!target) return
  current = target
  target = null
  output.putImageData(current, 0, 0)
}

export function drawStudent(glancing) {
  if (!current) return
  if (target) {
    const progress = (performance.now() - started) / 340
    if (progress >= 1 || reduced.matches) return settleScene()
    const pixels = new Uint32Array(current.data.buffer)
    const next = new Uint32Array(target.data.buffer)
    for (let i = 0; i < pixels.length; i++) {
      if (order[i] <= progress) pixels[i] = next[i]
    }
    output.putImageData(current, 0, 0)
  } else if (glancing !== typing) {
    typing = glancing
    target = pose(scene.dataset.page, typing)
    settleScene()
  }
}

sheet.onload = () => {
  target = pose(scene.dataset.page, typing)
  settleScene()
}
sheet.src = studentSheet
