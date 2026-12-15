import { bitmap, tile, word, unpack, palette, number, hex } from './rom.js'

const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const signed = (b) => (b << 24) >> 24

// Both object renderers store a list of parts per pose, using a 16-tile
// row stride. Keep the same bounding box for all frames in a sequence.
function compose(poses, source, colors) {
  const parts = poses.flat()
  const x0 = Math.min(...parts.map((p) => p.x)),
    y0 = Math.min(...parts.map((p) => p.y))
  const width = Math.max(...parts.map((p) => p.x + p.size)) - x0
  const height = Math.max(...parts.map((p) => p.y + p.size)) - y0
  return poses.map((pose) => {
    const im = bitmap(width, height)
    for (const { x, y, id, size, flip = 0, ink = 0 } of pose.slice().reverse()) {
      for (let j = 0; j < size; j += 8)
        for (let i = 0; i < size; i += 8) {
          const dx = flip & 0x4000 ? size - i - 8 : i,
            dy = flip & 0x8000 ? size - j - 8 : j
          const [bytes, offset] = source(id + 2 * j + (i >> 3))
          if (offset < 0 || offset + 32 > bytes.length) throw Error('Invalid sprite tile reference')
          tile(im, bytes, offset, x - x0 + dx, y - y0 + dy, colors[ink], 4, flip)
        }
    }
    return im
  })
}

function publisherSprites(r, art, sprite) {
  // $08:BC06 reads the count in half-words, with size in bit 7 of Y.
  const table = 0x426da
  const poses = range(15, (i) => {
    const p = 0x38000 + word(r, table + i * 2)
    return range(r[p] >> 1, (j) => {
      const q = p + 1 + j * 4,
        v = word(r, q + 2)
      return {
        x: signed(r[q]),
        y: signed(r[q + 1] << 1) >> 1,
        size: r[q + 1] & 128 ? 16 : 8,
        id: v & 511,
        flip: v,
        ink: (v >> 9) & 7,
      }
    })
  })
  const colors = range(8, (i) => palette(r, 0x42cae + (8 + i) * 32))
  // The palette field is bits 9..11 in the OAM attribute word.
  for (const [first, end, name] of [
    [0, 9, 'Sunsoft mascot'],
    [9, 15, 'Sunsoft lettering'],
  ]) {
    const frames = compose(poses.slice(first, end), (id) => [art.intro[2].data, id * 32], colors)
    sprite(
      name,
      'Publisher',
      0x38000 + word(r, table + 2 * first),
      frames,
      colors[first === 0 ? 2 : 1],
      'Assembled from the publisher’s sprite list and tile sheet at $' +
        hex(art.intro[2].pos) +
        '. The frame slider follows table order.',
    )
  }
}

function props(r, art, sprite) {
  // $01:D34C indexes a directory of pointer lists. Slots 1 and 2
  // alias the same list. Slot 3 stores the first seven pointers last
  // in physical order, so find the boundary using the lowest pointer.
  const base = art.index + 0x46c
  const extra = unpack(r, 0x2f6bd).bytes
  const names = [
    'Flowers',
    'Swinging plank',
    null,
    'Tiny lemmings',
    'Moving platform',
    'Falling pieces',
    'Feet',
    'Empty cart',
    'Loaded cart',
    'Machine',
    'Cart detail',
    'Walking lemming',
  ]
  for (let i = 0; i < 12; i++) {
    const p = word(r, base + i * 2)
    if (i && p === word(r, base + (i - 1) * 2)) continue
    let end = p + 64
    const poses = []
    for (let q = p; q < end; q += 2) {
      let addr = word(r, q)
      end = Math.min(end, addr)
      const parts = []
      while (r[addr] !== 255 && parts.length < 32) {
        const v = word(r, addr + 2)
        parts.push({
          x: signed(r[addr]),
          y: signed(r[addr + 1]),
          size: v & 0x8000 ? 32 : 16,
          id: v & 511,
        })
        addr += 4
      }
      if (!parts.length || r[addr] !== 255) throw Error('Invalid cinematic pose')
      poses.push(parts)
    }
    const sheet = art.pages[i <= 2 || i === 5 ? 36 : i <= 4 ? 37 : 41]
    const pal = palette(r, art.obj + 32 * ([2, 1, 1, 5, 5, 0, 0, 3, 3, 3, 3, 0][i] & 7))
    const frames = compose(
      poses,
      (id) => (id < 256 ? [extra, (id - 192) * 32] : [sheet.bytes, (id - 256) * 32]),
      [pal],
    )
    sprite(
      names[i],
      'Scene props',
      p,
      frames,
      pal,
      'Cinematic object ' +
        number(i) +
        ' · ' +
        poses.length +
        ' pose records. Tile sheet $' +
        hex(sheet.pos) +
        '.' +
        (i === 1 ? ' Two object slots share this sequence.' : ''),
    )
  }
}

function particles(r, shift, sprite) {
  const pos = 0x4b14 + shift,
    pal = palette(r, 0x840a0, 4)
  // $00:A4F6 multiplies the frame by 160, skips $8080 pairs
  // and rotates $B6DB twice per point to select two color bits.
  const frames = range(52, (f) => {
    const im = bitmap(256, 256)
    let bits = 0xb6db
    for (let i = 0; i < 80; i++) {
      const p = pos + 160 * f + 2 * i,
        x = signed(r[p]),
        y = signed(r[p + 1])
      const ink = (bits >>> 15) | ((bits >>> 13) & 2)
      bits = ((bits << 2) | (bits >>> 14)) & 65535
      if (x !== -128 || y !== -128) im.data[(y + 128) * 256 + x + 128] = pal[ink]
    }
    return im
  })
  const burst = sprite(
    'Particle burst',
    'Effects',
    pos,
    frames,
    pal,
    '52 sets of 80 signed coordinate pairs. This preview keeps the full coordinate range, including particles beyond the edges of a level.',
  )
  // Crop the thumbnail only. A downsample of the full 256px canvas
  // otherwise loses almost all of the single-pixel particles.
  burst.cover = bitmap(52, 52)
  for (let y = 0; y < 52; y++)
    burst.cover.data.set(frames[3].data.subarray((y + 99) * 256 + 102, (y + 99) * 256 + 154), 52 * y)
}

function stencils(r, shift, sprite) {
  // Each word clears a row of terrain. The first byte affects the
  // right-hand eight pixels. Bits that pass through are transparent.
  const mask = (pos, rows, right) => {
    const im = bitmap(16, rows)
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < 16; x++) {
        const p = pos + 2 * y
        if (!((word(r, p) >> (15 - x)) & 1)) im.data[y * 16 + x] = 0xffededed
        if (right && x < 8 && !((word(r, right + y * 2) >> (15 - x)) & 1))
          im.data[y * 16 + 8 + x] = 0xffededed
      }
    return im
  }
  for (const [i, side] of ['Right', 'Left'].entries()) {
    const start = 0x4651 + shift + i * 52
    sprite(
      'Miner cut · ' + side,
      'Terrain masks',
      start,
      range(2, (j) => mask(start + j * 26, 13)),
      null,
      'Pixels removed by two successive mining strokes. The game positions each mask relative to the lemming.',
    )
    const table = 0x48b9 + shift + 16 * i
    sprite(
      'Basher cut · ' + side,
      'Terrain masks',
      table,
      range(4, (j) => mask(word(r, table + 4 * j) - 32768, 10)),
      null,
      'Four terrain stencils decoded from the direction-specific pointer table.',
    )
  }
  const pos = 0x4859 + shift
  sprite(
    'Blast crater',
    'Terrain masks',
    pos,
    [mask(pos, 24, pos + 48)],
    null,
    'The two halves of the 16 × 24 terrain removal mask.',
  )
}

function interfaceArt(game, art, graphic) {
  const { r, shift, text } = game,
    { menu, main } = art
  const panel = 0x451f + shift
  for (let i = 0; i < 2; i++) {
    const im = bitmap(256, 40),
      pal = palette(r, i ? 0x84060 : 0x84000)
    for (let j = 0; j < 160; j++) {
      const k = r[panel + j]
      tile(
        im,
        r,
        0x81800 + 32 * k,
        (j % 32) * 8,
        (j >> 5) * 8,
        k >= 0x40 && k < 0x46 ? palette(r, 0x84020) : pal,
      )
    }
    graphic(
      'Skill bar · ' + (i ? 'Alternate' : 'Standard'),
      panel,
      im,
      pal,
      'Five rows of 32 tile indices, assembled from the HUD map and the skill panel tiles.',
    )
  }
  const labels = text.indexOf('Lemming1') + 168
  const pal = palette(r, main + 352)
  for (let i = 0; i < 8; i++) {
    const im = bitmap(64, 16)
    for (let j = 0; j < 16; j++)
      tile(im, menu[3].bytes, r[labels + i * 16 + j] * 32, (j % 8) * 8, (j >> 3) * 8, pal)
    graphic(
      'Button · ' +
        [
          'Action',
          'Speed up',
          'Icon left',
          'Icon right',
          'Scroll left',
          'Scroll right',
          'Special',
          'Unassigned',
        ][i],
      labels + i * 16,
      im,
      pal,
      'Two rows of eight tiles from the button assignment menu.',
    )
  }
  // $01:A2E5 builds the background in three strips of 12, 12 and 4 rows.
  for (let i = 0; i < 4; i++) {
    const im = bitmap(256, 224),
      pal = palette(r, main + 8 * i, 4)
    for (let y = 0; y < 28; y++)
      for (let x = 0; x < 32; x++) {
        tile(
          im,
          menu[1 + (x >> 4)].bytes,
          ((y % 12) * 16 + (x % 16)) * 16,
          x * 8,
          y * 8,
          pal,
          2,
          0,
          true,
        )
      }
    graphic(
      'Menu backdrop ' + number(i + 1),
      menu[1].pos,
      im,
      pal,
      'Two compressed 2 bpp planes tiled with subpalette $' + hex(main + i * 8) + '.',
    )
  }
}

export function recover(game, art, add) {
  const { r, shift } = game
  const sprite = (name, group, pos, frames, pal, note) =>
    add('Sprites', { name, group, pos, frames, pal, note, discovery: 'Animations' })
  const graphic = (name, pos, im, pal, note) =>
    add('Graphics', { name, pos, im, pal, note, group: 'Interface', discovery: 'Interface' })
  credits(game, art, add)
  poseTables(game, art, add)
  // $01:A547 reads one 32-column half of a 64-wide map. $01:A5C4
  // swaps the three pairs of eyes independently in a 0,1,2,3,2,1 cycle.
  const titlePal = palette(r, art.main + 256)
  graphic(
    'Title screen · Settings and sound test',
    art.main + 0x336,
    art.titlePage(32),
    titlePal,
    'Columns 32–63 of the title map. The second page shows PAD1 SETTING, PAD2 SETTING and SOUND TEST.',
  )
  for (let i = 0; i < 3; i++) {
    const pos = 0x70d9 + shift + i * 2
    const base = (word(r, pos + 6) & 1023) - 256
    const frames = [0, 1, 2, 3, 2, 1].map((f) => {
      const im = bitmap(16, 16)
      for (let j = 0; j < 4; j++)
        tile(
          im,
          art.logo,
          (base + 2 * f + (j & 1) + (j >> 1) * 16) * 32,
          (j & 1) * 8,
          (j >> 1) * 8,
          titlePal,
        )
      return im
    })
    sprite(
      'Title blink · ' + ['Left', 'Middle', 'Right'][i],
      'Title screen',
      pos,
      frames,
      titlePal,
      'Four poses shown in their six-step cycle. Initial delay ' +
        word(r, pos + 12) +
        ' ticks. The preview slows down the blink and omits the wait.',
    )
  }
  publisherSprites(r, art, sprite)
  props(r, art, sprite)
  particles(r, shift, sprite)
  actionLayers(r, shift, sprite)
  stencils(r, shift, sprite)
  interfaceArt(game, art, graphic)
  for (const [i, name] of ['Digits', 'Digits · Yellow', 'Digits · Blue', 'Digits · Green'].entries()) {
    const pos = 0x840a8 + 8 * i,
      pal = palette(r, pos, 4)
    add('Palettes', {
      name,
      group: 'Interface',
      pos,
      pal,
      discovery: 'Interface',
      note: 'Four-color HUD subpalette loaded alongside the lemming colors.',
    })
    const im = bitmap(80, 16)
    for (let j = 0; j < 20; j++)
      tile(
        im,
        r,
        0x83140 + 16 * ((j % 10) + (j >= 10 ? 16 : 0)),
        (j % 10) * 8,
        j >= 10 ? 8 : 0,
        pal,
        2,
        0,
        true,
      )
    graphic(
      name,
      0x83140,
      im,
      pal,
      'Status digits from the 2 bpp HUD tiles with palette $' + hex(pos) + '.',
    )
  }
  for (let i = 10; i < 12; i++) {
    const pos = art.main + 32 * i
    add('Palettes', {
      name: 'Menu ' + number(i + 1),
      group: 'Interface',
      pos,
      pal: palette(r, pos),
      discovery: 'Interface',
      note: 'Controller configuration palette.',
    })
  }
  const pos = art.obj - 32
  add('Palettes', {
    name: 'Credit lettering',
    group: 'Cinematics',
    pos,
    pal: palette(r, pos),
    discovery: 'Interface',
    note: 'Loaded with the cinematic palettes before the cast colors.',
  })
  for (let i = 0; i < 5; i++) {
    const pos = 0x70b1 + shift + i * 8
    add('Text', {
      name: game.text.slice(pos, pos + 8).trim(),
      group: 'Interface',
      pos,
      size: 8,
      discovery: 'Text',
      note: 'Eight-byte rating label.',
    })
  }
}

// The credit renderer ($01:BEB1) uses length-minus-one strings and writes
// pairs of 8x8 glyph tiles. A second script follows the staff roll terminator.
export function readCredits(game, art, add) {
  const { r, text } = game
  const script = word(r, art.index + 0x89e + 10)
  const events = []
  let p = script
  for (let pass = 0; pass < 2; pass++) {
    const rows = []
    while (word(r, p) !== 65535 && rows.length < 160) {
      rows.push({ pos: p, tick: word(r, p), x: r[p + 2], y: r[p + 3], id: r[p + 4] })
      p += 5
    }
    if (word(r, p) !== 65535) throw Error('Invalid credit script')
    p += 2
    events.push(rows)
  }
  const directory = p,
    first = word(r, p)
  if (first <= p || first > p + 256) throw Error('Invalid credit directory')
  const labels = range((first - p) / 2, (i) => {
    const ref = word(r, directory + 2 * i)
    const name = text.slice(ref + 1, ref + 2 + r[ref])
    if (name.trim().length >= 3) {
      const record = add('Text', { name, group: 'Credits', pos: ref + 1, size: name.length })
      if (!events.flat().some((row) => row.id === i)) {
        record.discovery = 'Text'
        record.note =
          'Label ' +
          number(i) +
          ' in the credit directory. Neither the staff roll nor the demo selection script references this string. Other uses are possible.'
      }
    }
    return name
  })
  const last = word(r, first - 2)
  game.credits = { script, directory, end: last + 2 + r[last], labels, events }
}
function credits(game, art, add) {
  const {
    r,
    credits: { labels, events, directory },
  } = game
  const font = unpack(r, 0x38000).bytes
  const pal = palette(r, art.obj - 32)
  for (const [id, name] of labels.entries())
    if (name.trim().length === 2)
      add('Text', {
        name,
        group: 'Credits',
        pos: word(r, directory + 2 * id) + 1,
        discovery: 'Text',
        note: 'Short entry from the credit string directory.',
      })
  for (const [pass, rows] of events.entries()) {
    const pages = new Map()
    for (const row of rows) {
      const name = labels[row.id]
      if (!name?.trim()) continue
      if (!pages.has(row.tick)) pages.set(row.tick, { im: bitmap(256, 256), names: [], pos: row.pos })
      const { im, names } = pages.get(row.tick)
      names.push(name)
      for (let i = 0; i < name.length; i++) {
        const c = name.charCodeAt(i),
          id = (c & 15) + 2 * (c & 240)
        for (let y = 0; y < 2; y++)
          tile(im, font, (id + 16 * y) * 32, (row.x + i) * 8, (row.y + y) * 8, pal)
      }
    }
    for (const [tick, { im, names, pos }] of pages) {
      add('Graphics', {
        name: pass ? 'Demo selection layout' : 'Credits · ' + names[0],
        pos,
        im,
        pal,
        group: 'Credits',
        discovery: pass ? 'Unlisted' : 'Credits',
        tag: pass ? 'Separate script' : 'Cue ' + tick,
        note: pass
          ? 'Eight positioned labels follow the end of the staff roll. The nine scene pointers skip this list. Access during play is unconfirmed.'
          : 'Staff roll cue ' + tick + ' · ' + names.join(' · '),
      })
    }
  }
}

// The game reads a pose on every other tick at $01:D153. Entry points
// can overlap. Expose the stored spans, including holds, without implying
// that the next pointer is where execution ends in the game.
function poseTables(game, art, add) {
  const { r } = game
  const pos = art.index - 0xc00 + (r[0x7fd9] === 0 ? 2 : 0)
  const count = (word(r, pos) - pos) / 2
  if (count !== 69 && count !== 70) throw Error('Unknown pose table')
  const entries = range(count, (i) => word(r, pos + 2 * i))
  const starts = [...new Set(entries)].sort((a, b) => a - b)
  game.poseTable = { pos, count, starts }
  starts.forEach((start, i) => {
    const end = starts[i + 1] ?? art.index - 112
    const codes = r.slice(start, end)
    if (!codes.length || codes.some((id) => id >= art.casts.length)) throw Error('Invalid pose list')
    const slots = entries.flatMap((v, k) => (v === start ? ['$' + hex(k, 2)] : []))
    add('Sprites', {
      name: 'Pose list ' + slots[0],
      group: 'Pose lists',
      pos: start,
      frames: Array.from(codes, (id) => art.casts[id].im),
      pal: art.casts[0].pal,
      size: codes.length,
      discovery: 'Pose lists',
      delay: game.r[0x7fd9] === 2 ? 40 : 1000 / 30,
      note:
        'Entry points ' +
        slots.join(', ') +
        ' · ' +
        new Set(codes).size +
        ' distinct poses. Shows the bytes up to the next entry point. In-game routines can start and stop within these lists.',
    })
  })
}

// Extra 8x8 objects are drawn on top of the small 2 bpp characters.
// $00:B38C dispatches by action. Each pair selects a tile and one of
// the four drawing routines at $00:EC64.
function actionLayers(r, shift, sprite) {
  const pal = palette(r, 0x84120)
  for (const [name, base, count] of [
    ['Floater', 0x6daa, 8],
    ['Builder', 0x6d6a, 16],
    ['Miner', 0x6ce8, 9],
    ['Digger', 0x6d1a, 8],
    ['Fire', 0x6dd6, 14],
  ]) {
    const pos = base + shift
    const frames = range(count, (i) => {
      const id = r[pos + 2 * i],
        mode = r[pos + 2 * i + 1]
      const im = bitmap(16, 16)
      const draw = (n, x, y) => tile(im, r, 0x80800 + n * 32, x, y, pal)
      draw(id, 0, 0)
      if (mode === 2 || mode === 6) draw(id + 1, 8, 0)
      if (mode === 4 || mode === 6) draw(id + (mode === 6 ? 16 : 1), 0, 8)
      if (mode === 6) draw(id + 17, 8, 8)
      return im
    })
    sprite(
      name + ' · Effect layer',
      'Effects',
      pos,
      frames,
      pal,
      'Object tiles drawn separately from the character. Poses are aligned at the tile origin for comparison.',
    )
  }
  sprite(
    'Basher · Effect layer',
    'Effects',
    0x6c6c + shift,
    range(22, (i) => {
      const im = bitmap(8, 8)
      tile(im, r, 0x80800 + (0x27 + i) * 32, 0, 0, pal)
      return im
    }),
    pal,
    'The bashing routine selects consecutive object tiles beginning at $27. The source points to the right-facing offsets.',
  )
  const flash = bitmap(24, 24)
  for (const [x, y, id] of [
    [0, 0, 0x5c],
    [8, 0, 0x5d],
    [0, 8, 0x6c],
    [8, 8, 0x6d],
    [16, 0, 0x5e],
    [16, 8, 0x5f],
    [0, 16, 0x59],
    [8, 16, 0x5a],
    [16, 16, 0x5b],
  ]) {
    tile(flash, r, 0x80800 + id * 32, x, y, pal)
  }
  sprite(
    'Explosion flash',
    'Effects',
    0x80800 + 0x5c * 32,
    [flash],
    pal,
    'First-frame object composite from the particle routine.',
  )
}
