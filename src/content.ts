import { analyze } from './model.ts'
import { fromTable } from './input.ts'
import { mount } from './ui.ts'
import { mark } from './icons.ts'

const selector = 'article.markdown-body table,.markdown-body table'
const attached = new Map<HTMLTableElement, HTMLElement>()
const seen = new WeakSet<HTMLTableElement>()
let open: HTMLElement | undefined
let restore: HTMLElement | undefined
let route = location.pathname
function close() {
  if (open) {
    open.shadowRoot?.querySelector('dialog')?.close()
    open.remove()
  }
  open = undefined
  restore?.focus({ preventScroll: true })
  restore = undefined
}
function add(table: HTMLTableElement) {
  if (table.closest('.comment-body, .js-comment-body') || table.parentElement?.closest('table')) return
  const input = fromTable(table)
  const data = input && analyze(input)
  if (!data || data.metrics.length < 2) return
  const host = document.createElement('div')
  host.className = 'benchpick-trigger'
  const root = host.attachShadow({ mode: 'open' })
  const zh = navigator.language.startsWith('zh')
  root.innerHTML = `<style>
    :host{display:block!important;clear:both;margin:10px 0 7px;text-align:left}
    button{display:inline-flex;align-items:center;gap:7px;vertical-align:middle;background:#eff8f4;border:1px solid #bcdacf;color:#075b4d;cursor:pointer;font:600 13px/18px -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;border-radius:7px;padding:5px 10px 5px 7px}
    button:hover{background:#ddf4e8;border-color:#76bfa7}
    button:focus-visible{outline:2px solid #2fa881;outline-offset:3px}
    svg{width:18px;height:18px}
    span{font-weight:450;border-left:1px solid #acccbf;padding-left:8px;font-size:12px}
    @media(prefers-color-scheme:dark){button{background:#103a32;color:#acf3d4;border-color:#316e60}button:hover{background:#174e41}}
    </style><button type="button" aria-haspopup="dialog">${mark}BenchPick <span>${zh ? '比较 ' + data.labels.length + ' 行' : 'Compare ' + data.labels.length + ' rows'}</span></button>`
  const trigger = root.querySelector('button')!
  trigger.onclick = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (open) return
    const current = fromTable(table)
    const next = current && analyze(current)
    if (!next) {
      host.remove()
      attached.delete(table)
      seen.delete(table)
      return
    }
    restore = trigger
    open = document.createElement('div')
    open.id = 'benchpick-dialog'
    document.body.append(open)
    mount(open.attachShadow({ mode: 'open' }), next, { close })
  }
  table.before(host)
  attached.set(table, host)
}

function scan() {
  if (location.pathname !== route) {
    open?.shadowRoot?.getElementById('close')?.click()
    route = location.pathname
  }
  for (const [table, host] of attached) {
    if (!table.isConnected || !host.isConnected || host.nextElementSibling !== table) {
      host.remove()
      attached.delete(table)
      seen.delete(table)
    }
  }
  if (!/^\/[^/]+\/[^/]+(?:\/(?:blob|tree)\/.*)?\/?$/.test(route)) return
  for (const table of document.querySelectorAll<HTMLTableElement>(selector)) {
    if (seen.has(table)) continue
    seen.add(table)
    add(table)
  }
}
let timer = 0
function schedule() {
  if (timer) return
  timer = window.setTimeout(() => {
    timer = 0
    scan()
  }, 120)
}
new MutationObserver((records) => {
  let needed = location.pathname !== route
  for (const record of records) {
    const table = record.target instanceof Element && record.target.closest('table')
    if (table && seen.has(table)) {
      attached.get(table)?.remove()
      attached.delete(table)
      seen.delete(table)
      needed = true
    }
    if (
      !needed &&
      [...record.addedNodes, ...record.removedNodes].some(
        (node) =>
          node instanceof Element && (node.matches('table,.markdown-body') || node.querySelector('table')),
      )
    )
      needed = true
  }
  if (needed) schedule()
}).observe(document.body, { childList: true, subtree: true })
document.addEventListener('turbo:load', schedule)
window.addEventListener('popstate', schedule)
scan()
