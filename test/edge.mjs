import { start, output, demo } from './browser.mjs'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { unzipSync } from 'fflate'
import assert from 'node:assert/strict'

const zip = unzipSync(readFileSync('BenchPick.zip'))
const dir = resolve(output, 'unpacked')
mkdirSync(dir, { recursive: true })
for (const [name, bytes] of Object.entries(zip)) {
  assert.match(name, /^[a-z0-9]+\.(png|json|js|html)$/)
  writeFileSync(resolve(dir, name), bytes)
}
const { context, page, errors } = await start('en-US', dir)
const loc = (q) => page.locator(q)
const click = async (q) => loc(q).click()
const name = async (expected) => assert.equal(await loc('#recommend h3').innerText(), expected)
const file = async (id) => {
  await click('#export')
  const event = page.waitForEvent('download', { timeout: 5000 })
  await click('#' + id)
  const d = await event
  const path = resolve(output, d.suggestedFilename())
  await d.saveAs(path)
  return path
}
const openReport = async (path) => {
  await page.goto(pathToFileURL(path).href)
  await loc('#recommend').waitFor()
}
try {
  await page.goto(demo)
  await name('EfficientNet_b2')
  await page.screenshot({ path: output + '/demo.png' })
  await loc('#chart g[data-id="2"]').hover()
  assert.match(await loc('#tooltip').innerText(), /YOLOv5m-cls/)
  await click('#chart g[data-id="2"]')
  await name('YOLOv5m-cls')
  assert.match(await loc('#recommend .tag').innerText(), /Dominated/)
  await click('#back')
  await click('#next')
  await name('EfficientNet_b3')
  assert.equal(await loc('#limit').inputValue(), '3.92')
  const report = await file('interactive')
  await openReport(report)
  await name('EfficientNet_b3')
  await loc('#limit').fill('3')
  await name('EfficientNet_b2')
  await openReport(await file('interactive'))
  await name('EfficientNet_b2')
  const svg = readFileSync(await file('svg'), 'utf8')
  assert.match(svg, /EfficientNet_b2/)
  assert.match(svg, /7b7e2590c33/)
  assert.doesNotMatch(svg, /NaN|Infinity|<script/)
  await click('#audit')
  assert.equal(await loc('tbody tr').count(), 13)
  await click('tbody [data-id="0"]')
  await name('YOLOv5n-cls')
  await page.keyboard.press('Escape')
  await name('EfficientNet_b2')
  await click('#swap')
  assert.equal(await loc('#x').inputValue(), '1')
  await click('#yGoal')
  assert.match(await loc('#yGoal').innerText(), /Max/)
  await click('#reset')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('#lang')
  await name('EfficientNet_b2')
  const [w, scroll, chart, plot] = await loc('.app').evaluate((el) => [
    el.clientWidth,
    el.scrollWidth,
    el.querySelector('#chart').clientWidth,
    el.querySelector('#chart>svg').getBoundingClientRect().width,
  ])
  assert.ok(scroll <= w + 1 && plot <= chart + 1)
  await page.screenshot({ path: output + '/mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1380, height: 900 })
  await page.screenshot({ path: output + '/chinese.png' })
  await click('#lang')
  await click('#paste')
  await click('#speech')
  await name('faster-whisper · int8')
  await click('#next')
  await name('faster-whisper (batch_size=8) · int8')
  await click('#paste')
  await loc('#raw').fill('invalid')
  await click('#apply')
  assert.ok(await loc('#error').innerText())
  const tricky = '</script><i>literal text</i>'
  await loc('#raw').fill('Method|Time (ms)|Accuracy (%)\n' + tricky + '|2.8 ± 0.3|89\nB|2200 µs|88\nC|—|94')
  await click('#apply')
  await loc('#limit').fill('3')
  await name(tricky)
  assert.match(await loc('#counts').innerText(), /1 skipped/)
  await loc('#stress').check()
  await name('B')
  await openReport(await file('interactive'))
  await name('B')
  assert.equal(await loc('#stress').isChecked(), true)
  await loc('#stress').uncheck()
  await name(tricky)
  assert.equal(await loc('h3 i').count(), 0)
  const svg2 = readFileSync(await file('svg'), 'utf8')
  assert.match(svg2, /&lt;\/script&gt;/)
  assert.doesNotMatch(svg2, /<i>/)
  console.log('Offline viewer, input, stress mode, HTML round trip, SVG and mobile layout passed.')
  const table =
    '<table><thead><tr><th rowspan="2">Model</th><th colspan="2">ImageNet</th></tr><tr><th>Latency<br>(ms)</th><th>Acc<sup>top1</sup></th></tr></thead><tbody><tr><td>Alpha</td><td>1</td><td>90</td></tr><tr><td>Beta</td><td>2</td><td>95</td></tr></tbody></table>'
  const github = 'https://github.com/example/bench'
  await context.route('https://github.com/**', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body:
        '<!doctype html><html><body><article class="markdown-body"><h2 id="benchmark">Evaluation</h2>' +
        table +
        '<table><tr><td>text</td></tr></table></article></body></html>',
    }),
  )
  await page.goto(github)
  await loc('.benchpick-trigger').waitFor()
  assert.equal(await loc('.benchpick-trigger').count(), 1)
  await click('.benchpick-trigger button')
  await name('Beta')
  await loc('#limit').fill('1')
  await name('Alpha')
  assert.equal(await loc('.source a').getAttribute('href'), github + '#benchmark')
  await context.grantPermissions([], { origin: 'https://github.com' })
  await click('#export')
  await click('#copy')
  assert.match(await loc('#manual').inputValue(), /\*\*Alpha\*\*/)
  await click('#dismiss')
  const active = await file('interactive')
  await page.keyboard.press('Escape')
  assert.equal(await loc('#benchpick-dialog').count(), 0)
  await page.evaluate((html) => {
    history.pushState({}, '', location.pathname + '/blob/main/README.md')
    document.querySelector('article').innerHTML = html.replace('Beta', 'Gamma')
    document.dispatchEvent(new Event('turbo:load'))
  }, table)
  await click('.benchpick-trigger button')
  await name('Gamma')
  await page.evaluate(() => {
    history.pushState({}, '', '/example/bench/issues')
    document.dispatchEvent(new Event('turbo:load'))
  })
  await loc('#benchpick-dialog').waitFor({ state: 'detached' })
  await openReport(active)
  await name('Alpha')
  await loc('#limit').fill('2')
  await name('Beta')
  const worker =
    context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker', { timeout: 5000 }))
  const url = new URL('index.html', worker.url()).href
  await page.goto(url)
  await name('EfficientNet_b2')
  await openReport(await file('interactive'))
  await name('EfficientNet_b2')
  assert.deepEqual(errors, [])
  console.log(
    'Extension loaded from ZIP, grouped headers, Markdown, SPA navigation and exported viewer passed.',
  )
} finally {
  await context.close()
}
