import { hex } from './rom.js'
import { esc } from './ui.js'

const labels = {
  assets: 'Asset regions',
  program: 'Code & tables',
  fill: 'Likely padding',
  unknown: 'Unclassified',
}
export function mapPanel({ ranges, totals, checks, leads }) {
  const n = (bytes) => bytes.toLocaleString('en-US') + ' B'
  const start = (p) => '$' + hex(p)
  const legend = Object.entries(totals)
    .map(([k, v]) => `<span><i class="${k}"></i>${labels[k]} <b>${n(v)}</b></span>`)
    .join('')
  const banks = Array.from({ length: 32 }, (_, i) => {
    const parts = ranges.filter((s) => s.start >> 15 <= i && (s.end - 1) >> 15 >= i)
    const bar = parts
      .map((s) => {
        const from = Math.max(s.start, i * 32768),
          to = Math.min(s.end, (i + 1) * 32768)
        return `<i class="${s.kind}" style="flex:${to - from}" title="${esc(s.name)}"></i>`
      })
      .join('')
    return `<button data-jump="${i * 32768}" title="Open bank $${hex(i, 2)}"><span>${hex(i, 2)}</span><div>${bar}</div></button>`
  }).join('')
  const rows = ranges
    .map(
      (s) =>
        `<button data-jump="${s.start}"><i class="${s.kind}"></i><span>${esc(s.name)}</span><code>${start(s.start)}–${start(s.end - 1)}</code><b>${n(s.end - s.start)}</b></button>`,
    )
    .join('')
  const counts = checks
    .map((s) => s.found + ' of ' + s.total + (s.kind === 'Layout' ? ' layouts' : ' BRR samples'))
    .join(' and ')
  const candidates = leads
    .map(
      ({ kind, pos, end }, i) =>
        `<button data-lead="${i}"><i class="unknown"></i><span>${kind} candidate</span><code>${start(pos)}–${start(end - 1)}</code><b>${n(end - pos)}</b></button>`,
    )
    .join('')
  return `<section class="atlas"><h2>ROM map</h2><p>Select a bank or a range to open its bytes. Regions describe storage. Code can contain embedded data, and padding is estimated.</p>
    <div class="legend">${legend}</div><div class="bankmap">${banks}</div>
    <details><summary>Browse ${ranges.length} source ranges</summary><div class="ranges">${rows}</div></details>
    <details class="leads"><summary>Independent scan · ${leads.length} unconfirmed ${leads.length === 1 ? 'match' : 'matches'}</summary>
    <p>A scan of the whole ROM matched ${counts} in the catalog. We also checked gaps for compressed graphics of known sizes. The leads below resemble padding and are excluded from the library. Select one to inspect the decoded result.</p><div class="ranges">${candidates}</div></details></section>`
}
