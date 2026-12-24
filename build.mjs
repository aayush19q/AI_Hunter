import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
const read = (path) => readFileSync(path, 'utf8')
const data = (path, type) => 'data:' + type + ';base64,' + readFileSync(path).toString('base64')
const audio = Object.fromEntries(
  ['step', 'lab', 'pickup'].map((k) => [k, data('assets/' + k + '.mp3', 'audio/mpeg')]),
)
const output = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  format: 'iife',
  legalComments: 'inline',
  minify: true,
  define: { AUDIO: JSON.stringify(audio) },
})
const css = read('src/style.css')
  .replace('HERO', () => data('assets/hunter.png', 'image/png'))
  .replace(/FONT\((.+?),(\d+)\)/g, (_, font, weight) =>
    data(
      'node_modules/@fontsource/' + font + '/files/' + font + '-latin-' + weight + '-normal.woff2',
      'font/woff2',
    ),
  )
const licenses = ['three', 'anton', 'ibm-plex-mono', 'rajdhani']
  .map((n) => read('licenses/' + n + '.txt'))
  .join('\n')
writeFileSync(
  'index.html',
  read('src/template.html')
    .replace('/*CSS*/', () => css)
    .replace('/*JS*/', () => output.outputFiles[0].text.replaceAll('</script', '<\\/script'))
    .replace('LICENSES', () => licenses.replaceAll('--', '—')),
)
