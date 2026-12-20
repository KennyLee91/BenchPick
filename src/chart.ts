import { metricAt, solve, points, type Data, type Settings, type Point } from './model.ts'

export const html = (s: unknown) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export const short = (s: string, n: number) => ([...s].length > n ? [...s].slice(0, n - 1).join('') + '…' : s)
export const fmt = (n: number) => String(+n.toPrecision(10))
export const arrow = (g: string) => (g === 'min' ? '↓' : '↑')
export const test = (g: string) => (g === 'min' ? '≤' : '≥')
const ink = '#1b3436',
  teal = '#087962',
  pale = '#c0cfce',
  quiet = '#597075'
export function view(data: Data, s: Settings, zh: boolean) {
  const rows = points(data, s)
  return { data, s, zh, rows, ...solve(rows, s), a: metricAt(data, s.x), b: metricAt(data, s.y) }
}
export type View = ReturnType<typeof view>

function scale(values: number[], start: number, end: number) {
  let min = Math.min(...values),
    max = Math.max(...values)
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1
    min -= pad
    max += pad
  }
  const span = max - min
  if (!Number.isFinite(span) || span <= 0) throw Error('Invalid chart domain')
  const pad = span * 0.07
  const lo = min >= 0 && min < pad ? 0 : min - pad
  const hi = max + pad
  const position = (n: number) => start + ((n - lo) / (hi - lo)) * (end - start)
  const rough = (hi - lo) / 5,
    order = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 2.5, 5, 10].find((k) => k * order >= rough) || 10) * order
  const ticks: number[] = []
  for (let i = 0; i < 10; i++) {
    const n = (Math.ceil(lo / step) + i) * step
    if (n > hi || !Number.isFinite(n)) break
    ticks.push(+n.toPrecision(13))
  }
  return { lo, hi, position, ticks }
}
export function plot(v: View, selected?: Point, report = false) {
  const { s, zh, rows, winner, frontier, a, b, data, eligible } = v
  const t = (en: string, cn: string) => (zh ? cn : en)
  const compact = !report && typeof window !== 'undefined' && window.innerWidth <= 600
  const w = compact ? 420 : 680,
    h = compact ? 320 : 374,
    L = compact ? 50 : 64,
    R = w - 22,
    T = 42,
    B = h - 55
  const parts: string[] = []
  function label(
    x: number,
    y: number,
    content: string,
    color = quiet,
    align = 'start',
    size = 12,
    weight = 500,
  ) {
    parts.push(
      `<text x="${x}" y="${y}" text-anchor="${align}" font-size="${size}" font-weight="${weight}" fill="${color}">${html(content)}</text>`,
    )
  }
  function line(x1: number, y1: number, x2: number, y2: number, color: string, dash = '', width = 1) {
    parts.push(
      `<line x1="${x1}" x2="${x2}" y1="${y1}" y2="${y2}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash || 'none'}"/>`,
    )
  }
  function rect(x: number, y: number, width: number, height: number, color: string, r = 0) {
    parts.push(`<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${r}" fill="${color}"/>`)
  }
  if (!rows.length) {
    label(
      w / 2,
      h / 2,
      t('No rows contain both metrics.', '没有同时包含这两项指标的行。'),
      quiet,
      'middle',
      16,
    )
  } else {
    const X = scale(
        rows.map((p) => p.x),
        L,
        R,
      ),
      Y = scale(
        rows.map((p) => p.y),
        B,
        T,
      )
    const x = (p: Point) => X.position(p.x),
      y = (p: Point) => Y.position(p.y)
    const used: number[][] = []
    const edge = X.position(Math.max(X.lo, Math.min(s.limit, X.hi)))
    const min = s.xGoal === 'min'
    rect(L, T, R - L, B - T, '#f7f9fa')
    rect(min ? L : edge, T, min ? edge - L : R - edge, B - T, '#e4f6ed')
    for (const tick of Y.ticks) {
      const py = Y.position(tick)
      line(L, py, R, py, '#d8e4e3', '3 4')
      label(L - 12, py + 4, fmt(tick), quiet, 'end', 12)
    }
    for (const tick of X.ticks) {
      const px = X.position(tick)
      line(px, T, px, B, '#dde6e6', '3 4')
      label(px, B + 21, fmt(tick), quiet, 'middle', 12)
    }
    line(L, B, R, B, '#b9c9c7')
    label(L, 22, short(b.title, compact ? 28 : 48) + '  ' + arrow(s.yGoal), ink, 'start', 13, 650)
    label(
      (L + R) / 2,
      h - 5,
      short(a.title, compact ? 36 : 65) + '  ' + arrow(s.xGoal),
      ink,
      'middle',
      13,
      650,
    )
    const lookup = new Set(frontier.map((p) => p.id))
    const accepted = new Set(eligible.map((p) => p.id))
    const trace = frontier.map((p) => x(p) + ',' + y(p)).join(' ')
    parts.push(
      `<polyline fill="none" points="${trace}" stroke="#88a19f" stroke-width="1.8" stroke-dasharray="5 4" />`,
    )
    const valid = frontier
      .filter((p) => accepted.has(p.id))
      .map((p) => x(p) + ',' + y(p))
      .join(' ')
    parts.push(`<polyline fill="none" points="${valid}" stroke="${teal}" stroke-width="2.5" />`)
    if (s.limit >= X.lo && s.limit <= X.hi) {
      line(edge, T, edge, B, teal, '4 4', 1.4)
      const marker = test(s.xGoal) + ' ' + fmt(s.limit)
      const width = marker.length * 7.5 + 14
      const cx = Math.min(R - width / 2, Math.max(L + width / 2, edge))
      const clash = rows.some((p) => Math.abs(x(p) - cx) < width / 2 + 8 && y(p) > B - 36)
      const markerY = clash ? T + 6 : B - 28
      if (
        !rows.some((p) => Math.abs(x(p) - cx) < width / 2 + 8 && y(p) > markerY - 9 && y(p) < markerY + 31)
      ) {
        rect(cx - width / 2, markerY, width, 22, '#cbebdc', 6)
        label(cx, markerY + 15, marker, '#075c4d', 'middle', 12, 700)
        used.push([cx - width / 2, markerY, cx + width / 2, markerY + 22])
      }
    }
    const active = selected || winner
    const drawn = [...rows].sort(
      (u, p) => Number(u === active) - Number(p === active) || Number(u === winner) - Number(p === winner),
    )
    for (const p of drawn) {
      const color =
        p === winner || (accepted.has(p.id) && lookup.has(p.id))
          ? teal
          : accepted.has(p.id)
            ? '#618b90'
            : lookup.has(p.id)
              ? '#829897'
              : pale
      const px = x(p),
        py = y(p)
      if (p === winner || p === active)
        parts.push(
          `<circle cx="${px}" cy="${py}" r="12" fill="${p === winner ? '#42c597' : '#efab68'}" opacity="0.25"/>`,
        )
      const size = rows.length > 150 ? 3 : 5.5
      parts.push(
        `<g data-id="${p.id}" style="cursor:pointer"><title>${html(p.name + ' · ' + a.title + ' ' + fmt(p.x) + ' · ' + b.title + ' ' + fmt(p.y))}</title><circle cx="${px}" cy="${py}" r="${p === winner || p === active ? 7 : size}" stroke="white" stroke-width="1.8" fill="${p === selected && p !== winner ? '#c76a21' : color}"/><circle cx="${px}" cy="${py}" r="${size + 4}" fill="transparent"/></g>`,
      )
    }
    // Give priority to the selected point. Only add labels if they fit without covering points.
    for (const p of new Set([active, winner, frontier.at(-1), frontier[0], v.next])) {
      if (!p) continue
      const primary = p === active || p === winner
      if (compact && !primary) continue
      const name = short(p.name, compact ? 18 : 24)
      const width = [...name].reduce((n, c) => n + (/[^\x00-\xff]/.test(c) ? 13 : 7.35), 14)
      const px = x(p),
        py = y(p)
      const options = [
        [px - width / 2, py - 38],
        [px + 15, py - 12],
        [px - width - 15, py - 12],
        [px - width / 2, py + 14],
        [px + 14, py + 12],
        [px - width - 14, py + 12],
        [px + 14, py - 36],
        [px - width - 14, py - 36],
        [px - width / 2, py + 24],
      ]
      if (p === frontier[0] && !primary) options.unshift([px + 16, py - 12])
      const positions = options
        .map(([x, y]) => [Math.max(L, Math.min(R - width, x)), y])
        .filter(
          ([x, y]) =>
            y >= T - 12 &&
            y + 24 < B - 5 &&
            (y + 24 <= py - 9 || y >= py + 9 || x >= px + 10 || x + width <= px - 10),
        )
      const pos = positions.find(
        ([x, y]) =>
          !used.some(([l, t, r, b]) => x < r && x + width > l && y < b && y + 24 > t) &&
          !rows.some(
            (o) =>
              o !== p &&
              X.position(o.x) > x - 6 &&
              X.position(o.x) < x + width + 6 &&
              Y.position(o.y) > y - 6 &&
              Y.position(o.y) < y + 30,
          ),
      )
      const where = pos || (p === active ? positions[0] : undefined)
      if (!where) continue
      const [left, top] = where
      used.push([left, top, left + width, top + 24])
      parts.push('<g pointer-events="none">')
      if (!primary) {
        const dx = left + width / 2 - px,
          dy = top + 12 - py,
          len = Math.hypot(dx, dy)
        line(px + (dx * 7) / len, py + (dy * 7) / len, left + width / 2, top + 12, '#7d9899', '', 1)
      }
      rect(left, top, width, 24, primary ? (p === winner ? '#075949' : '#874018') : '#ffffffed', 6)
      label(left + width / 2, top + 16, name, primary ? '#ffffff' : quiet, 'middle', 12, primary ? 700 : 550)
      parts.push('</g>')
    }
  }
  const title = a.title + ' ' + test(s.xGoal) + ' ' + fmt(s.limit) + '  ·  ' + b.title + ' ' + arrow(s.yGoal)
  const desc = winner
    ? winner.name + ' · ' + fmt(winner.x) + ' / ' + fmt(winner.y)
    : t('No match', '没有匹配项')
  const body = parts.join('')
  let height = h
  if (report) {
    parts.length = 0
    height = h + 192
    rect(0, 0, w, height, 'white')
    label(24, 30, 'BenchPick   /   ' + short(data.input.source, 60), teal, 'start', 14, 700)
    label(24, 60, short(desc, 52), ink, 'start', 20, 700)
    label(24, 84, short(title, 82), quiet, 'start', 13, 600)
    parts.push('<g transform="translate(0,100)">' + body + '</g>')
    line(24, h + 120, w - 24, h + 120, '#d8e4e3')
    label(
      24,
      h + 145,
      t('Eligible ', '符合条件 ') +
        eligible.length +
        ' / ' +
        rows.length +
        '    ·    ' +
        t('Pareto frontier ', '帕累托前沿 ') +
        frontier.length +
        '    ·    ' +
        (s.stress ? t('Adverse ± endpoints', '± 不利端点') : t('Reported values', '表中数值')) +
        (v.ties.length > 1 ? '    ·    ' + t('Tied ', '并列 ') + v.ties.length : ''),
      ink,
    )
    const url = data.input.url
    if (url) parts.push('<a href="' + html(url) + '" target="_blank" rel="noopener noreferrer">')
    label(24, h + 170, short(url || t('Pasted table', '粘贴的表格'), 92), teal, 'start', 11)
    if (url) parts.push('</a>')
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${html(title + ' · ' + desc)}" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}" font-family="Segoe UI,Arial,Microsoft YaHei,sans-serif">${parts.join('')}</svg>`
}
