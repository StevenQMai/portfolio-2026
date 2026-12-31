# Steven Mai’s portfolio

Static HTML, CSS and browser JavaScript. Vite bundles the local font, sprites, and scripts. The site uses no server-side app, credentials, remote fonts, or third-party scripts at runtime. The photo album imports Matter.js only on the first drop.

## Development

Use Node.js 22.12+ or 24 and npm. Run `npm ci`, then `npm run dev`.

| Command | Purpose |
| --- | --- |
| `npm run lint` | ESLint for the application, scripts, and browser tests |
| `npm run build` | Create the static deployment in `dist/` |
| `npm run preview` | Serve the last build locally |
| `npm test` | Test the build with Playwright and axe in headless Chrome |
| `npm run screenshots` | Capture both themes at 1440 × 900 and 390 × 844 in `output/screenshots/` |

Build before testing or capturing screenshots. Tests start their own preview on port 4173. The screenshot script uses 4183. Both default to a locally installed Google Chrome. Set `CHROME_CHANNEL=chromium` to use Playwright’s Chromium after running `npx playwright install chromium`.

## Hosting

Deploy the contents of `dist/` at the domain root. The included Vercel configuration specifies the build command and output directory. Static hosting must serve directory index pages and use `404.html` for unknown paths. No application server or catch-all rewrite is needed.

The build generates entry pages for `/`, `/experience`, `/projects`, `/education`, `/pics`, and `/contact`. The site uses native links and the History API. The original résumé and full-size photos retain their URLs under `/assets/career/` and `/assets/pics/`.

## Content and controls

- Edit the copy, links, and album entries in `index.html`. The career sections reflect the bundled résumé. Update both when details change.
- To add a section, use the same section ID, path, and nav link pattern, with an h1 for its title. The build creates an entry for each hidden section. The intro is the default.
- Source Serif 4 and the color, motion, spacing, and texture settings live in `styles.css`. The time uses `America/New_York`. The theme follows the operating system until the visitor saves a preference.
- See [landscape prompts](docs/art.md) for the illustrated backgrounds. Each PNG shares a 640 × 122 grid with the ambient canvas. Map any new overlays to the same grid in `src/landscape.js`. The figure, cat, and icon strips in `assets/art/` use 19 × 18, 30 × 16, and 16 × 16 frames respectively.
- Select the coin to flip it. On the pics page, drop a photo and drag it, or focus it and use the arrow keys. Escape clears the scene. With reduced motion enabled, photos appear without falling.

### Pics room

The shelf follows the array order in `src/manga.js`. Move an entire entry to change its rank. Fill in `reflection`, `character`, `moment`, `takeaway` and `note` to replace the blank prompts. The `scene` key connects the illustration in `src/diorama.js`, the spine and sketch in `src/library.js`, and its sound in `src/sound.js`. The wall shelf takes over when the room crops the left bookcase.

Use the folded corners, swipe, or press the arrow keys to turn pages. Narrow screens show the picture and notes separately. Tap the illustration for its scene interaction, or leave a volume open for 17 seconds to see the student read. Escape, the close button, or a click outside returns the current volume to its shelf.

The room uses three pairs of pixel backgrounds in `assets/art/room-*.webp`. In `styles.css`, room coordinates start at the top left of the central 480 × 240, 336 × 266 or 216 × 330 area. The extra artwork on each side fills wider screens. Keep the window transparent so the seasonal landscape can show through.

The bed layers the room backgrounds with lossless sprite sheets in `assets/art/bed-{wide,mid,tall}-{day,night}.png`. `node scripts/room-bed.mjs` regenerates them from the room art: each sheet holds a brushed steel frame with a mattress and pillows, a separate wool blanket and the sleeping cat. Drag anywhere on the blanket to pull the fabric into folds, tap the cloth or use the arrow keys while `#blanket` is focused for a tuck/uncover assist, and click exposed cat pixels to pet the cat. The folds resize with the room and persist for the visit. `scripts/routes.js` copies the bed sheets into `dist/assets/art/` during the build.

The wall clock uses Atlanta time. The monitor displays StevenQMai’s public GitHub contributions. The Vercel function in `api/activity.js` refreshes them with a six-hour shared cache. Static hosting and offline previews use `src/activity.json`.

The footer speaker turns on ambient music and effects for the current visit. Web Audio generates them locally after a click. Playback fades out when the tab is hidden or Spotify is playing.

The room speakers load Spotify's embedded player on hover, click, or tap. Hover to preview, click to keep playing, and click again or press Escape to stop. Each song uses a Spotify track embed so its cover stays paired with its audio. Keep the ordered track IDs in `src/speakers.js` in sync with the linked playlist in `index.html` when changing songs. Spotify controls track availability and preview length. If autoplay is blocked, press Play in the embedded player.
