import { analyze, defaults } from './model.ts'
import { sample, speech } from './sample.ts'
import { mount } from './ui.ts'

const state = document.getElementById('benchpick-state')?.textContent
const saved = state ? JSON.parse(state) : null
const params = new URLSearchParams(location.search)
const example = params.get('example') === 'speech' ? speech : sample
const data = analyze(saved?.input || example)!
const root = document.getElementById('benchpick')!.attachShadow({ mode: 'open' })
mount(root, data, {
  settings: saved?.settings || { ...defaults(data), limit: example === speech ? 4000 : 3 },
  zh: saved?.zh ?? (params.has('lang') ? params.get('lang') === 'zh' : undefined),
})
