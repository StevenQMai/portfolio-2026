import { chromium } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

// The frame extends four pixels left of the draggable blanket and continues
// past its right edge to the headboard. Only the frame changes the footprint.
const layouts = [
  { name: 'wide', left: 513, top: 121, bed: 120, cat: 68, frame: 174 },
  { name: 'mid', left: 251, top: 140, bed: 134, cat: 51, frame: 187 },
  { name: 'tall', left: 227, top: 208, bed: 60, cat: 17, frame: 92 }
]
const palettes = {
  day: {
    cat: ['fa9c35', 'ffca62', 'ac4a2d', '773d30', 'db6533', '272337', 'ffe8a6', 'fff5df'],
    oak: ['302337', '543044', '834539', 'ad6240', 'dc9050', 'ffcf7e'],
    linen: ['564154', '99808a', 'ceb4a5', 'ead4b3', 'fff0ce', 'fffbdc'],
    wool: ['462337', '772c3c', 'a6373e', 'bd4541', 'd75b49', 'f38a60']
  },
  night: {
    cat: ['c97f33', 'cda457', '8b3e2d', '61342f', 'b05432', '222035', 'cdbb8c', 'cdc6b9'],
    oak: ['121326', '272039', '492b40', '69384a', '985052', 'c87862'],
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
      const { oak, linen, wool } = palette
      const narrow = layout.name === 'tall'
      const head = frame - 10
      const back = bed - (narrow ? 16 : 23)

      // The backboard hides the old cushion baked into the wall art.
      rect(back, 16, frame - back, 49, oak[0])
      rect(back + 1, 17, head - back, 44, oak[2])
      rect(back + 1, 17, head - back, 2, oak[4])
      rect(back + 2, 19, head - back, 1, oak[3])
      for (let x = back + 8; x < head; x += 9) {
        rect(x, 21, 1, 15, oak[1])
        rect(x + 1, 21, 1, 15, oak[3])
      }
      const cap = narrow ? 10 : 2
      rect(head - 1, cap, 11, 66 - cap, oak[0])
      rect(head, cap + 1, 8, 64 - cap, oak[2])
      rect(head + 1, cap + 1, 3, 62 - cap, oak[3])
      rect(head - 4, cap, 14, 6, oak[0])
      rect(head - 3, cap + 1, 12, 1, oak[5])
      rect(head - 3, cap + 2, 12, 2, oak[4])
      rect(head - 3, cap + 4, 12, 1, oak[2])

      // A single continuous mattress, with a welt around the top face,
      // short creases in the fitted sheet and a shadow above the side rail.
      rect(3, 35, head, 31, linen[0])
      rect(4, 36, head - 2, 28, linen[2])
      rect(4, 36, head - 2, 9, linen[4])
      rect(5, 36, head - 4, 1, linen[5])
      rect(4, 44, head - 2, 1, linen[3])
      rect(4, 46, head - 2, 15, linen[3])
      rect(5, 46, head - 4, 1, linen[4])
      rect(4, 63, head - 2, 1, linen[1])
      rect(layout.cat + 1, 34, 32, 1, linen[1])
      for (let x = 14; x < head - 5; x += 19) {
        rect(x, 46, 2, 3, linen[2])
        rect(x + 1, 49, 1, 2, linen[2])
        rect(x - 1, 47, 1, 3, linen[4])
        rect(x + 6, 59, 4, 1, linen[2])
      }

      // Two offset pillows with stepped corners and a stitched case opening.
      function pillow(x, y, w, h, light) {
        rect(x + 2, y + h - 1, w - 3, 3, linen[1])
        rect(x + 1, y + 1, w - 2, h - 2, linen[0])
        rect(x + 3, y, w - 6, h, linen[0])
        rect(x, y + 3, w, h - 6, linen[0])
        rect(x + 1, y + 3, w - 2, h - 6, linen[light - 1])
        rect(x + 2, y + 2, w - 4, h - 4, linen[light - 1])
        rect(x + 3, y + 1, w - 6, h - 2, linen[light - 1])
        rect(x + 2, y + 3, w - 4, h - 7, linen[light])
        rect(x + 4, y + 2, w - 8, 2, linen[5])
        rect(x + 4, y + h - 3, w - 8, 2, linen[2])
        rect(x + w - 6, y + 2, 1, h - 4, linen[2])
        rect(x + w - 5, y + 3, 1, h - 7, linen[5])
        rect(x + 2, y + 5, 3, 1, linen[light - 1])
      }
      pillow(back + 5, 18, head - back - 6, 17, 3)
      pillow(back + 1, 26, head - back - (narrow ? 3 : 9), 15, 4)

      // Square feet and a solid oak rail with end grain and brass pegs.
      rect(0, 65, frame, 13, oak[0])
      rect(1, 66, frame - 2, 9, oak[2])
      rect(1, 66, frame - 2, 1, oak[5])
      rect(1, 67, frame - 2, 2, oak[4])
      rect(1, 69, frame - 2, 4, oak[3])
      for (let x = 13; x < frame - 20; x += 23) {
        rect(x, 71, 8, 1, oak[2])
        rect(x + 6, 70, 6, 1, oak[4])
      }
      for (const x of [1, frame - 11]) {
        rect(x, 66, 10, 18, oak[0])
        rect(x + 1, 67, 7, 15, oak[2])
        rect(x + 1, 67, 5, 8, oak[3])
        rect(x + 1, 67, 7, 1, oak[4])
        rect(x + 2, 78, 2, 4, oak[3])
        rect(x + 3, 70, 3, 3, oak[1])
        rect(x + 3, 70, 2, 2, oak[5])
      }

      // One plain wool blanket. Broad folds and the woven hem travel with
      // the existing mesh. The top edge stays at the cat's contact line.
      for (let x = 0; x < bed; x++) {
        const wave = Math.sin(x * .19) + .5 * Math.sin(x * .37)
        const end = 69 + Math.round(wave)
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
      rect(frame + bed - 3, 36, 1, 29, wool[5])
      rect(frame + bed - 1, 35, 1, 33, wool[1])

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
