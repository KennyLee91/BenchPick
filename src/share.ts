import { arrow, fmt, html, test, type View } from './chart.ts'
import type { Input, Settings } from './model.ts'
declare const REPLAY_CODE: string

const md = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/([\\`*_\[\]()|~!#])/g, '\\$1')
    .replace(/[\r\n]/g, ' ')
export function markdown(v: View) {
  const { s, data, a, b, winner, frontier, ties, eligible, rows, zh } = v
  const t = (en: string, cn: string) => (zh ? cn : en)
  const { source, url } = data.input
  const link = url
    ? '[' + md(source) + '](<' + url.replace(/</g, '%3C').replace(/>/g, '%3E') + '>)'
    : md(source)
  const lines = [
    '### BenchPick · ' + link,
    '',
    '**' +
      md(a.title) +
      ' ' +
      test(s.xGoal) +
      ' ' +
      fmt(s.limit) +
      '** · ' +
      md(b.title) +
      ' ' +
      arrow(s.yGoal),
    '',
    winner
      ? t('Best eligible result', '符合条件的最佳结果') +
        ' — **' +
        ties.map((p) => md(p.name)).join(', ') +
        '** (' +
        fmt(winner.x) +
        ' / ' +
        fmt(winner.y) +
        ')'
      : t('No eligible rows.', '没有符合条件的行。'),
    '',
    t('Eligible', '符合条件') +
      ' ' +
      eligible.length +
      '/' +
      rows.length +
      ' · ' +
      t('Skipped', '已跳过') +
      ' ' +
      (data.labels.length - rows.length) +
      ' · ' +
      (s.stress
        ? t(
            'Adverse ± endpoints (missing spreads treated as zero).',
            '采用 ± 不利端点，缺少波动值时按零处理。',
          )
        : t('Central values as reported.', '使用表中报告的中心值。')),
    '',
    '| ' +
      t('Pareto frontier', '帕累托前沿') +
      ' | ' +
      md(a.title) +
      ' | ' +
      md(b.title) +
      ' | ' +
      t('Eligible', '符合条件') +
      ' |',
    '| :--- | ---: | ---: | :---: |',
    ...frontier.map(
      (p) =>
        '| ' +
        md(p.name) +
        ' | ' +
        fmt(p.x) +
        ' | ' +
        fmt(p.y) +
        ' | ' +
        (eligible.includes(p) ? '✓' : '—') +
        ' |',
    ),
    '',
    t(
      'Two metrics only. Check the original hardware, dataset and protocol before comparing.',
      '仅比较两项指标。请核对原始硬件、数据集与评测方法。',
    ),
  ]
  return lines.join('\n')
}

export function download(name: string, contents: string, mime: string) {
  const blob = new Blob([contents], { type: mime + ';charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

export function snapshot(input: Input, settings: Settings, zh: boolean) {
  const code = REPLAY_CODE || document.getElementById('benchpick-app')!.textContent!
  const state = JSON.stringify({ input, settings, zh })
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
  return (
    '<!doctype html><html lang="' +
    (zh ? 'zh-CN' : 'en') +
    '"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'\">" +
    '<title>BenchPick · ' +
    html(input.source) +
    '</title></head><body style="margin:0">' +
    '<div id="benchpick"></div><script id="benchpick-state" type="application/json">' +
    state +
    '</script>' +
    '<script id="benchpick-app">' +
    code.replace(/<\\?\/script/gi, '<\\/script') +
    '</script></body></html>'
  )
}
