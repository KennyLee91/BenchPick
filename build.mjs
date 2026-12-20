import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { zipSync } from 'fflate'
import { PNG } from 'pngjs'

mkdirSync('dist', { recursive: true })
const bundle = async (entry, replay = '') =>
  (
    await build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      target: 'chrome116',
      minify: true,
      loader: { '.css': 'text' },
      define: { REPLAY_CODE: JSON.stringify(replay) },
    })
  ).outputFiles[0].text
const viewer = await bundle('src/viewer.ts')
const html =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BenchPick · Explore GitHub benchmark tables</title><meta name="description" content="Which model fits a 3 ms budget? Try a real benchmark, paste your own table, and export an interactive Pareto chart."><meta property="og:image" content="https://kennylee91.github.io/BenchPick/social.png"></head><body style="margin:0"><div id="benchpick"></div>'
writeFileSync('BenchPick.html', html + '<script id="benchpick-app">' + viewer + '</script></body></html>')
copyFileSync('BenchPick.html', 'docs/index.html')
writeFileSync('dist/index.html', html + '<script src="viewer.js"></script></body></html>')
writeFileSync('dist/viewer.js', await bundle('src/viewer.ts', viewer))
writeFileSync('dist/content.js', await bundle('src/content.ts', viewer))
copyFileSync('src/open.js', 'dist/open.js')
copyFileSync('manifest.json', 'dist/manifest.json')

function icon(size) {
  const png = new PNG({ width: size, height: size })
  const distance = (x, y, a, b, c, d) => {
    const t = Math.max(
      0,
      Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)),
    )
    return Math.hypot(x - a - (c - a) * t, y - b - (d - b) * t)
  }
  for (let i = 0; i < size * size; i++) {
    const sum = [0, 0, 0, 0]
    for (let j = 0; j < 16; j++) {
      const x = (((i % size) + ((j % 4) + 0.5) / 4) * 32) / size,
        y = ((Math.floor(i / size) + (Math.floor(j / 4) + 0.5) / 4) * 32) / size
      if (Math.hypot(Math.max(0, Math.abs(x - 16) - 7), Math.max(0, Math.abs(y - 16) - 7)) > 9) continue
      let color = [7, 91, 77]
      if (Math.min(distance(x, y, 7, 23, 14, 12), distance(x, y, 14, 12, 24, 8)) < 1.2)
        color = [155, 242, 194]
      if (
        [
          [7, 23],
          [14, 12],
          [24, 8],
        ].some(([a, b]) => Math.hypot(x - a, y - b) < 2.6)
      )
        color = [255, 255, 255]
      if (Math.hypot(x - 23, y - 20) < 2.4) color = [88, 173, 152]
      color.forEach((v, k) => (sum[k] += v))
      sum[3]++
    }
    for (let k = 0; k < 3; k++) png.data[i * 4 + k] = Math.round(sum[k] / (sum[3] || 1))
    png.data[i * 4 + 3] = Math.round((sum[3] * 255) / 16)
  }
  return PNG.sync.write(png)
}
const icons = [16, 32, 48, 128].map((n) => {
  const name = 'icon' + n + '.png'
  writeFileSync('dist/' + name, icon(n))
  return name
})
const files = ['manifest.json', 'content.js', 'viewer.js', 'index.html', 'open.js', ...icons]
writeFileSync(
  'BenchPick.zip',
  zipSync(Object.fromEntries(files.map((f) => [f, readFileSync('dist/' + f)])), {
    mtime: new Date(2026, 0, 1),
  }),
)
console.log('Built dist/, BenchPick.zip and BenchPick.html')
