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

function slice(image, index, width) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = artHeight
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  pen.drawImage(image, index * width, 0, width, artHeight, 0, 0, width, artHeight)
  return { canvas, pixels: pen.getImageData(0, 0, width, artHeight) }
}

function readSheet(images, width) {
  const themes = images.map(image => {
    const base = slice(image, 0, width)
    const quilt = slice(image, 1, width)
    const cat = slice(image, 2, width)
    return { base: base.canvas, texture: quilt.pixels, cat: cat.canvas, catPixels: cat.pixels }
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
export function loadBedSheet(bedWidth) {
  const name = bedNames.get(bedWidth)
  if (!name) return Promise.resolve(null)
  if (!sheets.has(name)) {
    const width = bedWidth + 1
    const load = Promise.all(['day', 'night'].map(theme =>
      imageSource('/assets/art/bed-' + name + '-' + theme + '.png')))
      .then(images => readSheet(images, width))
    sheets.set(name, load)
  }
  return sheets.get(name)
}

export function createBlanket({ layers, button, catButton, bed, wake, request }) {
  let sheet, width, height, bedWidth, cols, rows
  let nodes = []
  let drag, assist, dirty = true
  let buffers = [], contexts = []
  let coverage = { fraction: 0, full: false, none: true, head: false }
  let previousCols, previousRows, previousBedWidth, previousNodes
  let lastPointer = null

  const nodeAt = (x, y) => nodes[x + y * (cols + 1)]

  function lift(x, y) {
    if (!sheet) return 0
    const c = sheet.cat
    const nx = (x - c.x) / c.rx
    const ny = (y - c.y) / c.ry
    const d = 1 - nx * nx - ny * ny
    return d > 0 ? 4.2 * Math.sqrt(d) : 0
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
        nodes.push({ ix, iy, ux: x, uy: y, x, y })
      }
    }
  }

  function cancelInteraction() {
    drag = null
    assist = null
  }

  // Rebuild the grid for a new room artwork. Existing folds are carried
  // over in normalised bed coordinates so resizing never resets the blanket.
  function resize(nextSheet, nextBedWidth) {
    if (!nextSheet) return false
    cancelInteraction()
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
    previousNodes = null
    previousCols = previousRows = previousBedWidth = 0
    const pixelWidth = width * resolution
    const pixelHeight = height * resolution
    buffers = [new ImageData(pixelWidth, pixelHeight), new ImageData(pixelWidth, pixelHeight)]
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
      const ny = node.y - lift(node.x, node.y)
      const d = (node.x - x) ** 2 + (ny - y) ** 2
      if (d < distance) { distance = d; best = i }
    }
    return best
  }

  // Convert a desired visual height into the physical grid position that,
  // after the drape lift over the cat, puts the fabric under the cursor.
  function physicalYFor(x, visualY) {
    let y = visualY
    for (let i = 0; i < 3; i++) y = clamp(visualY + lift(x, y), 0, artHeight)
    return y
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
  function applyWarp(baseX, baseY, grab, dx, dy, ease = 1, limitX = dx, limitY = dy) {
    const rx = Math.max(bedWidth * .85, Math.abs(limitX) * slope / foldSafe)
    const ry = Math.max(60, Math.abs(limitY) * slope / foldSafe)
    const cx = baseX[grab], cy = baseY[grab]
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      const nx = (baseX[i] - cx) / rx
      const ny = (baseY[i] - cy) / ry
      const weight = Math.exp(-.5 * (nx * nx + ny * ny)) * ease
      node.x = clamp(baseX[i] + dx * weight, minX(node.ix), maxX(node.ix))
      node.y = clamp(baseY[i] + dy * weight, minY(node.iy), maxY(node.iy))
    }
    dirty = true
  }

  function moveGrab(point) {
    const { baseX, baseY, node, offsetX, offsetY } = drag
    const x = clamp(point.x + offsetX, 0, bedWidth)
    const y = clamp(physicalYFor(x, clamp(point.y + offsetY, 0, artHeight)), 0, artHeight)
    applyWarp(baseX, baseY, node, x - baseX[node], y - baseY[node])
  }

  function step(dt) {
    if (!assist) return false
    assist.elapsed += dt
    const t = clamp(assist.elapsed / assist.duration, 0, 1)
    const { baseX, baseY, node, dx, dy } = assist
    applyWarp(baseX, baseY, node, dx, dy, smooth(t))
    if (t >= 1) assist = null
    return Boolean(assist)
  }

  function triangle(buffer, texture, pixelWidth, pixelHeight, a, b, c) {
    const ax = a.vx * resolution, ay = a.vy * resolution
    const bx = b.vx * resolution, by = b.vy * resolution
    const cx = c.vx * resolution, cy = c.vy * resolution
    const denominator = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if (Math.abs(denominator) < 1e-6) return
    const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)))
    const maxX = Math.min(pixelWidth - 1, Math.ceil(Math.max(ax, bx, cx)) - 1)
    const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)))
    const maxY = Math.min(pixelHeight - 1, Math.ceil(Math.max(ay, by, cy)) - 1)
    const source = texture.data, dest = buffer.data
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
        const si = 4 * (v * w + u)
        const alpha = source[si + 3]
        if (!alpha) continue
        const di = 4 * (py * pw + px)
        dest[di] = source[si]; dest[di + 1] = source[si + 1]; dest[di + 2] = source[si + 2]; dest[di + 3] = alpha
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
      node.vx = node.x
      node.vy = node.y - lift(node.x, node.y)
    }
    const pixelWidth = width * resolution
    const pixelHeight = height * resolution
    for (let theme = 0; theme < 2; theme++) {
      const buffer = buffers[theme]
      buffer.data.fill(0)
      const texture = sheet.themes[theme].texture
      for (let iy = 0; iy < rows; iy++) {
        for (let ix = 0; ix < cols; ix++) {
          const a = nodeAt(ix, iy), b = nodeAt(ix + 1, iy)
          const c = nodeAt(ix + 1, iy + 1), d = nodeAt(ix, iy + 1)
          triangle(buffer, texture, pixelWidth, pixelHeight, a, b, c)
          triangle(buffer, texture, pixelWidth, pixelHeight, a, c, d)
        }
      }
      contexts[theme].putImageData(buffer, 0, 0)
    }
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
    else if (nearEdge(point.x, point.y, edgeRadius(pointerType, point.unit))) setCursor('grab')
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
      pointer: { x: point.x, y: point.y },
      offsetX: baseX[node] - point.x,
      offsetY: baseY[node] - lift(baseX[node], baseY[node]) - point.y,
      startClientX: event.clientX,
      startClientY: event.clientY,
      slop: event.pointerType === 'touch' ? 6 : 3,
      moved: false
    }
    setCursor('grabbing')
  }

  function releaseGrab() {
    drag = null
    if (lastPointer) updateCursor(lastPointer, lastPointer.type)
    else setCursor('default')
  }

  function coverNode() {
    return Math.round(clamp(sheet.cat.x / bedWidth * cols, 0, cols))
  }

  function assistMove(cover) {
    cancelInteraction()
    const node = coverNode()
    const { baseX, baseY } = snapshot()
    const x = cover ? clamp(sheet.cat.x, 0, bedWidth) : nodes[node].ux
    const visualY = cover ? 19 : clothTop + 1
    const y = cover ? physicalYFor(x, visualY) : visualY
    const dx = x - baseX[node]
    const dy = y - baseY[node]
    if (Math.abs(dx) < .05 && Math.abs(dy) < .05) return
    assist = {
      baseX,
      baseY,
      node,
      dx,
      dy,
      elapsed: 0,
      duration: reduced.matches ? 0 : cover ? .58 : .46
    }
    if (!assist.duration) {
      applyWarp(baseX, baseY, node, dx, dy)
      assist = null
      request()
      return
    }
    dirty = true
    request()
  }

  function toggle() {
    if (assist) return
    assistMove(coverage.fraction < .5)
  }

  // Exposed cat pixels are pettable. Everything else on the cloth follows the
  // edge-grab rule; a tap on the cloth keeps the semantic toggle convenient.
  function tryStart(event) {
    if (!event.isPrimary || event.button !== 0 || !sheet) return
    const point = pointerPosition(event)
    lastPointer = { ...point, type: event.pointerType }
    if (catVisibleAt(point.x, point.y)) {
      wake()
      return
    }
    if (nearEdge(point.x, point.y, edgeRadius(event.pointerType, point.unit))) {
      button.setPointerCapture(event.pointerId)
      startGrab(event, point)
    } else if (alphaAt(point.x, point.y)) {
      cancelInteraction()
      button.setPointerCapture(event.pointerId)
      drag = {
        id: event.pointerId,
        tap: true,
        startClientX: event.clientX,
        startClientY: event.clientY,
        slop: event.pointerType === 'touch' ? 6 : 3,
        moved: false
      }
    } else if (assist) {
      assist = null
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
    if (drag.tap) return
    drag.pointer.x = point.x
    drag.pointer.y = point.y
    moveGrab(point)
    request()
  }

  function endPointer(event, cancelled) {
    if (!drag || drag.id !== event.pointerId) return
    if (drag.tap) {
      const toggleTap = !drag.moved && !cancelled
      drag = null
      if (toggleTap) toggle()
      else if (lastPointer) updateCursor(lastPointer, lastPointer.type)
      return
    }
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
