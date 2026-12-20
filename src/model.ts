export type Goal = 'min' | 'max'
export type Input = { headers: string[]; rows: string[][]; source: string; url: string }
export type Reading = { value: number; spread: number; raw: string; approximate: boolean }
export type Metric = {
  index: number
  title: string
  goal: Goal
  values: (Reading | null)[]
}
export type Settings = {
  x: number
  y: number
  xGoal: Goal
  yGoal: Goal
  limit: number
  stress: boolean
}
export type Data = { input: Input; metrics: Metric[]; labels: string[] }
export type Point = { id: number; name: string; x: number; y: number; a: Reading; b: Reading }
export const MAX_ROWS = 2000
export const MAX_COLS = 64

// Conversion only within the same dimension. Empty cells and unsupported intervals stay missing.
type Unit = [dimension: string, scale: number, suffix: string]
const units: Record<string, Unit> = {
  '': ['number', 1, ''],
  '%': ['percent', 1, '%'],
  x: ['ratio', 1, '×'],
  s: ['time', 1, 's'],
  ms: ['time', 0.001, 'ms'],
  μs: ['time', 0.000001, 'μs'],
  ns: ['time', 1e-9, 'ns'],
  min: ['time', 60, 'min'],
  h: ['time', 3600, 'h'],
  fps: ['frames', 1, 'FPS'],
  'tok/s': ['tokens', 1, 'tok/s'],
  k: ['count', 1e3, 'K'],
  M: ['count', 1e6, 'M'],
  B: ['count', 1e9, 'B'],
  G: ['count', 1e9, 'G'],
  T: ['count', 1e12, 'T'],
  $: ['usd', 1, '$'],
}
for (const [n, prefix] of ['K', 'M', 'G', 'T'].entries()) {
  for (const binary of [false, true]) {
    for (const rate of ['', '/s']) {
      const name = prefix + (binary ? 'i' : '') + 'B' + rate
      units[name] = ['bytes' + rate, (binary ? 1024 : 1000) ** (n + 1), name]
    }
  }
}
function unit(token: string): Unit | undefined {
  const t = token
    .replace(/^(us|µs)$/i, 'μs')
    .replace(/^×$/, 'x')
    .replace(/^sec(?:onds?)?$/i, 's')
    .replace(/^tokens?\/s$/i, 'tok/s')
    .replace(/^K$/, 'k')
    .replace(/^FPS$/i, 'fps')
  return Object.hasOwn(units, t) ? units[t] : undefined
}
const numberPattern = String.raw`[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?`
const readingPattern = new RegExp(
  '^([~≈]?)\\s*(\\$?)\\s*(' +
    numberPattern +
    ')\\s*([a-zA-Zμµ%×/$]*)(?:\\s*(?:±|\\+/-)\\s*(' +
    numberPattern +
    ')\\s*([a-zA-Zμµ%×/$]*))?$',
  'u',
)
export function parseReading(text: string) {
  const raw = text.trim()
  const duration = /^(?:(\d+)h\s*)?(\d+)m\s*(\d+(?:\.\d+)?)s$/.exec(raw)
  if (duration) {
    const seconds = Number(duration[1] || 0) * 3600 + Number(duration[2]) * 60 + Number(duration[3])
    if (Number(duration[3]) >= 60 || (duration[1] && Number(duration[2]) >= 60) || !Number.isFinite(seconds))
      return null
    return { raw, value: seconds, spread: 0, approximate: false, u: units.s }
  }
  const m = readingPattern.exec(
    raw
      .replace(/−/g, '-')
      .replace(/[*†‡]+$/, '')
      .trim(),
  )
  if (!m || (m[2] && m[4])) return null
  const value = Number(m[3].replaceAll(',', ''))
  const spread = Number((m[5] ?? '0').replaceAll(',', ''))
  const u = unit(m[2] || m[4] || m[6] || '')
  const delta = m[6] ? unit(m[6]) : u
  if (!u || !delta || u[0] !== delta[0] || !Number.isFinite(value) || !Number.isFinite(spread) || spread < 0)
    return null
  return { raw, value, spread: spread * (delta[1] / u[1]), approximate: !!m[1], u }
}
const clean = (n: number) => +n.toPrecision(14)
export function inferGoal(title: string): Goal {
  if (/[↓⇩]/.test(title)) return 'min'
  if (/[↑⇧]/.test(title)) return 'max'
  if (/\/(s|sec|second)\b|per second|throughput|带宽|吞吐/i.test(title)) return 'max'
  return /latency|runtime|duration|time\b|loss|error|\b[wm]er\b|rmse|mae\b|abs.rel|perplexity|\bppl\b|params?|parameters|flops|macs\b|memory|v?ram\b|size|power|energy|cost|price|\b(?:[μµu]?s|ms|ns|[kmg]i?b)\b|耗时|时延|延迟|参数|显存|内存|误差|错误率|损失|成本/i.test(
    title,
  )
    ? 'min'
    : 'max'
}
function headerUnit(title: string) {
  const m =
    /(?:^|[\s([/])(μs|µs|us|ms|ns|s|sec|fps|[KMGT]i?B(?:\/s)?|[kKMBGT]|tokens?\/s|tok\/s|×|x)(?=$|[\s)\]])/.exec(
      title,
    )
  if (m && !(/\/s\b/.test(title) && m[1] === 's')) return unit(m[1])
  if (title.includes('%')) return units['%']
  if (title.includes('$')) return units['$']
}
function metric(input: Input, index: number): Metric | undefined {
  const title = input.headers[index]
  const readings = input.rows.map((row) => parseReading(row[index]))
  const declared = headerUnit(title)
  const dimensions = new Set(readings.filter((r) => r && r.u[0] !== 'number').map((r) => r!.u[0]))
  if (!declared && dimensions.size > 1) return
  const explicit = readings.find((r) => r && r.u[0] !== 'number')?.u
  // A column with no declared unit must not silently mix bare numbers and physical quantities.
  if (!declared && explicit && readings.some((r) => r && r.u[0] === 'number')) return
  const display = declared || explicit || units['']
  const values = readings.map((r) => {
    if (!r || (r.u[0] !== 'number' && r.u[0] !== display[0])) return null
    const ratio = r.u[0] === 'number' ? 1 : r.u[1] / display[1]
    const value = clean(r.value * ratio),
      spread = clean(r.spread * ratio)
    if (
      !Number.isFinite(value) ||
      !Number.isFinite(spread) ||
      Math.max(Math.abs(value), spread) > 1e100 ||
      (value !== 0 && Math.abs(value) < 1e-100)
    )
      return null
    return { raw: r.raw, value, spread, approximate: r.approximate }
  })
  if (values.filter(Boolean).length < 2) return
  const name = title + (!declared && explicit ? ' (' + display[2] + ')' : '')
  return { index, title: name, goal: inferGoal(name), values }
}
export function analyze(input: Input): Data | undefined {
  const { headers, rows } = input
  if (
    headers.length < 3 ||
    headers.length > MAX_COLS ||
    rows.length < 2 ||
    rows.length > MAX_ROWS ||
    rows.some((row) => row.length !== headers.length)
  )
    return
  const metrics = headers.map((_, i) => metric(input, i)).filter((m): m is Metric => !!m)
  if (metrics.length < 2) return
  const name = headers.findIndex((h) =>
    /^(?:model|method|implementation|architecture|algorithm|backbone|name|library|模型|方法|算法)(?:$|\s|\()/i.test(
      h,
    ),
  )
  const label =
    name >= 0
      ? name
      : Math.max(
          0,
          headers.findIndex((_, i) => !metrics.some((m) => m.index === i)),
        )
  const variant = headers.findIndex((h) => /^(precision|dtype|quantization|精度格式)$/i.test(h))
  const labels = rows.map(
    (row, i) =>
      (row[label] || '#' + (i + 1)) +
      (variant >= 0 && row[variant] && variant !== label ? ' · ' + row[variant] : ''),
  )
  const counts = new Map<string, number>()
  for (const s of labels) counts.set(s, (counts.get(s) ?? 0) + 1)
  return { input, metrics, labels: labels.map((s, i) => (counts.get(s)! > 1 ? s + ' · #' + (i + 1) : s)) }
}
export function metricAt(data: Data, index: number) {
  return data.metrics.find((m) => m.index === index)!
}
export const sign = (goal: Goal) => (goal === 'min' ? 1 : -1)
export function points(data: Data, s: Settings) {
  const a = metricAt(data, s.x),
    b = metricAt(data, s.y)
  const out: Point[] = []
  data.labels.forEach((name, id) => {
    const ax = a.values[id],
      by = b.values[id]
    if (ax && by)
      out.push({
        id,
        name,
        a: ax,
        b: by,
        x: s.stress ? clean(ax.value + sign(s.xGoal) * ax.spread) : ax.value,
        y: s.stress ? clean(by.value + sign(s.yGoal) * by.spread) : by.value,
      })
  })
  return out
}
export function defaults(data: Data): Settings {
  const cost = /latency|\bms\b|\b[vg]?ram\b|延迟|显存/i
  const quality = /acc|mAP|^AP|iou|precision|recall|f1|bleu|score|psnr|\bwer\b|准确率|精度|得分/i
  const rank = (m: Metric, goal: Goal, priority: RegExp) =>
    Number(m.goal === goal) * 4 +
    Number(priority.test(m.title)) * 8 +
    Number(new Set(m.values.map((v) => v?.value)).size > 1) * 2
  const best = (list: Metric[], goal: Goal, re: RegExp) =>
    [...list].sort((a, b) => rank(b, goal, re) - rank(a, goal, re))[0]
  const x = best(data.metrics, 'min', cost)
  const y = best(
    data.metrics.filter((m) => m !== x),
    'max',
    quality,
  )
  const s = { x: x.index, y: y.index, xGoal: x.goal, yGoal: y.goal, stress: false, limit: 0 }
  s.limit = fullLimit(data, s)
  return s
}
export function fullLimit(data: Data, s: Settings) {
  const xs = points(data, s).map((p) => p.x)
  return xs.length ? (s.xGoal === 'min' ? Math.max(...xs) : Math.min(...xs)) : 0
}
export function solve(rows: Point[], s: Settings) {
  const sx = sign(s.xGoal),
    sy = sign(s.yGoal)
  const costOrder = (a: Point, b: Point) => sx * (a.x - b.x)
  const qualityOrder = (a: Point, b: Point) => sy * (a.y - b.y)
  const ordered = [...rows].sort((a, b) => costOrder(a, b) || qualityOrder(a, b) || a.id - b.id)
  const frontier: Point[] = []
  for (const p of ordered) {
    const last = frontier.at(-1)
    if (!last || qualityOrder(p, last) < 0 || (last.x === p.x && last.y === p.y)) frontier.push(p)
  }
  const eligible = ordered
    .filter((p) => sx * (p.x - s.limit) <= 0)
    .sort((a, b) => qualityOrder(a, b) || costOrder(a, b) || a.id - b.id)
  const winner = eligible[0] as Point | undefined
  const ties = winner ? eligible.filter((p) => p.x === winner.x && p.y === winner.y) : []
  const next = frontier.find((p) => !winner || qualityOrder(p, winner) < 0)
  return { frontier, eligible, winner, next, ties, ordered }
}
