import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'

// Ship direct entry points on static hosts without relying on SPA fallback rules.
const html = await readFile('dist/index.html', 'utf8')
for (const [, page] of html.matchAll(/<section id="(\w+)" hidden>/g)) {
  const tag = '<section id="' + page + '" hidden>'
  const title = html.split(tag)[1].match(/<h1\b[^>]*>([^<]+)<\/h1>/)[1]
  const content = html
    .replace('<title>Steven Mai</title>', '<title>' + title + ' · Steven Mai</title>')
    .replace('<section id="intro"', '<section hidden id="intro"')
    .replace(tag, '<section id="' + page + '">')
    .replace(/<nav [\s\S]*?<\/nav>/, nav => nav
      .replace(' aria-current="page"', '')
      .replace('href="/' + page + '">', 'href="/' + page + '" aria-current="page">'))
  if (page === 'missing') await writeFile('dist/404.html', content)
  else {
    await mkdir('dist/' + page, { recursive: true })
    await writeFile('dist/' + page + '/index.html', content)
  }
}

// Keep bookmarks to the original files working.
for (const dir of ['career', 'pics']) {
  await cp('assets/' + dir, 'dist/assets/' + dir, { recursive: true })
}
// The interactive bed loads its layered sprite sheets at runtime.
await mkdir('dist/assets/art', { recursive: true })
for (const layout of ['wide', 'mid', 'tall']) {
  for (const theme of ['day', 'night']) {
    const file = `bed-${layout}-${theme}.png`
    await cp('assets/art/' + file, 'dist/assets/art/' + file)
  }
}
for (const pkg of ['matter-js', '@fontsource-variable/source-serif-4']) {
  await cp('node_modules/' + pkg + '/LICENSE', 'dist/assets/' + pkg.split('/').at(-1) + '-LICENSE.txt')
}
await cp('assets/theme-fx-LICENSE.txt', 'dist/assets/theme-fx-LICENSE.txt')
