import { chromium } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

// Build the small day/night bed sheets used by the interactive blanket.
// Each sheet holds, left to right, the bed underlay, the cloth and the cat.
const layouts = [
  {
    name: 'wide', room: 'wide', width: 480, bleed: 920, x: 293, y: 157, bed: 120, cat: 68,
    pillow: 96, pillowBottom: 57,
    day: { cloth: ['#ccd9b5', '#87af98', '#447477', '#3d5a69', '#699489', '#fcedcc', '#25253e'], cat: ['#fa9c35', '#ffca62', '#ac4a2d', '#773d30', '#db6533', '#272337', '#ffe8a6', '#fff5df'], sheet: ['#ccd9b5', '#87af98', '#fcedcc', '#447477', '#526280'] },
    night: { cloth: ['#7088a2', '#406181', '#274161', '#233455', '#355373', '#9c9cba', '#10132c'], cat: ['#c97f33', '#cda457', '#8b3e2d', '#61342f', '#b05432', '#222035', '#cdbb8c', '#cdc6b9'], sheet: ['#7088a2', '#406181', '#9c9cba', '#274161', '#404a72'] },
    folds: [[17, 37, 7], [45, 32, 6], [76, 44, 8], [101, 39, 5]]
  },
  {
    name: 'mid', room: 'mid', width: 336, bleed: 512, x: 163, y: 176, bed: 134, cat: 51,
    pillow: 109, pillowBottom: 57,
    day: { cloth: ['#ccd9b5', '#87af98', '#447477', '#3d5a69', '#699489', '#fcedcc', '#25253e'], cat: ['#fa9c35', '#ffca62', '#ac4a2d', '#773d30', '#db6533', '#272337', '#ffe8a6', '#fff5df'], sheet: ['#ccd9b5', '#87af98', '#fcedcc', '#447477', '#526280'] },
    night: { cloth: ['#7088a2', '#406181', '#274161', '#233455', '#355373', '#9c9cba', '#10132c'], cat: ['#c97f33', '#cda457', '#8b3e2d', '#61342f', '#b05432', '#222035', '#cdbb8c', '#cdc6b9'], sheet: ['#7088a2', '#406181', '#9c9cba', '#274161', '#404a72'] },
    folds: [[19, 38, 7], [52, 35, 6], [87, 46, 8], [114, 41, 5]]
  },
  {
    name: 'tall', room: 'tall', width: 216, bleed: 392, x: 139, y: 244, bed: 60, cat: 17,
    pillow: 43, pillowBottom: 57,
    day: { cloth: ['#ccd9b5', '#87af98', '#447477', '#3d5a69', '#699489', '#fcedcc', '#25253e'], cat: ['#fa9c35', '#ffca62', '#ac4a2d', '#773d30', '#db6533', '#272337', '#ffe8a6', '#fff5df'], sheet: ['#ccd9b5', '#87af98', '#fcedcc', '#447477', '#526280'] },
    night: { cloth: ['#7088a2', '#406181', '#274161', '#233455', '#355373', '#9c9cba', '#10132c'], cat: ['#c97f33', '#cda457', '#8b3e2d', '#61342f', '#b05432', '#222035', '#cdbb8c', '#cdc6b9'], sheet: ['#7088a2', '#406181', '#9c9cba', '#274161', '#404a72'] },
    folds: [[12, 36, 6], [27, 42, 7], [38, 34, 5]]
  }
]

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
const page = await browser.newPage()
await mkdir('assets/art', { recursive: true })
for (const layout of layouts) {
  for (const theme of ['day', 'night']) {
    const file = `assets/art/room-${layout.room}${theme === 'night' ? '-night' : ''}.webp`
    const data = (await readFile(file)).toString('base64')
    const png = await page.evaluate(async ({ data, layout, palette }) => {
      const img = new Image()
      img.src = 'data:image/webp;base64,' + data
      await img.decode()
      const left = (layout.bleed - layout.width) / 2 + layout.x
      const top = layout.y - 36
      const W = layout.bed + 1
      const H = 84
      const source = document.createElement('canvas')
      source.width = W
      source.height = H
      const pen = source.getContext('2d')
      pen.drawImage(img, left, top, W, H, 0, 0, W, H)
      const original = pen.getImageData(0, 0, W, H).data
      const hexAt = (x, y) => {
        const i = 4 * (y * W + x)
        return '#' + [original[i], original[i + 1], original[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('')
      }
      const color = hex => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
      const paint = (data, x, y, hex) => {
        const [r, g, b] = color(hex)
        const i = 4 * (y * W + x)
        data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255
      }
      const clothColors = new Set(palette.cloth)
      const catColors = new Set(palette.cat)
      const isCloth = (x, y) => clothColors.has(hexAt(x, y))
      const isCat = (x, y) => catColors.has(hexAt(x, y))
      const [sheetBase, sheetShadow, sheetLight, sheetDeep, outline] = palette.sheet

      // The cloth begins at the top of the bed. Its lower edge follows the
      // existing scalloped silhouette, found by tracing the lowest cloth pixel.
      const clothTop = 35
      const bottoms = []
      for (let x = 0; x < layout.bed; x++) {
        let bottom = 0
        for (let y = 73; y >= clothTop; y--) if (isCloth(x, y)) { bottom = y; break }
        bottoms.push(bottom)
      }
      const cloth = new Uint8ClampedArray(W * H * 4)
      const base = new Uint8ClampedArray(original)
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (x < layout.bed && y >= clothTop && y <= bottoms[x]) {
          const i = 4 * (y * W + x)
          cloth.set(original.subarray(i, i + 4), i)
          cloth[i + 3] = 255
        }
      }
      // Continue the cloth under the baked cat so moving it never reveals a cat-shaped hole.
      for (let y = clothTop; y <= Math.min(41, clothTop + 6); y++) for (let x = layout.cat - 5; x <= layout.cat + 31; x++) {
        if (x < 0 || x >= layout.bed || y > bottoms[x]) continue
        const i = 4 * (y * W + x)
        if (clothColors.has('#' + [cloth[i], cloth[i + 1], cloth[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''))) continue
        for (let d = 1; d < W; d++) {
          const candidates = [x - d, x + d]
          let copied = false
          for (const sx of candidates) {
            if (sx < 0 || sx >= layout.bed || Math.abs(sx - layout.cat) < 32) continue
            if (!isCloth(sx, y)) continue
            const j = 4 * (y * W + sx)
            cloth.set(original.subarray(j, j + 4), i)
            cloth[i + 3] = 255
            copied = true
            break
          }
          if (copied) break
        }
      }

      const cat = new Uint8ClampedArray(W * H * 4)
      const catMask = new Uint8Array(W * H)
      for (let y = 20; y <= 42; y++) for (let x = layout.cat - 8; x <= layout.cat + 38; x++) {
        if (x < 0 || x >= W || !isCat(x, y)) continue
        const i = 4 * (y * W + x)
        cat.set(original.subarray(i, i + 4), i)
        cat[i + 3] = 255
        catMask[y * W + x] = 1
      }

      const pillowEdge = y => {
        if (y < 21 || y > layout.pillowBottom) return W + 1
        if (y === 21) return layout.pillow
        if (y <= 24) return layout.pillow - 1
        const edge = layout.pillow - 2
        return edge + Math.max(0, y - (layout.pillowBottom - 4))
      }
      const clean = (x, y) => {
        let hex = sheetBase
        if (y === 35) hex = sheetShadow
        else if (y === 36) hex = sheetLight
        else if (y >= 72) hex = sheetDeep
        else if (y >= 70) hex = sheetShadow
        else {
          for (const [start, end, slope] of layout.folds) {
            if (y >= start && y <= end) {
              const crease = start + Math.round((y - start) * slope / (end - start))
              if (x === crease || (x === crease + 1 && y > start + 2)) { hex = sheetShadow; break }
            }
          }
        }
        const edge = pillowEdge(y)
        if (x >= edge) {
          if (x === edge) hex = outline
          else if (y === layout.pillowBottom) hex = outline
          else if (x === edge + 1 || y === layout.pillowBottom - 1) hex = sheetShadow
          else if (x >= edge + 4 && y >= 22) hex = sheetLight
          else hex = sheetBase
        }
        return hex
      }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let masked = catMask[y * W + x] === 1
        // The cat always covers its own baked pixels; only rebuild the pillow
        // that shows around it. The wall stays out of the bed layers.
        if (masked && y < clothTop && x < pillowEdge(y)) masked = false
        if (!masked && x < layout.bed && y >= clothTop && y <= bottoms[x]) masked = true
        if (masked) paint(base, x, y, clean(x, y))
      }

      const sheet = document.createElement('canvas')
      sheet.width = W * 3
      sheet.height = H
      const out = sheet.getContext('2d')
      const parts = [base, cloth, cat]
      parts.forEach((pixels, i) => {
        const part = document.createElement('canvas')
        part.width = W
        part.height = H
        part.getContext('2d').putImageData(new ImageData(pixels, W, H), 0, 0)
        out.drawImage(part, i * W, 0)
      })
      return sheet.toDataURL('image/png').split(',')[1]
    }, { data, layout, palette: layout[theme] })
    const output = `assets/art/bed-${layout.name}-${theme}.png`
    await writeFile(output, Buffer.from(png, 'base64'))
    console.log(output)
  }
}
await browser.close()
