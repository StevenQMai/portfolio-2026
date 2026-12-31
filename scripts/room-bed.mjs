import { chromium } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

// The frame extends four pixels left of the draggable blanket and continues
// past its right edge to the headboard. Only the frame changes the footprint.
const layouts = [
  { name: 'wide', left: 513, top: 121, bed: 120, cat: 68, frame: 181 },
  { name: 'mid', left: 251, top: 140, bed: 134, cat: 51, frame: 187 },
  { name: 'tall', left: 227, top: 208, bed: 60, cat: 17, frame: 92 }
]
const palettes = {
  day: {
    cat: ['fa9c35', 'ffca62', 'ac4a2d', '773d30', 'db6533', '272337', 'ffe8a6', 'fff5df'],
    steel: ['212337', '373f55', '536278', '788fa0', 'a8c5c9', 'e0eee4'],
    linen: ['564154', '99808a', 'ceb4a5', 'ead4b3', 'fff0ce', 'fffbdc'],
    wool: ['462337', '772c3c', 'a6373e', 'bd4541', 'd75b49', 'f38a60']
  },
  night: {
    cat: ['c97f33', 'cda457', '8b3e2d', '61342f', 'b05432', '222035', 'cdbb8c', 'cdc6b9'],
    steel: ['101326', '242941', '384462', '53698b', '7f98b0', 'b3c9d9'],
    linen: ['25243d', '444561', '676985', '8585a0', 'adaac0', 'd9c9c1'],
    wool: ['20162e', '401d39', '60223e', '772c43', '953e4c', 'bd5a56']
  }
}

const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
const page = await browser.newPage()
await mkdir('assets/art', { recursive: true })
for (const layout of layouts) {
  for (const [theme, palette] of Object.entries(palettes)) {
    const file = 'assets/art/room-' + layout.name + (theme === 'night' ? '-night' : '') + '.webp'
    const data = (await readFile(file)).toString('base64')
    if (layout.name === 'wide') {
      // The arch ends at column 665. Extend the glass and move the five
      // frame colours together through the bottom corner on the same grid.
      const room = await page.evaluate(async data => {
        const img = new Image()
        img.src = 'data:image/webp;base64,' + data
        await img.decode()
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0)
        // Continue the plaster behind the manga, including the area
        // revealed when a volume leaves the shelf.
        // Keep the light falloff above the former pot and the lamp glow below.
        ctx.drawImage(img, 146, 54, 29, 11, 255, 39, 29, 11)
        ctx.drawImage(img, 146, 50, 41, 15, 255, 50, 41, 15)
        ctx.drawImage(img, 141, 65, 46, 16, 250, 65, 46, 16)
        ctx.drawImage(img, 141, 81, 20, 12, 250, 81, 20, 12)
        ctx.drawImage(img, 659, 62, 6, 66, 660, 62, 6, 66)
        // Cover the old books on the room's pixel grid. A separately scaled
        // bed canvas can leave their left outline visible at fractional zoom.
        ctx.drawImage(img, 667, 109, 20, 9, 667, 121, 20, 9)
        // One complete panel between the head post and the bookcase.
        ctx.drawImage(img, 458, 130, 12, 60, 683, 130, 12, 60)
        // Clear the old headphones and restore the wall behind the speakers.
        ctx.drawImage(img, 457, 126, 21, 25, 385, 126, 21, 25)
        // Continue the panel spacing through the old books and dresser.
        for (let x = 470; x < 506; x += 12) {
          ctx.drawImage(img, 458, 147, 12, 43, x, 147, 12, 43)
        }
        ctx.drawImage(img, 460, 147, 7, 43, 506, 147, 7, 43)
        ctx.drawImage(img, 412, 190, 42, 15, 470, 190, 42, 15)
        return canvas.toDataURL().split(',')[1]
      }, data)
      await writeFile(file.replace('.webp', '.png'), Buffer.from(room, 'base64'))
    }
    const png = await page.evaluate(async ({ data, layout, palette }) => {
      const img = new Image()
      img.src = 'data:image/webp;base64,' + data
      await img.decode()
      const { frame, bed, left, top } = layout
      const width = bed + 1
      const height = 84
      const sheet = document.createElement('canvas')
      sheet.width = frame + width * 2
      sheet.height = height
      const pen = sheet.getContext('2d')
      const rect = (x, y, w, h, color) => {
        pen.fillStyle = '#' + color
        pen.fillRect(x, y, w, h)
      }
      const { steel, linen, wool } = palette
      const narrow = layout.name === 'tall'
      const wide = layout.name === 'wide'
      const head = frame - (wide ? 16 : 9)
      // Include the gap between the stand and the bed in the wide underlay.
      if (wide) pen.translate(3, 0)
      const cap = narrow ? 15 : layout.name === 'wide' ? 9 : 0

      // Continue the wainscoting over the pillows baked into the room.
      const wall = (srcX, srcY, x, y, w, h) =>
        pen.drawImage(img, left - 4 + srcX, top + srcY, w, h, x, y, w, h)
      if (narrow) {
        for (let y = 24; y < 35; y++) wall(46, 23, 46, y, 36, 1)
      } else {

        const from = wide ? 97 : 112
        const tile = wide ? 12 : 22
        for (let x = from; x < head; x += tile) {
          wall(wide ? 57 : 89, 20, x, 20, Math.min(tile, head - x), 15)
        }
        // Erase the old finial above the new flat post.
        wall(head - 12, cap, head - 6, cap, 6, 20 - cap)
      }

      // Slim powder-coated uprights. The short foot post meets the
      // blanket at its outside edge, even when the fabric is lifted.
      function post(x, y, w) {
        rect(x, y, w, 84 - y, steel[0])
        rect(x + 2, y + 2, w - 3, 79 - y, steel[1])
        rect(x + 2, y + 2, w - 5, 76 - y, steel[2])
        rect(x + 2, y + 2, 1, 69 - y, steel[3])
        rect(x + 2, y + 2, w - 4, 1, steel[4])
      }
      post(head, cap, 9)
      // Restore wall behind the stepped corner of the mattress.
      if (wide) wall(11, 29, 4, 35, 4, 6)
      else wall(0, 29, 0, 35, 8, 6)
      post(1, 38, 9)
      rect(9, 64, head - 9, 10, steel[0])
      rect(9, 65, head - 9, 6, steel[1])
      rect(9, 65, head - 9, 2, steel[2])
      rect(9, 65, head - 9, 1, steel[3])

      // Rounded mattress with a narrow light piping and shaded lower seam.
      rect(6, 35, head - 6, 30, linen[0])
      rect(4, 38, head - 4, 24, linen[0])
      rect(5, 36, 2, 2, linen[0])
      rect(7, 36, head - 8, 26, linen[2])
      rect(5, 39, head - 6, 21, linen[2])
      rect(7, 36, head - 8, 9, linen[4])
      rect(6, 38, head - 7, 6, linen[4])
      rect(6, 46, head - 7, 12, linen[3])
      rect(6, 46, head - 7, 1, linen[4])
      rect(7, 62, head - 7, 1, linen[1])
      rect(layout.cat + 1, 34, 32, 1, linen[1])

      // One cushion leaning against the head post, with a cool shaded fold.
      const start = bed + (narrow ? 0 : 2)
      const span = head - start
      for (let x = start; x < head; x++) {
        const t = (x - start) / span
        const rise = Math.min(1, t * 1.34) - (t > .91 ? .09 : 0)
        const y = cap + 3 + 2 * Math.round((32 - cap) * (1 - rise) / 2)
        const bottom = 43 - 2 * Math.round(Math.max(0, t - .44) * 9)
        rect(x, y, 1, bottom - y + 2, steel[1])
        rect(x, y + 2, 1, bottom - y - 2, steel[3])
        if (x < start + 2 || x >= head - 2) continue
        const crease = bottom - 3 - Math.round(4 * t)
        rect(x, y + 2, 1, bottom - y - 4, steel[4])
        if (crease > y + 2) {
          rect(x, y + 2, 1, crease - y - 2, steel[5])
          rect(x, y + 2, 1, Math.min(4, crease - y - 2), linen[5])
        }
      }

      pen.resetTransform()

      // One plain wool blanket. Broad folds and the woven hem travel with
      // the existing mesh. The top edge stays at the cat's contact line.
      for (let x = 0; x < bed; x++) {
        const wave = Math.sin(x * .19) + .5 * Math.sin(x * .37)
        const end = 63 + Math.round(wave * .5)
        const column = frame + x
        rect(column, 35, 1, end - 34, wool[3])
        rect(column, 35, 1, 1, wool[5])
        rect(column, 36, 1, 8, wool[4])
        for (let y = 44; y < end - 2; y++) {
          const depth = (y - 44) / (end - 44)
          const u = x + depth * 2 * Math.sin(x * .15)
          const fold = Math.sin(u * .22) + .45 * Math.sin(u * .54 + depth) + .25 * Math.sin(u * .09)
          if (fold < -.96 + depth * .4) rect(column, y, 1, 1, wool[2])
          else if (fold > 1.02 + depth * .58) rect(column, y, 1, 1, wool[4])
        }
        rect(column, end - 3, 1, 1, wool[2])
        rect(column, end - 2, 1, 1, wool[4])
        rect(column, end - 1, 1, 1, wool[1])
        rect(column, end, 1, 1, wool[0])
      }
      // Turn back the foot corner within the cloth texture so the fold
      // and its visible edge move together when the blanket is pulled.
      const turn = narrow ? 9 : 15
      for (let row = 0; row < 21; row++) {
        const t = row / 21
        const edge = Math.round(turn * (1 - t) ** 1.4)
        const flap = Math.round(turn * .5 * Math.sin(Math.PI * t))
        pen.clearRect(frame, 35 + row, edge, 1)
        if (!edge && !flap) break
        rect(frame + edge, 35 + row, 1, 1, wool[1])
        rect(frame + edge + 1, 35 + row, flap, 1, wool[4])
        if (flap > 1) rect(frame + edge + 1, 35 + row, 1, 1, wool[5])
        rect(frame + edge + flap + 1, 35 + row, 1, 1, wool[2])
      }
      rect(frame + bed - 3, 36, 1, 23, wool[5])
      rect(frame + bed - 1, 35, 1, 28, wool[1])

      // Keep the painted cat and its exact hit mask from the room artwork.
      const source = document.createElement('canvas')
      source.width = width
      source.height = height
      const ctx = source.getContext('2d')
      ctx.drawImage(img, left, top, width, height, 0, 0, width, height)
      const pixels = ctx.getImageData(0, 0, width, height).data
      const colors = new Set(palette.cat.map(hex => parseInt(hex, 16)))
      for (let y = 20; y <= 42; y++) {
        for (let x = layout.cat - 8; x <= layout.cat + 38 && x < width; x++) {
          const i = 4 * (y * width + x)
          const color = pixels[i] * 65536 + pixels[i + 1] * 256 + pixels[i + 2]
          if (colors.has(color)) pen.drawImage(source, x, y, 1, 1, frame + width + x, y, 1, 1)
        }
      }
      return sheet.toDataURL('image/png').split(',')[1]
    }, { data, layout, palette })
    const output = 'assets/art/bed-' + layout.name + '-' + theme + '.png'
    await writeFile(output, Buffer.from(png, 'base64'))
    console.log(output)
  }
}
await browser.close()
