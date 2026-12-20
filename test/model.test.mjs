import test from 'node:test'
import assert from 'node:assert/strict'
import { parseReading, analyze, defaults, solve, points, inferGoal } from '../src/model.ts'
import { parseText } from '../src/input.ts'
import { view, plot } from '../src/chart.ts'
import { sample } from '../src/sample.ts'
import { markdown } from '../src/share.ts'

test('sample matches the documented decision and next threshold', () => {
  const data = analyze(sample)
  const s = { ...defaults(data), limit: 3 }
  const v = view(data, s, false)
  assert.equal(s.x, 3)
  assert.equal(s.y, 1)
  assert.equal(v.winner.name, 'EfficientNet_b2')
  assert.equal(v.winner.y, 76.6)
  assert.equal(v.eligible.length, 7)
  assert.equal(v.frontier.length, 9)
  assert.equal(v.next.x, 3.92)
  assert.equal(v.next.name, 'EfficientNet_b3')
  assert.equal(view(data, { ...s, limit: 3.92 }, true).winner.name, v.next.name)
  assert.match(markdown(v), /EfficientNet\\_b2/)
  assert.match(plot(v, undefined, true), /7b7e2590c33eae63/)
})
test('strict reading grammar rejects ambiguous values', () => {
  for (const raw of [
    '12 or 14',
    '1.3/1.4',
    '1x2',
    '1 ± -2',
    '4 ms ± 1%',
    '1,2',
    '—',
    '>4.5',
    '10-20',
    '0:32',
    '1e555',
    '3.2 kg',
    'unknown',
    '1 constructor',
    '42 %*foo',
    '',
  ]) {
    assert.equal(parseReading(raw), null, raw)
  }
  for (const [raw, n] of [
    ['1,250.75', 1250.75],
    ['~1 GB', 1],
    ['1e-3', 0.001],
    ['−1.4%', -1.4],
    ['$5', 5],
    ['.7†', 0.7],
    ['12.0×', 12],
    ['≈5.5ms', 5.5],
  ]) {
    assert.equal(parseReading(raw).value, n)
  }
  assert.equal(parseReading('1.2 s ± 100 ms').spread, 0.1)
  assert.equal(parseReading('30 +/- 2 %').spread, 2)
  assert.equal(parseReading('~10x').approximate, true)
})
test('units align within one dimension, mixed dimensions are refused', () => {
  const v = analyze(
    parseText(
      'Name\tTime (ms)\tMemory\tSize (M)\tAcc (%)\nA\t0.002s\t1 GiB\t1B\t75%\nB\t3000 µs\t512 MiB\t25M\t79\nC\t1GB\t6 GB\t50\t81',
      'data',
    ),
  )
  assert.deepEqual(
    v.metrics[0].values.map((r) => r?.value),
    [2, 3, undefined],
  )
  assert.deepEqual(
    v.metrics[1].values.slice(0, 2).map((r) => r.value),
    [1, 0.5],
  )
  assert.deepEqual(
    v.metrics[2].values.map((r) => r.value),
    [1000, 25, 50],
  )
  assert.equal(v.metrics[3].values[1].value, 79)
  for (const values of [
    ['10ms', '12MB'],
    ['10ms', '12'],
    ['0.7', '70%'],
  ]) {
    assert.equal(analyze(parseText('A|B|C\nx|' + values[0] + '|2\ny|' + values[1] + '|3', 'data')), undefined)
  }
})
test('directions respect explicit arrows, latency, throughput and error metrics', () => {
  for (const name of [
    'Size',
    'speed (ms)',
    'PPL',
    'error',
    'WER',
    '损失',
    '参数量',
    'Memory (GiB)',
    'Throughput ↓',
  ])
    assert.equal(inferGoal(name), 'min', name)
  for (const name of [
    'tokens/s',
    'FPS',
    'Relative speed (×)',
    'mAP',
    'Acc top1',
    'Memory ↑',
    '吞吐',
    'GB/s',
    'Score',
  ])
    assert.equal(inferGoal(name), 'max', name)
})
test('markdown links, formatting, blank separators, duplicates and missing cells', () => {
  const data = analyze(
    parseText(
      '| Model | Latency<br>(ms) | Score |\n| --- | :-- | --: |\n| [A](url) | **2.5** | 4 |\n||| |\n| A | 3 | 6 |\n| B | 1 | — |',
      'data',
    ),
  )
  assert.deepEqual(data.labels, ['A · #1', 'A · #2', 'B'])
  assert.equal(data.metrics[0].title, 'Latency (ms)')
  assert.equal(points(data, defaults(data)).length, 2)
  assert.equal(parseText('a|b|c\n1|2|3\n4|5', 'data'), undefined)
  assert.equal(parseText('a|b|c\n' + 'A|1|2\n'.repeat(2001), 'data'), undefined)
})
test('stress endpoints, inclusive limits and empty regions', () => {
  const data = analyze(parseText('Model|Cost|Score\nA|2.8 ± 0.3|88.1 ± 1\nB|2.2 ± 0.2|87.6\nC|3|80', 'data'))
  const s = { ...defaults(data), limit: 3 }
  assert.equal(view(data, s, false).winner.name, 'A')
  const stressed = view(data, { ...s, stress: true }, false)
  assert.equal(stressed.winner.name, 'B')
  assert.equal(stressed.rows[0].x, 3.1)
  assert.equal(stressed.rows[0].y, 87.1)
  const none = view(data, { ...s, limit: 0 }, true)
  assert.equal(none.winner, undefined)
  assert.equal(none.next.x, 2.2)
})
test('ties and constant axes preserve every identical best pair', () => {
  const data = analyze(parseText('Model|Cost|Score\nA|1|2\nB|1|2\nC|1|2', 'data'))
  const v = view(data, defaults(data), true)
  assert.equal(v.ties.length, 3)
  assert.equal(v.frontier.length, 3)
  assert.equal(v.next, undefined)
  assert.doesNotMatch(plot(v), /NaN|Infinity/)
})
test('disjoint numeric columns have an empty chart instead of an invented match', () => {
  const data = analyze(parseText('Model|Cost|Score\nA|1|—\nB|2|—\nC|—|2\nD|—|5', 'data'))
  const v = view(data, defaults(data), false)
  assert.equal(v.rows.length, 0)
  assert.match(plot(v), /No rows/)
})
test('frontier, winner and next step agree with exhaustive search in all directions', () => {
  let seed = 7152
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return ((seed >>> 0) % 21) - 10
  }
  for (const xGoal of ['min', 'max'])
    for (const yGoal of ['min', 'max'])
      for (let i = 0; i < 500; i++) {
        const rows = Array.from({ length: random() + 12 }, (_, id) => ({ x: random(), y: random(), id }))
        const limit = random()
        const { frontier, winner, next } = solve(rows, { xGoal, yGoal, limit })
        const x = (p) => (xGoal === 'min' ? p.x : -p.x),
          y = (p) => (yGoal === 'min' ? p.y : -p.y)
        const expected = rows.filter(
          (p) => !rows.some((q) => x(q) <= x(p) && y(q) <= y(p) && (x(q) < x(p) || y(q) < y(p))),
        )
        assert.deepEqual(new Set(frontier), new Set(expected))
        const best = rows.filter((p) => x(p) <= x({ x: limit })).sort((p, q) => y(p) - y(q) || x(p) - x(q))[0]
        assert.equal(winner, best)
        const better = rows
          .filter((p) => !best || y(p) < y(best))
          .sort((p, q) => x(p) - x(q) || y(p) - y(q))[0]
        assert.equal(next, better)
      }
})
