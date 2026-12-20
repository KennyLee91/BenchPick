import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const demo = pathToFileURL(resolve('BenchPick.html')).href
export const output = resolve('test/output')
mkdirSync(output, { recursive: true })
export async function start(locale = 'en-US', dir = resolve('dist')) {
  const context = await chromium.launchPersistentContext('', {
    channel: process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chromium'),
    args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir],
    viewport: { width: 1380, height: 900 },
    locale,
    headless: true,
    acceptDownloads: true,
  })
  const errors = []
  const collect = (p) => {
    p.on('pageerror', (e) => {
      console.log(e.message)
      errors.push(e.message)
    })
    p.on('console', (m) => {
      if (m.type() === 'error' && m.location().url.startsWith('chrome-extension://')) errors.push(m.text())
    })
  }
  context.on('page', collect)
  context.pages().forEach(collect)
  const page = context.pages()[0] || (await context.newPage())
  page.setDefaultTimeout(8500)
  return { context, page, errors }
}
