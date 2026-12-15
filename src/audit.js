import { word, pointer, unpack } from './rom.js'

// Half-open file offsets, excluding a copier header. Each span is counted
// once, even when several stages or cinematic slots share the same bytes.
export function audit(game, art, cats) {
  const { r, shift, land, maps, audio, credits, poseTable, text } = game
  const spans = []
  function mark(start, end, name, kind = 'assets') {
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end > r.length ||
      start >= end
    )
      throw Error('Invalid source span for ' + name)
    spans.push({ start, end, name, kind })
  }
  const program = (p, q, n) => mark(p, q, n, 'program')
  program(0, 0x444e + shift, 'Game code and embedded tables')
  program(0x444e + shift, 0x451f + shift, 'Status and animation tables')
  mark(0x451f + shift, 0x45bf + shift, 'Skill bar map')
  program(0x45bf + shift, 0x4651 + shift, 'Commands and bit masks')
  mark(0x4651 + shift, 0x46b9 + shift, 'Miner stencils')
  program(0x46b9 + shift, 0x4859 + shift, 'Movement tables')
  mark(0x4859 + shift, 0x4979 + shift, 'Blast and basher stencils')
  program(0x4979 + shift, 0x4b14 + shift, 'Object transfers and offsets')
  mark(0x4b14 + shift, 0x6b94 + shift, 'Particle trajectories')
  program(0x6b94 + shift, 0x6c6c + shift, 'Action pointers and dimensions')
  mark(0x6c6c + shift, 0x6df2 + shift, 'Action layer tables')
  program(0x6df2 + shift, 0x6e0a + shift, 'Cursor offsets')
  mark(0x6e0a + shift, 0x6e7a + shift, 'Status names')
  program(0x6e7a + shift, 0x6ee5 + shift, 'Drawing routine pointers')
  mark(0x6ee5 + shift, 0x70b1 + shift, 'Object records and landscape pointers')
  const labels = text.indexOf('Lemming1') + 168
  const endText = Math.max(
    ...cats.Text.filter((t) => t.group === 'Messages').map((t) => t.pos + t.name.length + 1),
  )
  mark(0x70b1 + shift, 0x70d9 + shift, 'Ratings')
  mark(0x70d9 + shift, 0x70eb + shift, 'Title blink positions, tiles and timers')
  mark(0x70eb + shift, labels, 'Sound test')
  mark(labels, labels + 128, 'Button label maps')
  program(labels + 128, text.indexOf('Enter the access code') - 4, 'Controller defaults')
  mark(
    text.indexOf('Enter the access code') - 4,
    endText,
    'Menu text, passwords, track order and messages',
  )
  program(0x7fc0, 0x8000, 'Cartridge header and vectors')
  program(0x8000, art.obj - 32, 'Display code and embedded tables')
  mark(art.obj - 32, art.obj + 256, 'Cinematic palettes')
  program(art.obj + 256, poseTable.pos, 'Scene code and embedded tables')
  mark(poseTable.pos, art.index, 'Pose lists and dimensions')
  mark(art.index, art.index + 54 + 13 * 32, 'Scene directory and palettes')
  program(art.index + 54 + 13 * 32, art.index + 0x262, 'Scene color and motion tables')
  mark(art.index + 0x262, credits.script, 'Scene positions and object lists')
  mark(credits.script, credits.end, 'Staff roll and demo labels')
  mark(0x10000, 0x10087, 'Scene pointer table')
  const seen = new Set()
  for (const { pos, end } of art.pages) {
    if (!seen.has(pos)) mark(pos, end, 'Compressed scene graphics and maps')
    seen.add(pos)
  }
  for (const p of [...art.sources, 0x38000, 0x2f6bd])
    mark(p, unpack(r, p).end, 'Compressed poses, props and font')
  mark(0x40000, 0x41cde, 'Publisher graphics and tile maps')
  program(0x41cde, 0x4238c, 'Publisher code and tables')
  mark(0x4238c, 0x42ba3, 'Publisher scripts and sprite parts')
  program(0x42ba3, 0x42cae, 'Publisher display code')
  mark(0x42cae, 0x42eae, 'Publisher color memory image')
  program(0x42eae, 0x43f30, 'Publisher code and decompressor')
  program(0x45000, 0x454c7, 'Sound upload code and tables')
  const driver = pointer(r, 0x455e5)
  mark(0x454c7, driver, 'Music, effect and instrument tables')
  program(driver, driver + word(r, driver) + 8, 'SPC700 program and tables')
  for (const t of audio.tracks) {
    let end = t.pos
    while (end < r.length && word(r, end)) end += 4 + word(r, end)
    mark(t.pos, end + 4, 'Music uploads')
  }
  for (const s of audio.samples)
    mark(s.pos, s.pos + 4 + s.length, s.unlisted ? 'Unlisted BRR' : 'Indexed BRR')
  mark(0x80000, 0x83a80, 'Pointers, effects, HUD and exits')
  mark(0x84000, 0x840c8, 'Interface colors')
  mark(0x84100, 0x84290, 'Object and landscape colors')
  mark(0x88000, 0x8a2be, 'Character frames')
  mark(0x8a2be, 0x8c57c, 'Character masks')
  mark(0x8c580, 0x8c580 + 48 * game.levels.length, 'Stage records')
  for (const m of maps) mark(m.pos, m.pos + 2 + m.length, 'Stage layouts')
  for (const stream of art.menu) mark(stream.pos, stream.end, 'Compressed menu graphics')
  mark(art.main, art.main + 384, 'Menu colors')
  mark(art.main + 384, art.controlStream.end, 'Controller map')
  mark(art.main + 0x336, art.titleStream.end, 'Title map')
  for (const [i, set] of land.entries()) {
    for (const { pos, end } of set.streams) mark(pos, end, 'Compressed terrain planes')
    if (i < 5) {
      const start = set.pieces[0].pos
      mark(start, start + 4 * set.pieces.length, 'Terrain definitions')
    }
  }
  // The viewer also exposes every 4 bpp sheet. Record the actual animated
  // transfers separately from any leftover bytes at the ends of the banks.
  const used = new Set()
  for (const o of game.objects.flat()) {
    const t = o.transfer
    if (!t || used.has(t.pos)) continue
    mark(t.pos, t.pos + 128 * t.size * t.count, 'Animated object tiles')
    used.add(t.pos)
  }
  const ranges = []
  function append(start, end, name, kind) {
    const previous = ranges.at(-1)
    if (previous && previous.end === start && previous.name === name) previous.end = end
    else ranges.push({ start, end, kind, name })
  }
  function gap(p, end) {
    if (p === end) return
    let fill = 0
    for (let i = p; i < end; i++) if (r[i] === 0 || r[i] === 255) fill++
    if (fill === end - p || (fill >= (end - p) * 0.85 && end - p >= 64))
      append(p, end, 'Likely padding', 'fill')
    else append(p, end, 'Unclassified bytes', 'unknown')
  }
  let cursor = 0
  for (const span of spans.sort((a, b) => a.start - b.start)) {
    if (span.start < cursor) throw Error('Overlapping ROM data at $' + span.start.toString(16))
    gap(cursor, span.start)
    append(span.start, span.end, span.name, span.kind)
    cursor = span.end
  }
  gap(cursor, r.length)
  const totals = { assets: 0, program: 0, fill: 0, unknown: 0 }
  for (const s of ranges) totals[s.kind] += s.end - s.start
  return { ranges, totals }
}
