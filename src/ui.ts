import { analyze, defaults, fullLimit, metricAt, sign, type Data, type Settings } from './model.ts'
import { arrow, fmt, html, plot, test, view, type View } from './chart.ts'
import { icon, mark } from './icons.ts'
import { download, markdown, snapshot } from './share.ts'
import { parseText } from './input.ts'
import { sample, speech } from './sample.ts'
import style from './style.css'

export function mount(
  root: ShadowRoot,
  initial: Data,
  opts: { close?: () => void; settings?: Settings; zh?: boolean } = {},
) {
  let data = initial,
    zh = opts.zh ?? navigator.language.startsWith('zh')
  let s = opts.settings ? { ...opts.settings } : defaults(data)
  let selected: number | undefined,
    timer = 0
  const embedded = !!opts.close
  const t = (en: string, cn: string) => (zh ? cn : en)
  const frame = document.createElement(embedded ? 'dialog' : 'main')
  const sheet = document.createElement('style')
  sheet.textContent = style
  root.append(sheet, frame)
  const el = <T extends HTMLElement = HTMLElement>(id: string) => root.getElementById(id) as T
  const button = (id: string, name: string, content: string, cls = 'btn') =>
    `<button type="button" id="${id}" class="${cls}" aria-label="${html(name)}" title="${html(name)}">${content}</button>`
  const listen = (id: string, fn: () => void) => {
    if (el(id)) el(id).onclick = fn
  }
  const toast = (text: string) => {
    el('toast').textContent = text
    el('toast').hidden = false
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      el('toast').hidden = true
    }, 2800)
  }
  const reset = () => {
    s = data === initial && opts.settings ? { ...opts.settings } : defaults(data)
    if (data.input === sample && !(data === initial && opts.settings)) s.limit = 3
    if (data.input === speech && !(data === initial && opts.settings)) s.limit = 4000
    render()
  }
  let priorFocus: HTMLElement | undefined
  const hidePanels = () => {
    const wasPanel = !el('overlay').hidden
    el('menu').hidden = true
    el('export').setAttribute('aria-expanded', 'false')
    el('overlay').hidden = true
    for (const item of frame.querySelectorAll<HTMLElement>('.app > :not(#overlay)')) item.inert = false
    if (wasPanel) priorFocus?.focus({ preventScroll: true })
    else if (el('menu').contains(root.activeElement)) el('export').focus()
  }
  function render() {
    selected = undefined
    const { input } = data
    const axis = (key: 'x' | 'y', name: string) => {
      const goal = s[key === 'x' ? 'xGoal' : 'yGoal']
      const direction = goal === 'min' ? t('Min', '越低越好') : t('Max', '越高越好')
      const hint = t('Switch optimization direction', '切换优选方向')
      return `<div class="axis"><label for="${key}">${name}</label><div class="pair"><select aria-label="${name}" id="${key}">${data.metrics.map((m) => `<option value="${m.index}" ${s[key] === m.index ? 'selected' : ''}>${html(m.title)}</option>`).join('')}</select>${button(key + 'Goal', hint, arrow(goal) + ' ' + direction, 'direction')}</div></div>`
    }
    const source = html(input.source)
    const hasSpread = [s.x, s.y].some((i) => metricAt(data, i).values.some((v) => v?.spread))
    if (!hasSpread) s.stress = false
    const focusId = root.activeElement?.id
    frame.lang = zh ? 'zh-CN' : 'en'
    frame.setAttribute('aria-label', t('BenchPick benchmark explorer', 'BenchPick 性能表分析'))
    frame.innerHTML = `<section class="app">
      <header>
        <strong class="brand">${mark}BenchPick</strong>
        <div class="source">${input.url ? `<a href="${html(input.url)}" target="_blank" rel="noreferrer noopener" title="${source}"><span>${source}</span>${icon('open', 14)}</a>` : source}</div>
        <nav>
          ${button('lang', zh ? 'English' : '简体中文', zh ? 'EN' : '中文', 'quiet')}
          ${!embedded ? button('paste', t('Paste table', '粘贴表格'), icon('import') + '<span>' + t('Paste table', '粘贴表格') + '</span>') : ''}
          ${button('export', t('Export', '导出'), icon('export') + t('Export', '导出') + icon('down', 13), 'primary')}
          ${embedded ? button('close', t('Close', '关闭'), icon('close', 20), 'quiet') : ''}
          <div id="menu" hidden>
            ${button('interactive', t('Interactive HTML', '交互式 HTML'), icon('code') + t('Interactive HTML', '交互式 HTML'))}
            ${button('svg', t('Save chart as SVG', '保存 SVG 图表'), icon('chart') + t('Save chart as SVG', '保存 SVG 图表'))}
            ${button('copy', t('Copy Markdown', '复制 Markdown'), icon('copy') + t('Copy Markdown', '复制 Markdown'))}
            <small>${t('HTML includes every cell and the source. Check before sharing.', 'HTML 包含整张表和来源，分享前请检查内容。')}</small>
          </div>
        </nav>
      </header>
      <div class="controls">
        ${axis('x', t('Constraint', '约束指标'))}
        ${button('swap', t('Swap axes', '交换指标'), icon('swap', 18), 'quiet')}
        ${axis('y', t('Objective', '优化目标'))}
        <div class="budget">
          <div><label for="limit">${s.xGoal === 'min' ? t('Upper limit', '上限') : t('Lower limit', '下限')}</label>
          <b>${test(s.xGoal)}</b><input type="number" id="limit" step="any" required value="${s.limit}"></div>
          <input id="slider" aria-label="${t('Budget', '调整约束值')}" type="range" min="0" max="1000" step="1">
        </div>
      </div>
      <div class="results">
        <div class="visual">
          <div class="heading"><h2>${t('Trade-offs', '指标权衡')}</h2>
          <div class="legend"><i></i>${t('Pareto frontier', '帕累托前沿')}<i></i>${t('Other', '其他')}<i></i>${t('Outside limit', '超出约束')}</div></div>
          <div id="chart"></div>
          <div class="info"><span id="counts"></span>
          ${button('audit', t('Inspect data', '核对数据'), icon('import', 14) + t('Inspect data', '核对数据'), 'text')}</div>
        </div>
        <aside><div id="recommend" aria-live="polite"></div>
          <div class="heading shortlist"><h2>${t('Eligible', '符合条件')} <span id="count"></span></h2>
          ${button('reset', t('Reset', '重置'), icon('reset', 14) + t('Reset', '重置'), 'text')}</div>
          <div class="columns" id="cols"></div><div id="list"></div>
        </aside>
      </div>
      <footer>${icon('info', 15)}<span>${t('Compare like-for-like runs only. Check metric directions, hardware and datasets.', '请核对指标方向、硬件与数据集，仅比较评测条件一致的结果。')}</span>
      ${hasSpread ? `<label class="stress"><input type="checkbox" id="stress" ${s.stress ? 'checked' : ''}>${t('Stress test ±', '± 敏感性检查')}</label>` : ''}
      ${!embedded ? '<a class="repo" href="https://github.com/KennyLee91/BenchPick" target="_blank" rel="noreferrer noopener">GitHub ' + icon('open', 13) + '</a>' : ''}
      ${button('method', t('How it works', '计算说明'), t('How it works', '计算说明'), 'text')}</footer>
      <div id="overlay" hidden></div><div id="toast" role="status" hidden></div>
    </section>`
    listen('lang', () => {
      zh = !zh
      render()
    })
    if (embedded) listen('close', opts.close!)
    listen('reset', reset)
    listen('paste', paste)
    listen('method', method)
    listen('audit', audit)
    const swap = () => {
      ;[s.x, s.y] = [s.y, s.x]
      ;[s.xGoal, s.yGoal] = [s.yGoal, s.xGoal]
      s.limit = fullLimit(data, s)
      render()
    }
    listen('swap', swap)
    for (const key of ['x', 'y'] as const) {
      const goal = key === 'x' ? 'xGoal' : 'yGoal'
      el<HTMLSelectElement>(key).onchange = (e) => {
        const i = Number((e.target as HTMLSelectElement).value)
        if (s[key === 'x' ? 'y' : 'x'] === i) return swap()
        s[key] = i
        s[goal] = metricAt(data, i).goal
        if (key === 'x') s.limit = fullLimit(data, s)
        render()
      }
      listen(goal, () => {
        s[goal] = s[goal] === 'min' ? 'max' : 'min'
        if (key === 'x') s.limit = fullLimit(data, s)
        render()
      })
    }
    if (hasSpread)
      el<HTMLInputElement>('stress').onchange = () => {
        s.stress = el<HTMLInputElement>('stress').checked
        selected = undefined
        update()
        toast(
          s.stress
            ? t('Adverse endpoints · missing spreads count as 0', '采用不利端点，缺失波动值按 0 处理')
            : t('Using central values', '使用中心值'),
        )
      }
    el<HTMLInputElement>('limit').oninput = () => {
      const limit = el<HTMLInputElement>('limit').valueAsNumber
      if (Number.isFinite(limit)) {
        s.limit = limit
        selected = undefined
        update()
      }
    }
    el<HTMLInputElement>('limit').onblur = () => {
      el<HTMLInputElement>('limit').value = String(s.limit)
    }
    el<HTMLInputElement>('slider').oninput = () => {
      const range = el<HTMLInputElement>('slider')
      const lo = Number(range.dataset.low),
        hi = Number(range.dataset.high)
      const n = range.valueAsNumber
      setLimit(n === 0 ? lo : n === 1000 ? hi : +(lo + ((hi - lo) * n) / 1000).toPrecision(6))
    }
    el('export').setAttribute('aria-expanded', 'false')
    listen('export', () => {
      el('menu').hidden = !el('menu').hidden
      el('export').setAttribute('aria-expanded', String(!el('menu').hidden))
    })
    listen('interactive', () => {
      hidePanels()
      download('BenchPick-report.html', snapshot(data.input, s, zh), 'text/html')
    })
    listen('svg', () => {
      hidePanels()
      download('BenchPick-chart.svg', plot(view(data, s, zh), undefined, true), 'image/svg+xml')
    })
    listen('copy', async () => {
      hidePanels()
      const report = markdown(view(data, s, zh))
      try {
        await navigator.clipboard.writeText(report)
        toast(t('Markdown copied', '已复制 Markdown'))
      } catch {
        panel(
          t('Copy Markdown', '复制 Markdown'),
          '<textarea readonly id="manual">' + html(report) + '</textarea>',
        )
        el<HTMLTextAreaElement>('manual').select()
      }
    })
    update()
    if (focusId) (el(focusId) || el('limit')).focus({ preventScroll: true })
  }

  function setLimit(n: number) {
    s.limit = n
    el<HTMLInputElement>('limit').value = String(n)
    selected = undefined
    update()
  }
  function update() {
    const v = view(data, s, zh)
    const { rows, eligible, frontier, winner, a, b } = v
    if (!embedded) document.documentElement.lang = zh ? 'zh-CN' : 'en'
    const range = el<HTMLInputElement>('slider')
    const xs = rows.map((p) => p.x)
    const lo = xs.length ? Math.min(...xs) : 0,
      hi = xs.length ? Math.max(...xs) : 0
    range.disabled = lo === hi
    range.dataset.low = String(lo)
    range.dataset.high = String(hi)
    range.value = String(lo === hi ? 1000 : Math.round(((s.limit - lo) / (hi - lo)) * 1000))
    range.setAttribute('aria-valuetext', fmt(s.limit))
    range.style.setProperty('--filled', Number(range.value) / 10 + '%')
    const skipped = data.labels.length - rows.length
    const approx = rows.filter((p) => p.a.approximate || p.b.approximate).length
    el('counts').textContent = [
      t(rows.length + ' compared', '比较 ' + rows.length + ' 行'),
      t(frontier.length + ' on frontier', '前沿 ' + frontier.length + ' 行'),
      skipped ? t(skipped + ' skipped', '跳过 ' + skipped + ' 行') : '',
      approx ? t(approx + ' approximate', '约 ' + approx + ' 行') : '',
    ]
      .filter(Boolean)
      .join('  ·  ')
    el('count').textContent = eligible.length + ' / ' + rows.length
    el('cols').innerHTML =
      '<span>' +
      t('Name', '名称') +
      '</span>' +
      [a, b]
        .map(
          (m, i) =>
            '<span title="' +
            html(m.title) +
            '">' +
            html(m.title) +
            '\u00a0' +
            arrow(i ? s.yGoal : s.xGoal) +
            '</span>',
        )
        .join('')
    el('list').innerHTML =
      eligible
        .map(
          (p) =>
            `<button class="row ${p === winner ? 'best' : ''}" data-id="${p.id}" title="${html(p.name + ' · ' + a.title + ' ' + fmt(p.x) + ' · ' + b.title + ' ' + fmt(p.y))}"><span>${html(p.name)}</span><span>${fmt(p.x)}</span><span>${fmt(p.y)}</span></button>`,
        )
        .join('') || '<div class="empty">' + t('Try changing the limit.', '尝试调整约束值。') + '</div>'
    const choose = (event: MouseEvent) => {
      const target = (event.target as Element).closest<HTMLElement>('[data-id]')
      if (!target) return
      const n = Number(target.dataset.id)
      selected = selected === n || n === winner?.id ? undefined : n
      detail(v)
    }
    el('list').onclick = choose
    el('chart').onclick = choose
    const chart = el('chart')
    chart.onpointermove = (e) => {
      const tip = el('tooltip')
      const target = (e.target as Element).closest<HTMLElement>('[data-id]')
      const p = target ? rows.find((row) => row.id === Number(target.dataset.id)) : undefined
      if (!p) {
        tip.hidden = true
        return
      }
      const box = chart.getBoundingClientRect()
      tip.hidden = false
      tip.textContent = p.name + '\n' + a.title + '   ' + fmt(p.x) + '\n' + b.title + '   ' + fmt(p.y)
      const x = e.clientX - box.left,
        y = e.clientY - box.top
      tip.style.left =
        Math.max(0, x + tip.offsetWidth + 18 > box.width ? x - tip.offsetWidth - 13 : x + 13) + 'px'
      tip.style.top =
        Math.max(0, y + tip.offsetHeight + 14 > box.height ? y - tip.offsetHeight - 10 : y + 10) + 'px'
    }
    chart.onpointerleave = () => {
      el('tooltip').hidden = true
    }
    detail(v)
  }
  function detail(v: View) {
    const { winner, rows, a, b, eligible, ties, frontier, next } = v
    const focus = rows.find((p) => p.id === selected)
    const p = focus || winner
    el('chart').innerHTML = plot(v, focus) + '<div id="tooltip" hidden></div>'
    el('list')
      .querySelectorAll<HTMLElement>('[data-id]')
      .forEach((r) => r.classList.toggle('active', Number(r.dataset.id) === selected))
    let heading = t('Best within limit', '约束内最优')
    let action = ''
    if (focus) {
      heading = !eligible.includes(focus)
        ? t('Outside limit', '超出约束')
        : frontier.includes(focus)
          ? t('On frontier', '位于前沿')
          : t('Dominated', '存在更优选择')
      const better = frontier.find(
        (o) =>
          (o.x - focus.x) * sign(s.xGoal) <= 0 &&
          (o.y - focus.y) * sign(s.yGoal) <= 0 &&
          (o.x !== focus.x || o.y !== focus.y),
      )
      const delta = (n: number) => (n > 0 ? '+' : '') + fmt(n)
      const text = better
        ? t('Dominated by ', '更优选项为 ') + better.name
        : winner
          ? t('vs ', '对比 ') +
            winner.name +
            '  (' +
            delta(focus.x - winner.x) +
            ' / ' +
            delta(focus.y - winner.y) +
            ')'
          : t('Back to results', '返回结果')
      action = button('back', text, html(text) + icon('reset', 14), 'next')
    } else if (next) {
      const lead = winner ? t('Next gain', '下一档') : t('First match', '首个可选项')
      const gain = winner ? (next.y > winner.y ? '+' : '−') + fmt(Math.abs(next.y - winner.y)) : ''
      const text = lead + ' · ' + next.name + ' ' + gain + ' @ ' + fmt(next.x)
      action = button('next', text, html(text) + icon('right', 15), 'next')
    } else if (winner)
      action =
        '<div class="done">' +
        icon('check', 14) +
        t('Best objective in the table', '已达到表内最优目标值') +
        '</div>'
    if (ties.length > 1 && !focus) heading += ' · ' + t(ties.length + ' tied', ties.length + ' 项并列')
    const stat = (title: string, n: number, goal: string, raw: string) =>
      `<div title="${html(title + ' · ' + raw)}"><small>${html(title)} ${arrow(goal)}</small><b>${fmt(n)}</b></div>`
    el('recommend').className = focus ? 'inspecting' : ''
    el('recommend').innerHTML =
      `<div class="tag">${icon(focus ? 'dot' : 'check', 15)} ${heading}</div><h3 title="${html(p?.name || '')}">${html(p?.name || t('No match', '暂无匹配'))}</h3>` +
      (p
        ? `<div class="stats">${stat(a.title, p.x, s.xGoal, p.a.raw)}${stat(b.title, p.y, s.yGoal, p.b.raw)}</div>`
        : '') +
      action
    listen('next', () => setLimit(next!.x))
    listen('back', () => {
      selected = undefined
      detail(v)
    })
  }
  function panel(title: string, body: string) {
    const overlay = el('overlay')
    priorFocus = (root.activeElement as HTMLElement) || el('audit')
    overlay.hidden = false
    for (const item of frame.querySelectorAll<HTMLElement>('.app > :not(#overlay)')) item.inert = true
    overlay.innerHTML = `<section class="panel" role="dialog" aria-modal="true" aria-label="${html(title)}"><div class="heading"><h2>${html(title)}</h2>${button('dismiss', t('Close panel', '关闭面板'), icon('close', 20), 'quiet')}</div>${body}</section>`
    listen('dismiss', hidePanels)
    el('dismiss').focus()
  }
  function paste() {
    panel(
      t('Paste a benchmark', '粘贴性能表'),
      `
      <p>${t('Paste one Markdown table or tab-separated spreadsheet range. Include a name column and two numeric metrics.', '粘贴一张 Markdown 表格或从电子表格复制的制表符分隔数据。请包含名称列及至少两列数字。')}</p>
      <textarea id="raw" spellcheck="false" aria-label="${t('Table', '表格')}" placeholder="| Model | Latency (ms) ↓ | Accuracy (%) ↑ |&#10;| --- | --- | --- |&#10;| A | 2.8 ± 0.3 | 88.1 |&#10;| B | 2.2 ± 0.2 | 87.6 |"></textarea>
      <div id="error" role="alert"></div><div class="actions">${button('example', 'YOLOv5', t('YOLOv5 example', 'YOLOv5 示例'))}${button('speech', 'Whisper', t('Whisper example', 'Whisper 示例'))}${button('apply', t('Compare', '分析表格'), t('Compare', '分析表格'), 'primary')}</div>`,
    )
    el('raw').focus()
    listen('speech', () => {
      data = analyze(speech)!
      reset()
    })
    listen('example', () => {
      data = analyze(sample)!
      reset()
    })
    listen('apply', () => {
      const input = parseText(el<HTMLTextAreaElement>('raw').value, t('Pasted table', '粘贴的表格'))
      const next = input && analyze(input)
      if (!next) {
        el('error').textContent = t(
          'Check the headers, row widths and units. Use 2–2,000 data rows and at least two numeric columns.',
          '请检查表头、列数和单位。需要 2–2,000 行数据及至少两列可比较的数字。',
        )
        return
      }
      data = next
      reset()
    })
  }
  function method() {
    panel(
      t('How BenchPick chooses', 'BenchPick 如何选择'),
      zh
        ? `
      <p>先按左侧约束筛选，包含等于边界的行。再按右侧目标排序，目标相同时优先选择约束指标更优的行。两项相同则保留并列，按原表顺序展示。</p>
      <p>如果没有别的行在两项上都不差、且至少一项更好，该行就位于帕累托前沿。前沿按整张表计算，连线不代表实际测量值。</p>
      <p>默认使用报告中的中心值。开启 ± 敏感性检查时，对越小越好的指标加上波动值，越大越好的指标减去波动值。未报告的波动按 0 处理。这只是一个情景，不推断置信区间或统计显著性。</p>
      <p>未识别的数值会跳过。单位与优化方向由表头和单元格推断，请核对后使用。分析仅在此浏览器内进行。</p>`
        : `
      <p>Filter by the inclusive constraint, then optimize the objective. Break ties using the better constraint value. Identical pairs stay tied in source order.</p>
      <p>A row is on the Pareto frontier when no other row is at least as good on both axes and strictly better on one. The frontier spans all comparable rows. Its lines do not imply measured intermediate values.</p>
      <p>Stress testing uses the worse endpoint of each reported ± spread. Missing spreads count as zero. This scenario makes no claim about confidence intervals or statistical significance.</p>
      <p>Unsupported readings are skipped. Check the inferred units and directions. Everything runs locally in this browser.</p>`,
    )
  }
  function audit() {
    const { rows, a, b } = view(data, s, zh)
    const map = new Map(rows.map((p) => [p.id, p]))
    const read = (value: string, n?: number) => html(value || '—') + ' → ' + (n === undefined ? '×' : fmt(n))
    panel(
      t('Inspect data', '核对数据'),
      `<p>${t('Original → plotted. × marks an unreadable or incompatible cell. Choose a row to locate it.', '原值 → 绘图值。× 表示缺失、无法识别或单位不兼容。点击可用行可定位图中位置。')}</p>
      <div class="auditgrid"><table><thead><tr><th>#</th><th>${t('Name', '名称')}</th><th>${html(a.title)}</th><th>${html(b.title)}</th></tr></thead>
      <tbody>${data.labels
        .map((name, id) => {
          const p = map.get(id),
            row = data.input.rows[id]
          return `<tr><td>${id + 1}</td><td><button data-id="${id}" ${p ? '' : 'disabled'}>${html(name)}</button></td><td>${read(row[a.index], p?.x ?? a.values[id]?.value)}</td><td>${read(row[b.index], p?.y ?? b.values[id]?.value)}</td></tr>`
        })
        .join('')}</tbody></table></div>`,
    )
    el('overlay')
      .querySelectorAll<HTMLButtonElement>('[data-id]')
      .forEach(
        (btn) =>
          (btn.onclick = () => {
            hidePanels()
            selected = Number(btn.dataset.id)
            update()
          }),
      )
  }
  frame.addEventListener('click', (event) => {
    const target = event.target as Element
    if (target === el('overlay')) hidePanels()
    if (!target.closest('#menu,#export')) {
      el('menu').hidden = true
      el('export').setAttribute('aria-expanded', 'false')
    }
  })
  frame.addEventListener('keydown', (event) => {
    const key = event as KeyboardEvent
    key.stopPropagation()
    if (key.key === 'Escape') {
      key.preventDefault()
      if (!el('overlay').hidden || !el('menu').hidden) hidePanels()
      else if (selected !== undefined) {
        selected = undefined
        update()
      } else opts.close?.()
    }
  })
  const mobile = window.matchMedia('(max-width:600px)')
  const resize = () => detail(view(data, s, zh))
  mobile.addEventListener('change', resize)
  const cleanup = opts.close
  if (cleanup)
    opts.close = () => {
      mobile.removeEventListener('change', resize)
      clearTimeout(timer)
      cleanup()
    }
  render()
  if (frame instanceof HTMLDialogElement) {
    frame.addEventListener('cancel', (e) => {
      e.preventDefault()
      opts.close?.()
    })
    frame.showModal()
  }
}
