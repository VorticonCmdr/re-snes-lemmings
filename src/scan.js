// Scan by record shape, independently of the layout and sample directories.
// A match is a lead to inspect, never a proof of use or of completeness.
import { word, hex, unpack, lz, tiles, palette } from './rom.js'
import { decodeSample } from './audio.js'

function layoutAt({ r, land, objects }, p) {
  const n = word(r, p),
    end = p + 2 + n
  if (n < 10 || n > 4096 || end > r.length) return false
  let style = r[p + 2]
  if (style >= 16 && style <= 19) style -= 11
  else if (style > 4) return false
  const count = word(r, p + 5)
  let q = p + 7 + 4 * count
  if (q + 2 > end || word(r, p + 3) > 1280) return false
  q += 1 + 3 * r[q]
  if (q >= end || q + 1 + 3 * r[q] !== end) return false
  let entrance = false,
    exit = false
  for (let j = q + 1; j < end; j += 3) {
    const id = r[j + 2] & 63
    if (!objects[style >= 5 ? 0 : style][id]) return false
    if (id === 0) exit = true
    if (id === 1) entrance = true
  }
  if (!entrance || !exit) return false
  for (let j = 0; j < count; j++) if (!land[style].pieces[r[p + 7 + 4 * j] & 63]) return false
  return true
}

function sampleAt(r, p) {
  const length = word(r, p),
    loop = word(r, p + 2)
  if (length < 32 || length % 16 || loop % 9 || loop >= length || p + length + 4 > r.length) return false
  // All known samples begin with a priming block of silence.
  if (r[p + 4] !== 0 && r[p + 4] !== 2) return false
  for (let i = 5; i <= 12; i++) if (r[p + i]) return false
  let nonzero = false
  for (let i = 0; i + 9 <= length; i += 9) {
    const b = p + 4 + i
    if ((r[b] & 2) !== r[p + 4] || r[b] >> 4 > 13) return false
    if (!nonzero) for (let k = 1; k < 9; k++) if (r[b + k]) nonzero = true
    if (r[b] & 1) {
      // A full record ends in 0–15 bytes of $FF, outside the sound.
      if (length - i - 9 >= 16) return false
      for (let j = i + 9; j < length; j++) if (r[p + 4 + j] !== 255) return false
      return nonzero
    }
  }
  return false
}

// Every candidate must fit inside the gap. Check for the same expanded
// sizes as the known sheets and maps, including split landscape planes.
function graphicsInGap(r, { start, end }, sizes) {
  const hits = []
  // Repeated $00 and $FF padding routinely produces accidental length
  // matches. Reject streams dominated by these two bytes.
  const pad = new Uint32Array(end - start + 1)
  for (let i = start; i < end; i++)
    pad[i - start + 1] = pad[i - start] + Number(r[i] === 0 || r[i] === 255)
  const plausible = (p, q) => pad[q - start] - pad[p - start] < 0.7 * (q - p)
  const ends = new Int32Array(end - start + 1)
  const rows = new Int32Array(end - start + 1).fill(-1)
  for (let p = end - 1; p >= start; p--) {
    const tag = r[p]
    let next = p + 2
    for (let b = 2; b <= 128; b *= 2) if (!(tag & b)) next++
    if (tag === 1) {
      rows[p - start] = 0
      ends[p - start] = p + 1
    } else if (next < end && rows[next - start] >= 0) {
      rows[p - start] = 1 + rows[next - start]
      ends[p - start] = ends[next - start]
    }
    if (sizes.cine.has(8 * rows[p - start]) && plausible(p, ends[p - start]))
      hits.push({ kind: 'Scene', pos: p, end: ends[p - start] })
    const size = word(r, p)
    if (size < 50 || p + 2 + size > end) continue
    let out = 0,
      q = p + 2
    const limit = q + size
    while (q < limit && out <= sizes.max) {
      let flags = r[q++]
      for (let i = 0; i < 8 && q < limit; i++, flags >>= 1) {
        if (flags & 1) {
          q++
          out++
        } else {
          out += (r[q + 1] & 15) + 3
          q += 2
        }
      }
    }
    if (q === limit && sizes.lz.has(out) && plausible(p, limit))
      hits.push({ kind: 'LZSS', pos: p, end: limit })
  }
  return hits
}

export function scan(game, art) {
  const { audit, r, land, maps, audio } = game
  const checks = [],
    leads = []
  for (const [kind, records, probe] of [
    ['Layout', maps, (p) => layoutAt(game, p)],
    ['BRR', audio.samples, (p) => sampleAt(r, p)],
  ]) {
    const known = new Set(records.map((s) => s.pos))
    for (let p = 0; p < r.length - 4; p++) {
      if (probe(p) && !known.delete(p))
        leads.push({ kind, pos: p, end: p + word(r, p) + (kind === 'BRR' ? 4 : 2) })
    }
    checks.push({ kind, found: records.length - known.size, total: records.length })
  }
  const lengths = new Set(
    [...art.menu, art.titleStream, art.controlStream, ...land.flatMap((l) => l.planes)].map(
      (s) => (s.bytes ?? s).length,
    ),
  )
  const sizes = {
    lz: lengths,
    max: Math.max(...lengths),
    cine: new Set(art.pages.map((s) => s.bytes.length)),
  }
  const gaps = audit.ranges.filter((s) => ['unknown', 'fill'].includes(s.kind))
  for (const gap of gaps) leads.push(...graphicsInGap(r, gap, sizes))
  leads.sort((a, b) => a.pos - b.pos)
  return { checks, leads }
}

export function previewLead(r, { kind, pos, end }) {
  const entry = {
    id: 'lead-' + pos,
    cat: 'ROM scan',
    name: kind + ' candidate · $' + hex(pos),
    group: 'Unconfirmed',
    pos,
    size: end - pos,
  }
  if (kind === 'BRR') {
    const sample = { pos, length: word(r, pos), loop: word(r, pos + 2) }
    const pcm = decodeSample(r, sample)
    const peak = pcm.reduce((n, x) => Math.max(n, Math.abs(x)), 0)
    return {
      ...entry,
      ...sample,
      pcm,
      unlisted: true,
      tag: 'Candidate',
      note:
        'Matches the BRR record format. Peak level ' +
        (peak * 100).toFixed(4) +
        '% of full scale. A pattern in padding can look like a sample.',
    }
  }
  if (kind === 'Layout')
    return { ...entry, note: 'Matches the layout format outside the known level directory.' }
  const { bytes } = kind === 'Scene' ? unpack(r, pos) : lz(r, pos)
  const pal = palette(r, 0x84120)
  return {
    ...entry,
    im: tiles(bytes, 0, bytes.length, pal, 4, bytes.length === 480 ? 5 : 16),
    pal,
    note:
      'Expands to ' +
      bytes.length +
      ' bytes, matching a known stream length. Shown as 4 bpp tiles with a reference palette. Repeated padding can produce a false match.',
  }
}
