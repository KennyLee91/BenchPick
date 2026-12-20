import { start, demo, output } from './browser.mjs'
import { PNG } from 'pngjs'
import gifenc from 'gifenc'
import { writeFileSync } from 'node:fs'
import { mark } from '../src/icons.ts'
import { analyze, defaults } from '../src/model.ts'
import { view, plot } from '../src/chart.ts'
import { sample } from '../src/sample.ts'

const { GIFEncoder, quantize, applyPalette } = gifenc
const { context, page } = await start()
const gif = GIFEncoder()
const $ = (q) => page.locator(q)
try {
  await page.setViewportSize({ width: 1184, height: 844 })
  await page.goto(demo + '?lang=en')
  await $('.app').screenshot({ path: 'docs/preview.png' })
  // Capture actual states of the local viewer with a pointer so the click targets are visible.
  await page.evaluate(() => {
    const p = document.createElement('div')
    p.id = 'pointer'
    p.style.cssText =
      'width:25px;height:29px;position:fixed;pointer-events:none;filter:drop-shadow(0 1px 2px #13332e55);z-index:100;left:-50px'
    p.innerHTML =
      '<svg viewBox="0 0 25 30"><path fill="#122e2b" stroke="white" stroke-width="2" d="M2 2L3 24L9 19L14 28L19 25L14 16L22 15Z"/></svg>'
    document.body.append(p)
    window.addEventListener('mousemove', (e) => {
      p.style.left = e.clientX - 2 + 'px'
      p.style.top = e.clientY - 2 + 'px'
    })
  })
  async function frame(delay) {
    const { width, height, data } = PNG.sync.read(await page.screenshot({ animations: 'disabled' }))
    const palette = quantize(data, 160)
    gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay })
  }
  await frame(1450)
  const slider = await $('#slider').boundingBox()
  for (const n of [2.6, 2.3, 1.9, 1.5, 1, 0.6, 0.95, 1.4, 1.8, 2.2, 2.6, 3]) {
    await page.mouse.move(slider.x + 8 + ((slider.width - 16) * (n - 0.38)) / (11.34 - 0.38), slider.y + 6)
    await $('#limit').fill(String(n))
    await $('#limit').blur()
    await frame(n === 0.6 || n === 1.4 || n === 3 ? 850 : 100)
  }
  await $('#next').hover()
  await frame(700)
  await $('#next').click()
  await frame(1700)
  await $('#audit').hover()
  await frame(450)
  await $('#audit').click()
  await frame(1300)
  await page.keyboard.press('Escape')
  await $('#export').click()
  await $('#interactive').hover()
  await frame(1400)
  gif.finish()
  writeFileSync('docs/demo.gif', gif.bytes())
  await page.goto(demo + '?lang=zh')
  await $('.app').screenshot({ path: output + '/preview-zh.png' })
  await page.goto(demo + '?example=speech&lang=en')
  await $('.app').screenshot({ path: 'docs/speech.png' })
  const data = analyze(sample)
  await page.setViewportSize({ width: 1280, height: 640 })
  for (const zh of [false, true]) {
    const graph = plot(view(data, { ...defaults(data), limit: 3 }, zh))
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      *{box-sizing:border-box}
      body{margin:0;background:#093c36;color:white;font:22px "Segoe UI","Microsoft YaHei",sans-serif;display:flex;align-items:center;gap:32px;padding:48px;width:1280px;height:640px}
      header{position:absolute;top:54px;left:52px;display:flex;align-items:center;gap:12px;font-weight:700;letter-spacing:-1px;font-size:34px}header svg{width:46px;height:46px}
      main{width:470px;padding:0 0 0 8px}h1{font-weight:720;line-height:1.08;letter-spacing:-2px;font-size:61px;margin:25px 0 30px}em{font-style:normal;color:#8ee9c1}p{line-height:1.5;color:#ceebe1;margin:0;max-width:410px;font-size:23px}
      section{flex:1;border-radius:24px;background:white;color:#17332d;padding:24px;box-shadow:0 20px 46px #06232038}section svg{width:100%;height:auto}
      b{font-size:16px;font-weight:600}label{display:flex;align-items:center;justify-content:space-between;padding:0 12px 12px;color:#52726b}
      aside{background:#e4f6ed;padding:20px;border-radius:14px;display:flex;justify-content:space-between;font-weight:650;align-items:center;color:#075949;font-size:23px;margin-top:20px}
      footer{position:absolute;bottom:51px;left:56px;color:#a9dbca;font-size:18px}
    </style><header>${mark}BenchPick</header><main><h1>${zh ? '只有 <em>3 ms</em>，<br>选哪个模型？' : 'Which model<br>fits a <em>3 ms</em><br>budget?'}</h1><p>${zh ? '在 GitHub 性能表里拖动滑块，<br>看延迟和准确率如何取舍。' : 'Explore the trade-off between latency and accuracy in a GitHub table.'}</p></main>
    <section><label><b>ultralytics/yolov5</b><b>ImageNet-1K · 13 models</b></label>${graph}<aside>EfficientNet_b2 <span>2.39 ms  ·  76.6%</span></aside></section>
    <footer>github.com/KennyLee91/BenchPick</footer>`)
    await page.screenshot({ path: zh ? output + '/social-zh.png' : 'docs/social.png' })
  }
} finally {
  await context.close()
}
