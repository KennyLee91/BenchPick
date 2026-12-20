import { start, output } from './browser.mjs'
import assert from 'node:assert/strict'
import { sample, speech } from '../src/sample.ts'
import { writeFileSync } from 'node:fs'
const { context, errors } = await start()
const runs = [
  ['ultralytics/yolov5', 3, 'CPU latency', 'Acc', false],
  ['ultralytics/ultralytics', 3, 'CPU latency', 'mAP', true],
  ['Megvii-BaseDetection/YOLOX', 2, 'Speed', 'mAP', false],
  ['openai/whisper', 1, 'VRAM', 'Relative speed', false],
  ['SYSTRAN/faster-whisper', 3, 'VRAM', 'Time', false],
]
async function check([repo, min, x, y, spread]) {
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  try {
    const response = await page.goto('https://github.com/' + repo, {
      waitUntil: 'domcontentloaded',
      timeout: 45000,
    })
    assert.equal(response.status(), 200)
    const triggers = page.locator('article .benchpick-trigger')
    await triggers.nth(min - 1).waitFor({ state: 'attached' })
    const count = await triggers.count()
    const trigger = triggers.nth(repo === 'ultralytics/yolov5' ? 2 : 0)
    await trigger.evaluate((el) => {
      for (let node = el.parentElement; node; node = node.parentElement)
        if (node.tagName === 'DETAILS') node.open = true
      el.scrollIntoView({ block: 'center' })
    })
    await trigger.locator('button').click()
    const app = page.locator('#benchpick-dialog')
    await app.locator('#recommend').waitFor()
    const goal = await app.locator('#x option:checked').textContent()
    const score = await app.locator('#y option:checked').textContent()
    console.log(repo, count, goal, score, await app.locator('#counts').innerText())
    assert.ok(goal.includes(x), goal)
    assert.ok(score.includes(y), score)
    assert.equal(await app.locator('#stress').count(), spread ? 1 : 0)
    if (repo === 'ultralytics/yolov5') {
      await app.locator('#limit').fill('3')
      assert.equal(await app.locator('h3').innerText(), 'EfficientNet_b2')
      assert.equal(await app.locator('#count').innerText(), '7 / 13')
    }
    if (repo === 'SYSTRAN/faster-whisper') {
      await app.locator('#limit').fill('4000')
      assert.equal(await app.locator('h3').innerText(), 'faster-whisper · int8')
      assert.equal(await app.locator('#count').innerText(), '1 / 7')
      await app.locator('#next').click()
      assert.equal(await app.locator('#limit').inputValue(), '4500')
    }
    if (spread) await app.locator('#stress').check()
    await page.screenshot({ path: output + '/' + repo.split('/')[1] + '.png' })
    await page.keyboard.press('Escape')
    assert.equal(await app.count(), 0)
    return { repo, count, goal, score }
  } finally {
    await page.close()
  }
}
async function verifySample() {
  const raw = sample.url
    .replace('github.com/', 'raw.githubusercontent.com/')
    .replace('/blob/', '/')
    .split('?')[0]
  const res = await context.request.get(raw, { timeout: 25000 })
  assert.equal(res.status(), 200)
  const lines = (await res.text()).split(/\r?\n/).slice(345, 376)
  const actual = lines
    .filter((s) => s.startsWith('| ['))
    .map((line) => {
      const cells = line
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim().replaceAll('*', ''))
      return [cells[0].split(']')[0].slice(1), cells[2], cells[3], ...cells.slice(5)]
    })
  assert.deepEqual(actual, sample.rows)
  const speechURL = speech.url
    .replace('github.com/', 'raw.githubusercontent.com/')
    .replace('/blob/', '/')
    .split('?')[0]
  const other = await context.request.get(speechURL, { timeout: 25000 })
  assert.equal(other.status(), 200)
  const measurements = (await other.text())
    .split(/\r?\n/)
    .slice(23, 30)
    .map((s) =>
      s
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim().replaceAll('\x60', '').replace('[^1]', '')),
    )
  assert.deepEqual(measurements, speech.rows)
  console.log('Pinned samples match all', actual.length + measurements.length, 'rows.')
}
try {
  const results = await Promise.allSettled([...runs.map(check), verifySample()])
  for (const r of results) if (r.status === 'rejected') console.error(r.reason)
  assert.ok(results.every((r) => r.status === 'fulfilled'))
  assert.deepEqual(errors, [])
  writeFileSync(output + '/live.json', JSON.stringify(results.map((r) => r.value).filter(Boolean), null, 2))
} finally {
  await context.close()
}
