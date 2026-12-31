// A direct-manipulation blanket for the bed. A coarse grid is deformed around
// the grabbed point and rasterised at the room's pixel resolution, so the
// fabric keeps crisp nearest-neighbour edges and every fold persists.

const resolution = 3
const artHeight = 84
const clothTop = 35
const clothBottom = 75
const bedNames = new Map([[120, 'wide'], [134, 'mid'], [60, 'tall']])
const sheets = new Map()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
// A Gaussian's steepest slope. Bounding the warp's gradient by this keeps
// neighbouring columns and rows in order even when a whole corner is pulled
// across the bed.
const slope = Math.exp(-.5)
const foldSafe = .82
const edgeX = 20
const edgeTop = 24
const edgeBottom = 12
// Vertical acceleration in artwork pixels per second squared.
const gravity = 230

const clamp = (value, low, high) => Math.min(high, Math.max(low, value))
const smooth = t => t * t * t * (t * (t * 6 - 15) + 10)

function imageSource(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

function slice(image, left, width, offset = 0) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = artHeight
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  pen.drawImage(image, left, 0, width, artHeight, offset, 0, width, artHeight)
  return { canvas, pixels: pen.getImageData(0, 0, width, artHeight) }
}

// Precompute a small palette of fold shadows and highlights for each theme.
function clothShades(texture) {
  return [.76, .86, .94, 1, 1.07, 1.14].map(light => {
    const data = texture.data.slice()
    for (let i = 0; i < data.length; i += 4) {
      data[i] *= light
      data[i + 1] *= light
      data[i + 2] *= light
    }
    return new Uint32Array(data.buffer)
  })
}

function readSheet(images, width, catOffset) {
  const themes = images.map(image => {
    const frameWidth = image.naturalWidth - 2 * width
    const base = slice(image, 0, frameWidth)
    const quilt = slice(image, frameWidth, width)
    const cat = slice(image, frameWidth + width, width, catOffset)
    return { base: base.canvas, texture: clothShades(quilt.pixels), cat: cat.canvas, catPixels: cat.pixels }
  })
  const pixels = themes[0].catPixels.data
  const catMask = new Uint8Array(width * artHeight)
  const catPixels = []
  const headPixels = []
  let minX = width, maxX = 0, minY = artHeight, maxY = 0
  for (let y = 0; y < artHeight; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[4 * (y * width + x) + 3] < 128) continue
      catMask[y * width + x] = 1
      if (y < clothTop) {
        catPixels.push(x, y)
        if (y <= 30) headPixels.push(x, y)
        minX = Math.min(minX, x); maxX = Math.max(maxX, x)
        minY = Math.min(minY, y); maxY = Math.max(maxY, y)
      }
    }
  }
  return {
    width,
    height: artHeight,
    themes,
    catMask,
    catPixels,
    headPixels,
    cat: {
      x: (minX + maxX + 1) / 2,
      y: (minY + maxY + 1) / 2,
      rx: (maxX - minX + 1) / 2 + 2,
      ry: (maxY - minY + 1) / 2
    }
  }
}

// Lossless sprite sheets are cached for the lifetime of the visit.
export function loadBedSheet(bedWidth, catLeft = 17) {
  const name = bedNames.get(bedWidth)
  if (!name) return Promise.resolve(null)
  // The portrait sprite starts at x=17. Move it before computing cloth and tap masks.
  const offset = name === 'tall' ? catLeft - 17 : 0
  const key = `${name}:${offset}`
  if (!sheets.has(key)) {
    const width = bedWidth + 1
    const load = Promise.all(['day', 'night'].map(theme =>
      imageSource(new URL(`../assets/art/bed-${name}-${theme}.png`, import.meta.url).href)))
      .then(images => readSheet(images, width, offset))
    sheets.set(key, load)
  }
  return sheets.get(key)
}

export function createBlanket({ layers, button, catButton, bed, wake, request }) {
  let sheet, width, height, bedWidth, cols, rows
  let nodes = []
  let drag, assist, settling = false, dirty = true
  let buffers = [], pixels = [], contexts = []
  let coverage = { fraction: 0, full: false, none: true, head: false }
  let previousCols, previousRows, previousBedWidth, previousNodes
  let lastPointer = null

  const nodeAt = (x, y) => nodes[x + y * (cols + 1)]

  // Round the cat silhouette over a few pixels so fabric bridges the ears
  // and slopes back onto the flat mattress instead of tracing every pixel.
  function surfaceAt(x) {
    let top = clothTop
    for (let i = 0; i < sheet.catPixels.length; i += 2) {
      const dx = x - sheet.catPixels[i] - .5
      top = Math.min(top, sheet.catPixels[i + 1] - 3 + .12 * dx * dx)
    }
    return top
  }

  // Restore a continuous drape from the supported top edge to the original
  // scalloped hem. Store the distance still in the air separately from the
  // resting mesh so a resize or a second grab cannot preserve a floating fold.
  function land(instant = reduced.matches, cover) {
    const spacing = bedWidth / cols
    for (let ix = 0; ix <= cols; ix++) {
      const edge = nodeAt(ix, 0)
      const shift = clamp(edge.x - edge.ux, -spacing * .35, spacing * .35)
      const x = ix === 0 || ix === cols ? edge.ux : edge.ux + shift
      const surface = surfaceAt(x)
      // The bottom row of the cat sprite overlaps the mattress seam.
      const top = cover === undefined ? clamp(edge.y, surface, clothTop + 14) : cover ? surface : clothTop + 1
      for (let iy = 0; iy <= rows; iy++) {
        const n = nodeAt(ix, iy)
        const t = iy / rows
        const y = n.uy + (top - clothTop) * (1 - t) ** 2
        const oldY = n.y + n.dy + n.fall
        n.dx = instant ? 0 : n.x + n.dx - x
        n.dy = instant ? 0 : Math.max(0, oldY - y)
        n.fall = instant ? 0 : Math.min(0, oldY - y)
        n.x = x
        n.y = y
        n.grip = 1
        n.sx = n.sy = n.speed = n.drop = 0
      }
    }
    dirty = true
    settling = !instant
  }

  // The outer columns and rows can slide a little off the sheet so pulled
  // fabric disappears past the bed frame instead of collapsing into a crease.
  // Bounds widen with the index, which keeps every row and column ordered.
  const minX = ix => -edgeX * (cols - ix) / cols
  const maxX = ix => bedWidth + edgeX * ix / cols
  const minY = iy => -edgeTop * (rows - iy) / rows
  const maxY = iy => artHeight + edgeBottom * iy / rows
  const clampNode = node => {
    node.x = clamp(node.x, minX(node.ix), maxX(node.ix))
    node.y = clamp(node.y, minY(node.iy), maxY(node.iy))
  }

  function buildMesh() {
    const dx = bedWidth / cols
    const dy = (clothBottom - clothTop) / rows
    nodes = []
    for (let iy = 0; iy <= rows; iy++) {
      for (let ix = 0; ix <= cols; ix++) {
        const x = ix * dx
        const y = clothTop + iy * dy
        nodes.push({ ix, iy, ux: x, uy: y, x, y, dx: 0, dy: 0, sx: 0, sy: 0, grip: 0,
          drop: 0, fall: 0, speed: 0 })
      }
    }
  }

  function cancelInteraction() {
    drag = null
    assist = null
    settling = false
    for (const n of nodes) {
      n.x += n.dx
      n.y += n.dy + n.fall
      n.drop = n.fall = n.speed = 0
      n.dx = n.dy = n.sx = n.sy = 0
    }
  }

  // Rebuild the grid for a new room artwork. Existing folds are carried
  // over in normalised bed coordinates so resizing never resets the blanket.
  function resize(nextSheet, nextBedWidth) {
    if (!nextSheet) return false
    drag = assist = null
    settling = false
    sheet = nextSheet
    bedWidth = nextBedWidth
    width = sheet.width
    height = sheet.height
    cols = Math.max(8, Math.round(bedWidth / 3.5))
    rows = 8
    buildMesh()
    if (previousNodes) {
      const shifts = new Float32Array(previousNodes.length * 2)
      for (let i = 0; i < previousNodes.length; i++) {
        shifts[2 * i] = previousNodes[i].x - previousNodes[i].ux
        shifts[2 * i + 1] = previousNodes[i].y - previousNodes[i].uy
      }
      const sample = (ix, iy, offset) => {
        const fx = ix / cols * previousCols
        const fy = iy / rows * previousRows
        const x0 = Math.min(previousCols, Math.floor(fx))
        const y0 = Math.min(previousRows, Math.floor(fy))
        const x1 = Math.min(previousCols, x0 + 1)
        const y1 = Math.min(previousRows, y0 + 1)
        const tx = fx - x0, ty = fy - y0
        const at = (x, y) => shifts[2 * (x + y * (previousCols + 1)) + offset]
        return (at(x0, y0) * (1 - tx) + at(x1, y0) * tx) * (1 - ty)
          + (at(x0, y1) * (1 - tx) + at(x1, y1) * tx) * ty
      }
      for (let iy = 0; iy <= rows; iy++) {
        for (let ix = 0; ix <= cols; ix++) {
          const node = nodeAt(ix, iy)
          const sx = sample(ix, iy, 0) * bedWidth / previousBedWidth
          const sy = sample(ix, iy, 1)
          node.x = node.ux + sx
          node.y = node.uy + sy
          clampNode(node)
        }
      }
    }
    if (previousNodes) land(true, coverage.full ? true : coverage.none ? false : undefined)
    previousNodes = null
    previousCols = previousRows = previousBedWidth = 0
    const pixelWidth = width * resolution
    const pixelHeight = height * resolution
    buffers = [new ImageData(pixelWidth, pixelHeight), new ImageData(pixelWidth, pixelHeight)]
    pixels = buffers.map(buffer => new Uint32Array(buffer.data.buffer))
    contexts = [layers.day, layers.night].map(canvas => {
      canvas.width = pixelWidth
      canvas.height = pixelHeight
      const pen = canvas.getContext('2d')
      pen.imageSmoothingEnabled = false
      return pen
    })
    dirty = true
    return true
  }

  function rememberMesh() {
    if (!nodes.length) return
    previousNodes = nodes
    previousCols = cols
    previousRows = rows
    previousBedWidth = bedWidth
  }

  // Keep the current placement before the room rebuilds its sheet.
  function prepare(nextSheet, nextBedWidth) {
    if (sheet && nodes.length && nextSheet) rememberMesh()
    return resize(nextSheet, nextBedWidth)
  }

  function alphaAt(x, y) {
    if (!buffers.length || x < 0 || y < 0 || x >= width || y >= height) return 0
    // A pointer that lands exactly on a pixel boundary can arrive a hair below
    // it after the CSS-to-artwork conversion. Nudge the sample forward so that
    // boundary pixels count as fabric rather than falling through to the cat.
    const sx = Math.min(width * resolution - 1, Math.floor(x * resolution + 1e-4))
    const sy = Math.min(height * resolution - 1, Math.floor(y * resolution + 1e-4))
    return buffers[0].data[4 * (sy * width * resolution + sx) + 3] > 0 ? 1 : 0
  }

  function nearEdge(x, y, radius) {
    const center = alphaAt(x, y)
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8
      if (alphaAt(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius) !== center) return true
    }
    return false
  }

  function catVisibleAt(x, y) {
    if (!sheet || alphaAt(x, y)) return false
    const ix = Math.floor(x), iy = Math.floor(y)
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const sx = ix + dx, sy = iy + dy
        if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue
        if (sheet.catMask[sy * width + sx]) return true
      }
    }
    return false
  }

  function nearestNode(x, y) {
    let best = 0, distance = Infinity
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      const ny = node.y
      const d = (node.x - x) ** 2 + (ny - y) ** 2
      if (d < distance) { distance = d; best = i }
    }
    return best
  }

  function snapshot() {
    const baseX = new Float32Array(nodes.length)
    const baseY = new Float32Array(nodes.length)
    for (let i = 0; i < nodes.length; i++) {
      baseX[i] = nodes[i].x
      baseY[i] = nodes[i].y
    }
    return { baseX, baseY }
  }

  // Displace the cloth with a Gaussian pull centred on the grabbed node.
  // The radius widens with long drags, limiting the warp's steepest slope so
  // rows and columns can compress or stretch but never cross. Positions are
  // always recomputed from the shape at grab time, so a pull and its reverse
  // return to the same fabric.
  function applyWarp(baseX, baseY, grab, dx, dy) {
    const rx = Math.max(25, bedWidth * .34, Math.abs(dx) * slope / foldSafe)
    const ry = Math.max(29, Math.abs(dy) * slope / foldSafe)
    const cx = baseX[grab], cy = baseY[grab]
    // Upward pulls lift more material off the bed than sideways or downward pulls.
    const raised = Math.min(9, Math.max(0, -dy) * .29 + Math.abs(dx) * .1 + Math.max(0, dy) * .06)
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      const nx = (baseX[i] - cx) / rx
      const ny = (baseY[i] - cy) / ry
      const weight = Math.exp(-.5 * (nx * nx + ny * ny))
      const x = clamp(baseX[i] + dx * weight, minX(node.ix), maxX(node.ix))
      const y = clamp(baseY[i] + dy * weight, minY(node.iy), maxY(node.iy))
      if (drag && !reduced.matches) {
        // Store the lag relative to the new resting fold. Pin the material
        // under the hand and allow increasingly distant fabric to trail it.
        const distance = Math.hypot(baseX[i] - cx, baseY[i] - cy)
        node.grip = smooth(clamp((distance - 3) / 26, 0, 1))
        // The cat supports the quilt higher than the surrounding mattress.
        const support = smooth(clamp(Math.abs(x - sheet.cat.x) / sheet.cat.rx - .6, 0, 1))
        node.drop = Math.min(raised * weight, 2.5 + 6.5 * support, Math.max(0, node.uy - y))
        node.dx += (node.x - x) * node.grip
        node.dy += (node.y - y) * node.grip
        settling = true
      }
      node.x = x
      node.y = y
    }
    dirty = true
  }

  function moveGrab(point) {
    const { baseX, baseY, node, offsetX, offsetY } = drag
    const x = clamp(point.x + offsetX, 0, bedWidth)
    // Leave enough hem to grab again after a long swipe.
    const y = clamp(point.y + offsetY, 0, artHeight - 10 * (1 - nodes[node].iy / rows))
    applyWarp(baseX, baseY, node, x - baseX[node], y - baseY[node])
  }

  function step(dt) {
    if (settling) {
      settling = false
      // Damped springs carry motion out from the grip. The room clock
      // integrates at most 1/120 s per step, independent of pointer rate.
      for (const n of nodes) {
        const l = nodeAt(Math.max(0, n.ix - 1), n.iy)
        const r = nodeAt(Math.min(cols, n.ix + 1), n.iy)
        const u = nodeAt(n.ix, Math.max(0, n.iy - 1))
        const d = nodeAt(n.ix, Math.min(rows, n.iy + 1))
        const tension = 480 * n.grip
        n.sx += (l.dx + r.dx + u.dx + d.dx - 4 * n.dx) * tension * dt
        n.sy += (l.dy + r.dy + u.dy + d.dy - 4 * n.dy) * tension * dt
        const frequency = 62 - 34 * n.grip
        const damping = 1.35 * frequency
        n.sx -= (frequency * frequency * n.dx + damping * n.sx) * dt
        n.sy -= (frequency * frequency * n.dy + damping * n.sy) * dt
      }
      for (const n of nodes) {
        n.dx += n.sx * dt
        n.dy += n.sy * dt
        // The grip holds up nearby cloth. On release it falls until the bed
        // supports it, losing its vertical momentum on contact.
        const floor = n.drop * (drag ? .65 * n.grip : 1)
        n.speed += gravity * dt
        n.fall += n.speed * dt
        if (n.fall >= floor || reduced.matches) {
          n.fall = floor
          n.speed = 0
        } else settling = true
        if (reduced.matches || (Math.abs(n.dx) + Math.abs(n.dy) < .035 && Math.abs(n.sx) + Math.abs(n.sy) < 1)) {
          n.dx = n.dy = n.sx = n.sy = 0
        } else settling = true
      }
      dirty = true
    }
    if (!assist) return settling
    assist.elapsed += dt
    const t = clamp(assist.elapsed / assist.duration, 0, 1)
    const { from, to } = assist
    const ease = smooth(t)
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].x = from.baseX[i] + (to.baseX[i] - from.baseX[i]) * ease
      nodes[i].y = from.baseY[i] + (to.baseY[i] - from.baseY[i]) * ease
    }
    dirty = true
    if (t >= 1) assist = null
    return Boolean(assist)
  }

  function triangle(pixelWidth, pixelHeight, a, b, c) {
    const ax = a.vx * resolution, ay = a.vy * resolution
    const bx = b.vx * resolution, by = b.vy * resolution
    const cx = c.vx * resolution, cy = c.vy * resolution
    const denominator = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if (Math.abs(denominator) < 1e-6) return
    const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)))
    const maxX = Math.min(pixelWidth - 1, Math.ceil(Math.max(ax, bx, cx)) - 1)
    const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)))
    const maxY = Math.min(pixelHeight - 1, Math.ceil(Math.max(ay, by, cy)) - 1)
    const day = sheet.themes[0].texture, night = sheet.themes[1].texture
    const w = width, pw = pixelWidth
    for (let py = minY; py <= maxY; py++) {
      const y = py + .5
      for (let px = minX; px <= maxX; px++) {
        const x = px + .5
        const w0 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / denominator
        const w1 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / denominator
        const w2 = 1 - w0 - w1
        if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue
        const u = Math.floor(w0 * a.ux + w1 * b.ux + w2 * c.ux)
        const v = Math.floor(w0 * a.uy + w1 * b.uy + w2 * c.uy)
        if (u < 0 || v < 0 || u >= w || v >= height) continue
        const si = v * w + u
        if (!day[3][si]) continue
        const di = py * pw + px
        const shade = Math.round(w0 * a.shade + w1 * b.shade + w2 * c.shade)
        pixels[0][di] = day[shade][si]
        pixels[1][di] = night[shade][si]
      }
    }
  }

  function updateCoverage() {
    let covered = 0, head = 0
    const points = sheet.catPixels
    for (let i = 0; i < points.length; i += 2) if (alphaAt(points[i] + .5, points[i + 1] + .5)) covered++
    const heads = sheet.headPixels
    for (let i = 0; i < heads.length; i += 2) if (alphaAt(heads[i] + .5, heads[i + 1] + .5)) head++
    const total = points.length / 2
    const headsTotal = heads.length / 2
    coverage = {
      fraction: total ? covered / total : 0,
      full: covered === total,
      none: covered === 0,
      head: headsTotal ? head / headsTotal > .72 : false
    }
    bed.classList.toggle('covered', coverage.full)
    bed.classList.toggle('head-covered', coverage.head)
    catButton.hidden = coverage.full
    button.setAttribute('aria-pressed', coverage.none ? 'false' : coverage.full ? 'true' : 'mixed')
  }

  function render() {
    if (!sheet || !nodes.length) return
    for (const node of nodes) {
      node.vx = node.x + node.dx
      const y = node.y + node.dy + node.fall
      node.vy = y
    }
    // Gather compressed material into ridges and light the upper-left faces.
    for (const n of nodes) {
      const l = nodeAt(Math.max(0, n.ix - 1), n.iy)
      const r = nodeAt(Math.min(cols, n.ix + 1), n.iy)
      const u = nodeAt(n.ix, Math.max(0, n.iy - 1))
      const d = nodeAt(n.ix, Math.min(rows, n.iy + 1))
      const across = 1 - (r.vx - l.vx) / (r.ux - l.ux)
      const down = 1 - (d.vy - u.vy) / (d.uy - u.uy)
      n.ridge = 3 * (Math.max(0, across) * Math.sin(n.ux * .53) + Math.max(0, down) * Math.sin(n.uy * .38))
    }
    for (const n of nodes) {
      const left = nodeAt(Math.max(0, n.ix - 1), n.iy)
      const above = nodeAt(n.ix, Math.max(0, n.iy - 1))
      n.shade = clamp(3 + n.ridge * 2 - left.ridge - above.ridge, 0, 5)
      // Keep the contact edge on its support, even where a ridge rises.
      if (n.iy) n.vy -= n.ridge * .35
    }
    const pixelWidth = width * resolution
    const pixelHeight = height * resolution
    // Both themes use the same mesh and texture coordinates.
    for (const layer of pixels) layer.fill(0)
    for (let iy = 0; iy < rows; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        const a = nodeAt(ix, iy), b = nodeAt(ix + 1, iy)
        const c = nodeAt(ix + 1, iy + 1), d = nodeAt(ix, iy + 1)
        triangle(pixelWidth, pixelHeight, a, b, c)
        triangle(pixelWidth, pixelHeight, a, c, d)
      }
    }
    for (let i = 0; i < 2; i++) contexts[i].putImageData(buffers[i], 0, 0)
    updateCoverage()
    dirty = false
  }

  function pointerPosition(event) {
    const box = button.getBoundingClientRect()
    return {
      x: (event.clientX - box.left) / box.width * width,
      y: (event.clientY - box.top) / box.height * height,
      unit: box.width / width
    }
  }

  function setCursor(cursor) {
    button.style.cursor = cursor
    catButton.style.cursor = cursor
  }

  function edgeRadius(pointerType, unit) {
    return clamp((pointerType === 'touch' ? 12 : 8) / unit, 2.2, 7)
  }

  function updateCursor(point, pointerType) {
    if (drag) return
    if (catVisibleAt(point.x, point.y)) setCursor('pointer')
    else if (alphaAt(point.x, point.y) || nearEdge(point.x, point.y, edgeRadius(pointerType, point.unit))) setCursor('grab')
    else setCursor('default')
  }

  function startGrab(event, point) {
    cancelInteraction()
    const node = nearestNode(point.x, point.y)
    const { baseX, baseY } = snapshot()
    drag = {
      id: event.pointerId,
      node,
      baseX,
      baseY,
      offsetX: baseX[node] - point.x,
      offsetY: baseY[node] - point.y,
      startClientX: event.clientX,
      startClientY: event.clientY,
      slop: event.pointerType === 'touch' ? 4 : 2,
      moved: false
    }
    setCursor('grabbing')
  }

  function releaseGrab() {
    drag = null
    const center = nodeAt(Math.round(sheet.cat.x / bedWidth * cols), 0)
    const tucked = center.y <= surfaceAt(sheet.cat.x) + 1
    land(reduced.matches, tucked ? true : undefined)
    request()
    if (lastPointer) updateCursor(lastPointer, lastPointer.type)
    else setCursor('default')
  }

  function assistMove(cover) {
    cancelInteraction()
    const from = snapshot()
    land(true, cover)
    if (!reduced.matches) {
      assist = { from, to: snapshot(), elapsed: 0, duration: cover ? .58 : .46 }
      for (let i = 0; i < nodes.length; i++) {
        nodes[i].x = from.baseX[i]
        nodes[i].y = from.baseY[i]
      }
    }
    request()
  }

  function toggle() {
    if (assist) return
    assistMove(coverage.fraction < .5)
  }

  // Let exposed cat pixels win over the forgiving margin around the hem.
  function tryStart(event) {
    if (!event.isPrimary || event.button !== 0 || !sheet) return
    const point = pointerPosition(event)
    lastPointer = { ...point, type: event.pointerType }
    if (catVisibleAt(point.x, point.y)) {
      wake()
      return
    }
    if (alphaAt(point.x, point.y) || nearEdge(point.x, point.y, edgeRadius(event.pointerType, point.unit))) {
      button.setPointerCapture(event.pointerId)
      startGrab(event, point)
    } else if (assist) {
      assist = null
      land()
    }
  }

  function move(event) {
    if (!sheet) return
    const point = pointerPosition(event)
    lastPointer = { ...point, type: event.pointerType }
    if (!drag) {
      updateCursor(point, event.pointerType)
      return
    }
    if (drag.id !== event.pointerId) return
    const distance = Math.hypot(event.clientX - drag.startClientX, event.clientY - drag.startClientY)
    if (!drag.moved) {
      if (distance < drag.slop) return
      drag.moved = true
    }
    moveGrab(point)
    request()
  }

  function endPointer(event, cancelled) {
    if (!drag || drag.id !== event.pointerId) return
    const tapped = !drag.moved && !cancelled
    releaseGrab()
    if (tapped) toggle()
  }

  button.onpointerdown = tryStart
  catButton.onpointerdown = tryStart
  button.onpointermove = move
  catButton.onpointermove = move
  button.onpointerup = event => endPointer(event, false)
  button.onpointercancel = event => endPointer(event, true)
  button.onlostpointercapture = event => {
    if (drag && drag.id === event.pointerId) releaseGrab()
  }

  button.onclick = event => {
    if (!event.detail) toggle()
  }
  catButton.onclick = event => {
    if (!event.detail) wake()
  }
  button.onkeydown = event => {
    if (drag || assist || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    toggle()
  }

  return {
    prepare,
    resize,
    step,
    render,
    dirty: () => dirty
  }
}
