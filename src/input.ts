import { MAX_COLS, MAX_ROWS, type Input } from './model.ts'
const normalize = (text: string) => text.replace(/\s+/g, ' ').trim()
function form(headers: string[], rows: string[][], source: string, url: string): Input | undefined {
  const body = rows.filter((row) => row.some(Boolean))
  if (
    headers.length < 3 ||
    headers.length > MAX_COLS ||
    body.length > MAX_ROWS ||
    body.some((row) => row.length !== headers.length) ||
    [headers, ...body].some((row) => row.some((c) => c.length > 500))
  )
    return
  return {
    source,
    url,
    headers: headers.map(
      (s, i) => (s || '#' + (i + 1)) + (s && headers.indexOf(s) !== i ? ' · ' + (i + 1) : ''),
    ),
    rows: body,
  }
}
export function parseText(raw: string, source: string) {
  if (raw.length > 1_000_000) return
  const lines = raw
    .trimEnd()
    .split(/\r?\n/)
    .filter((s) => s.trim())
  if (lines.length < 3 || lines.length > MAX_ROWS + 2) return
  const tsv = lines[0].includes('\t')
  const cells = lines.map((line) =>
    tsv
      ? line.split('\t').map(normalize)
      : line
          .trim()
          .replace(/^\||(?<!\\)\|$/g, '')
          .split(/(?<!\\)\|/)
          .map((cell) =>
            normalize(
              cell
                .replace(/\\\|/g, '|')
                .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
                .replace(/<\/?(br|sub|sup|b|em|strong|code)(?:\s*\/)?>/gi, ' ')
                .replace(/\*\*|__|\x60/g, ''),
            ),
          ),
  )
  const headers = cells.shift()!
  if (!tsv && cells[0].every((s) => /^:?-{2,}:?$/.test(s))) cells.shift()
  return form(headers, cells, source, '')
}
function readCell(cell: HTMLTableCellElement, header: boolean) {
  const clone = cell.cloneNode(true) as HTMLElement
  clone
    .querySelectorAll('script,style,[hidden],.anchor,svg,.sr-only,sup:has(a[data-footnote-ref])')
    .forEach((el) => el.remove())
  clone.querySelectorAll('br').forEach((el) => el.replaceWith(' '))
  if (header) clone.querySelectorAll('sup,sub').forEach((el) => el.replaceWith(' ' + el.textContent + ' '))
  return normalize(clone.textContent || '')
}
export function fromTable(table: HTMLTableElement): Input | undefined {
  if (table.rows.length < 3 || table.rows.length > MAX_ROWS + 6 || table.querySelector('table')) return
  const head = table.tHead?.rows.length || 1
  if (head > 6) return
  const matrix: string[][] = []
  for (let r = 0; r < table.rows.length; r++) {
    const line = (matrix[r] ||= [])
    let col = 0
    for (const cell of table.rows[r].cells) {
      while (line[col] !== undefined) col++
      const { rowSpan, colSpan } = cell
      if (
        col + colSpan > MAX_COLS ||
        !rowSpan ||
        rowSpan + r > table.rows.length ||
        (r < head && r + rowSpan > head) ||
        (r >= head && colSpan !== 1 && cell.textContent?.trim())
      )
        return
      const value = readCell(cell, r < head)
      for (let dr = 0; dr < rowSpan; dr++) {
        const dest = (matrix[r + dr] ||= [])
        for (let dc = 0; dc < colSpan; dc++) {
          if (dest[col + dc] !== undefined) return
          dest[col + dc] = value
        }
      }
      col += colSpan
    }
  }
  const headers = matrix[0].map((_, i) =>
    [
      ...new Set(
        matrix
          .slice(0, head)
          .map((row) => row[i])
          .filter(Boolean),
      ),
    ].join(' '),
  )
  const path = location.pathname.split('/').slice(1, 3).join('/')
  const section = table.closest('details')?.querySelector('summary')?.textContent?.trim()
  const article = table.closest('article,.markdown-body')
  const heading =
    article &&
    [...article.querySelectorAll('h1,h2,h3,h4,h5,h6')]
      .reverse()
      .find((h) => h.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING)
  const anchor =
    heading?.parentElement?.querySelector('a.anchor[href^="#"]')?.getAttribute('href') ||
    (heading?.id ? '#' + heading.id.replace(/^user-content-/, '') : '')
  return form(
    headers,
    matrix.slice(head),
    path + (section ? ' · ' + normalize(section).slice(0, 90) : ''),
    location.origin + location.pathname + anchor,
  )
}
