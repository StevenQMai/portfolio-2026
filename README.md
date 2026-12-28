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

The build generates entry pages for `/`, `/experience`, `/projects`, `/education`, `/pics`, `/contact`, and `/terminal`. The site uses native links and the History API. The original résumé and full-size photos retain their URLs under `/assets/career/` and `/assets/pics/`.

## Content and controls

- Edit the copy, links, and album entries in `index.html`. The career sections reflect the bundled résumé. Update both when details change. The terminal reads its contacts, file list, and destinations from the page.
- To add a section, use the same section ID, path, and nav link pattern, with an h1 for its title. The build creates an entry for each hidden section. The intro is the default.
- Source Serif 4 and the color, motion, spacing, and texture settings live in `styles.css`. The time uses `America/New_York`. The theme follows the operating system until the visitor saves a preference.
- See [landscape prompts](docs/art.md) for the illustrated backgrounds. Each PNG shares a 640 × 122 grid with the ambient canvas. Map any new overlays to the same grid in `src/landscape.js`. The figure, cat, and icon strips in `assets/art/` use 19 × 18, 30 × 16, and 16 × 16 frames respectively.
- Select the coin to flip it. On the pics page, drop a photo and drag it, or focus it and use the arrow keys. Escape clears the scene. With reduced motion enabled, photos appear without falling.
- Choose terminal, type from the page background, or press `?` for help. Commands include `resume`, `contact`, `pics`, `github`, `theme`, `toggle`, `dark`, `light`, `help`, and `clear`. The `trail` command opts into the old mouse trail and word hover behavior. Use the arrows, Enter, and Escape in the contact menu. Direct shortcuts include `linkedin`, `instagram`, `email`, and `phone`.
