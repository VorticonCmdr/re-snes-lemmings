import { audioBank } from './audio.js'

export const word = (r, p) => r[p] | (r[p + 1] << 8)
export const pointer = (r, p) => (word(r, p) & 0x7fff) + r[p + 2] * 32768
export const hex = (n, l = 6) => n.toString(16).toUpperCase().padStart(l, '0')
export const number = (n) => String(n).padStart(2, '0')
export const ratings = ['Fun', 'Tricky', 'Taxing', 'Mayhem', 'Sunsoft', '2 Player']
export const styles = [
  'Dirt',
  'Fire',
  'Marble',
  'Pillar',
  'Crystal',
  'Awesome',
  'Menace',
  'Beast II',
  'Beast',
]
export const skills = ['Climber', 'Floater', 'Bomber', 'Blocker', 'Builder', 'Basher', 'Miner', 'Digger']
export function palette(r, p, n = 16) {
  return Array.from({ length: n }, (_, i) => {
    const w = word(r, p + 2 * i)
    return (
      [0, 5, 10].reduce(
        (c, s, j) => c | (Math.round((((w >> s) & 31) * 255) / 31) << (j * 8)),
        0xff000000,
      ) >>> 0
    )
  })
}
export const cssColor = (c) => '#' + [0, 8, 16].map((s) => hex((c >> s) & 255, 2)).join('')
export function bitmap(width, height) {
  return { width, height, data: new Uint32Array(width * height) }
}

// Length-prefixed LZSS stream, 4 KiB sliding dictionary ($01:89F3).
export function lz(r, start) {
  const window = new Uint8Array(4096),
    bytes = []
  let cursor = 0xfee,
    p = start + 2,
    end = p + word(r, start)
  const put = (v) => {
    window[cursor++ & 4095] = v
    bytes.push(v)
  }
  while (p < end) {
    let flags = r[p++]
    for (let b = 0; b < 8 && p < end; b++, flags >>= 1) {
      if (flags & 1) put(r[p++])
      else {
        const lo = r[p++]
        if (p >= end) break
        const hi = r[p++]
        let i = lo | ((hi & 240) << 4)
        for (let j = 0; j < (hi & 15) + 3; j++) put(window[i++ & 4095])
      }
    }
  }
  return { bytes: Uint8Array.from(bytes), end }
}

// The cinematic streams have independent repeat and 8x8 transpose flags.
export function unpack(r, p) {
  const out = [],
    row = new Uint8Array(8)
  while (p < r.length && r[p] !== 1 && out.length < 65536) {
    const tag = r[p++]
    row[0] = r[p++]
    for (let i = 1; i < 8; i++) row[i] = tag & (256 >> i) ? row[0] : r[p++]
    if (tag & 1) {
      for (let x = 7; x >= 0; x--) {
        let v = 0
        for (const y of row) v = v * 2 + ((y >> x) & 1)
        out.push(v)
      }
    } else out.push(...row)
  }
  return { bytes: Uint8Array.from(out), end: p + 1 }
}

export function tile(im, r, p, x, y, pal, bpp = 4, flip = 0, solid = false) {
  for (let j = 0; j < 8; j++) {
    const dy = y + (flip & 0x8000 ? 7 - j : j)
    if (dy < 0 || dy >= im.height) continue
    for (let i = 0; i < 8; i++) {
      const dx = x + (flip & 0x4000 ? 7 - i : i)
      if (dx < 0 || dx >= im.width) continue
      let v = 0
      for (let b = 0; b < bpp; b++) v |= ((r[p + j * 2 + (b & 1) + (b >> 1) * 16] >> (7 - i)) & 1) << b
      if (v || solid) im.data[dy * im.width + dx] = pal[v]
    }
  }
}
export function tiles(r, p, length, pal, bpp = 4, cols = 16) {
  const count = Math.floor(length / (8 * bpp))
  const im = bitmap(cols * 8, Math.ceil(count / cols) * 8)
  for (let i = 0; i < count; i++)
    tile(im, r, p + i * 8 * bpp, (i % cols) * 8, Math.floor(i / cols) * 8, pal, bpp)
  return im
}
function landscape(r, table, id) {
  let p = table + Math.max(0, id - 5) * 9 + Math.min(id, 5) * 3
  const streams = [],
    planes = [],
    pieces = []
  let next = pointer(r, p)
  for (let b = 0; b < 3; b++) {
    const pos = id < 5 ? next : pointer(r, p + b * 3)
    const { bytes, end } = lz(r, pos)
    streams.push({ pos, end })
    planes.push(bytes)
    next = end
  }
  const pal = palette(r, 0x84200 + 16 * id, 8)
  function piece(index, offset, columns, h) {
    const im = bitmap(columns * 8, h)
    for (let x = 0; x < im.width; x++)
      for (let y = 0; y < h; y++) {
        const i = offset + (x >> 3) * h + y,
          s = 7 - (x & 7)
        const color =
          ((planes[0][i] >> s) & 1) | (((planes[1][i] >> s) & 1) << 1) | (((planes[2][i] >> s) & 1) << 2)
        if (color) im.data[y * im.width + x] = pal[color]
      }
    return { im, index, pos: next + index * 4 }
  }
  if (id >= 5) pieces.push(piece(0, 0, 120, 160))
  else
    for (let j = 0; j < 64; j++) {
      const q = next + j * 4,
        off = word(r, q),
        w = r[q + 2],
        h = r[q + 3]
      if (!w || !h || off + w * h > planes[0].length || w > 80) break
      pieces.push(piece(j, off, w, h))
    }
  return { pieces, pal, pos: pointer(r, p), planes, streams }
}
function layouts(r) {
  const result = []
  let p = 0x90000
  for (let id = 0; id < (r[0x7fd9] === 0 ? 105 : 109); id++) {
    const pos = p,
      length = word(r, p),
      style = r[p + 2],
      scroll = word(r, p + 3)
    const theme = style >= 16 ? style - 11 : style
    if (theme > 8 || length > 4096) throw Error('Unknown level directory')
    const terrain = [],
      steel = [],
      objects = []
    const count = word(r, p + 5)
    p += 7
    for (let i = 0; i < count; i++, p += 4) {
      const xy = word(r, p),
        flags = word(r, p + 2)
      terrain.push({
        index: xy & 63,
        x: flags & 2047,
        y: (xy >> 7) - 176,
        flip: flags & 8192,
        erase: flags & 16384,
        behind: flags & 32768,
      })
    }
    const ns = r[p++]
    for (let i = 0; i < ns; i++, p += 3) {
      const xy = word(r, p + 1)
      steel.push({
        x: (xy >> 7) * 4,
        y: (xy & 127) * 4,
        w: ((r[p] & 15) + 1) * 4,
        h: ((r[p] >> 4) + 1) * 4,
      })
    }
    const no = r[p++]
    for (let i = 0; i < no; i++, p += 3)
      objects.push({ x: r[p] * 8, y: r[p + 1] * 4, id: r[p + 2] & 63, flags: r[p + 2] })
    if (p !== pos + length + 2) throw Error('Unexpected map length at ' + hex(pos))
    result.push({ pos, length, id, theme, scroll, terrain, objects, steel })
  }
  return result
}
function blit(dest, src, x, y, opts = {}) {
  for (let j = 0; j < src.height; j++) {
    const dy = y + (opts.flip ? src.height - j - 1 : j)
    if (dy < 0 || dy >= dest.height) continue
    for (let i = 0; i < src.width; i++) {
      const c = src.data[j * src.width + i],
        a = dy * dest.width + x + i
      if (!c || x + i < 0 || x + i >= dest.width || (opts.behind && dest.data[a])) continue
      dest.data[a] = opts.erase ? 0 : c
    }
  }
}

function objectSet(r, shift, theme) {
  const base = 0x6ee5 + shift
  const from = base + 10 + word(r, base + theme * 2)
  const count = [12, 11, 13, 11, 10][theme]
  let p = word(r, 0x49a9 + shift + theme * 2) - 32768
  const transfers = [],
    n = r[p++]
  for (let i = 0; i < n; i++, p += 6) {
    // $01:8495 and $01:87FF load different count tables. The last two
    // transfers animate the flags only in two-player mode.
    const index = shift + theme * 8 + i - 4
    const count = i < 4 ? [10, 6, 8, 7][i] : (r[0x44cf + index] || 0) & 63 || r[0x44f7 + index] & 63
    transfers.push({
      count: count || 1,
      size: r[p],
      pos: (r[p + 1] - 1) * 32768 + word(r, p + 2),
      dest: word(r, p + 4),
    })
  }
  const vram = new Uint8Array(0x4000)
  vram.set(r.subarray(0x80000, 0x80800), 0x3800)
  vram.set(r.subarray(0x83580 + 256 * theme, 0x83600 + 256 * theme), 0x3d80)
  vram.set(r.subarray(0x83600 + 256 * theme, 0x83680 + 256 * theme), 0x3f80)
  let frame = -1
  function load(t) {
    if (t === frame) return
    frame = t
    for (const { size, pos, dest, count } of transfers) {
      let d = dest
      for (let j = 0; j < size; j++) {
        const s = pos + (j + (t % count) * size) * 128
        vram.set(r.subarray(s, s + 64), d)
        vram.set(r.subarray(s + 64, s + 128), d + 512)
        d = (d + 0x240) & 0xfdff
      }
    }
  }
  return Array.from({ length: count }, (_, id) => {
    const pos = from + 7 * id,
      w = r[pos + 1] >> 4,
      h = r[pos + 1] & 15
    const pal = palette(r, id === 3 || id === 4 ? 0x84120 : 0x84160 + theme * 32)
    const first = r[pos],
      flip = r[pos + 2] & 64
    function draw(t = 0) {
      load(t)
      const im = bitmap(w * 16, h * 16)
      let k = first
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          for (let j = 0; j < 2; j++)
            for (let i = 0; i < 2; i++) {
              tile(
                im,
                vram,
                0x2000 + (k + j * 16 + i) * 32,
                (flip ? w * 2 - 1 - x * 2 - i : x * 2 + i) * 8,
                (y * 2 + j) * 8,
                pal,
                4,
                flip ? 0x4000 : 0,
              )
            }
          k = (k + 18) & 0xef
        }
      return im
    }
    const transfer = transfers.find((tr) => tr.dest === 0x2000 + first * 32)
    return { id, pos, draw, pal, transfer, dx: (r[pos + 2] >> 4) & 3 }
  })
}
export function renderMap(game, map, { objects = true, terrain = true } = {}) {
  const im = bitmap(1280, 160),
    pieces = game.land[map.theme].pieces
  if (terrain) {
    if (map.theme >= 5) blit(im, pieces[0].im, 160, 0)
    for (const rec of map.terrain) {
      const piece = pieces[rec.index]
      if (piece) blit(im, piece.im, rec.x, rec.y, rec)
    }
  }
  if (objects)
    for (const obj of map.objects) {
      const def = game.objects[map.theme < 5 ? map.theme : 0][obj.id]
      if (def) blit(im, def.draw(), obj.x + def.dx, obj.y, { behind: !!(obj.flags & 128) })
    }
  return im
}

function actions(r, shift) {
  const names = [
    'Walker',
    'Jumper',
    'Faller',
    'Floater',
    'Climber',
    'Flipper',
    'Blocker',
    'Builder',
    'Waver',
    'Basher',
    'Miner',
    'Digger',
    'Countdown',
    'Bomber',
    'Explosion',
    'Splat',
    'Splash',
    'Drowning',
  ]
  const counts = [8, 1, 4, 8, 8, 8, 16, 16, 8, 32, 24, 16, 5, 16, 16, 16, 6, 8]
  const list = []
  names.forEach((name, id) => {
    const p = 0x6b94 + shift + id * 2,
      base = word(r, p) + 1 + 0x80000,
      delta = word(r, p + 36) - 1,
      h = r[p + 72],
      stride = r[p + 73]
    for (const left of delta ? [false, true] : [false]) {
      const pos = base + (left ? delta : 0),
        pal = palette(r, 0x840a0, 4)
      function decodeFrame(start, f, mask = false) {
        const im = bitmap((stride / h) * 4, h)
        for (let y = 0; y < h; y++)
          for (let x = 0; x < im.width; x++) {
            const a = start + stride * f + (y * stride) / h + (x >> 3) * 2,
              bit = 7 - (x % 8)
            const c = ((r[a] >> bit) & 1) | (((r[a + 1] >> bit) & 1) << 1)
            if (mask ? c !== 3 : c) im.data[y * im.width + x] = mask ? 0xffeeeeee : pal[c]
          }
        return im
      }
      const frames = Array.from({ length: counts[id] }, (_, f) => decodeFrame(pos, f))
      const masks = frames.map((_, f) => decodeFrame(pos + 0x22be, f, true))
      list.push({ pos, name, frames, masks, pal, side: delta ? (left ? 'Left' : 'Right') : 'Shared' })
    }
  })
  return list
}

export function parse(input) {
  const r = input.length === 0x100200 ? input.subarray(512) : input
  const text = new TextDecoder('latin1').decode(r)
  if (r.length !== 1048576 || !text.slice(0x7fc0, 0x7fd5).includes('LEMMINGS'))
    throw Error('Choose a 1 MiB Lemmings SNES ROM (.smc or .sfc).')
  const shift = text.indexOf('Fun     Tricky') - 0x70b1
  if (Math.abs(shift) > 32) throw Error('Unrecognized Lemmings revision.')
  const maps = layouts(r)
  const code = text.indexOf('Code for level') + 30
  const levels = Array.from({ length: 145 }, (_, i) => {
    const pos = 0x8c580 + 48 * i,
      group = i < 120 ? Math.floor(i / 30) : i < 125 ? 4 : 5
    return {
      pos,
      group,
      index: i,
      name: text.slice(pos + 16, pos + 48).trim(),
      num: i - [0, 30, 60, 90, 120, 125][group] + 1,
      rate: r[pos],
      total: r[pos + 1],
      save: r[pos + 2],
      time: word(r, pos + 3),
      skills: Array.from(r.slice(pos + 5, pos + 13)),
      code: i < 125 ? text.slice(code + i * 7, code + i * 7 + 7) : '',
      map: maps[r[pos + 15]],
    }
  })
  const musicTable = text.indexOf('Number of Lemmings') - 25
  for (const l of levels) {
    if (l.index < 125) l.song = r[musicTable + (l.map.theme >= 5 ? l.map.theme + 12 : l.index % 17)]
  }
  const land = styles.map((_, id) => landscape(r, 0x707e + shift, id))
  const objects = styles.slice(0, 5).map((_, id) => objectSet(r, shift, id))
  const audio = audioBank(r)
  return { r, shift, maps, levels, land, objects, actions: actions(r, shift), audio, text }
}

export function artwork(game) {
  const { r } = game
  const graphics = [],
    palettes = []
  const add = (name, group, pos, im, pal) => graphics.push({ name, group, pos, im, pal })
  const swatch = (name, group, pos, n = 16) => {
    const pal = palette(r, pos, n)
    palettes.push({ name, group, pos, pal })
    return pal
  }
  const jp = r[0x7fd9] === 0
  const index = jp ? 0xe1f3 : r[0x7fd9] === 2 ? 0xe25c : r[0x7fdb] ? 0xe251 : 0xe253
  const main = jp ? 0xa7200 : 0xa7300
  const obj = jp ? 0xbc0a : r[0x7fd9] === 1 && r[0x7fdb] ? 0xbc2a : 0xbc2c
  const pages = Array.from({ length: 45 }, (_, i) => {
    const pos = pointer(r, 0x10000 + i * 3)
    return { pos, ...unpack(r, pos) }
  })
  for (let i = 0; i < 9; i++) {
    swatch(styles[i], 'Terrain', 0x84200 + i * 16, 8)
    if (i < 5) swatch(styles[i] + ' objects', 'Objects', 0x84160 + i * 32)
  }
  for (const [i, name] of [
    'Tools',
    'Counters',
    'Interface',
    'Tools • alternate',
    'Counters • alternate',
    'Lemmings',
  ].entries())
    swatch(name, 'Interface', 0x84000 + i * 32, i === 5 ? 4 : 16)
  for (let i = 0; i < 3; i++) swatch('Sprites ' + number(i + 1), 'Objects', 0x84100 + i * 32)
  for (let i = 0; i < 10; i++) swatch('Menu ' + number(i + 1), 'Interface', main + i * 32)
  for (let i = 0; i < 13; i++) swatch('Scene ' + number(i + 1), 'Cinematics', index + 54 + i * 32)
  for (let i = 0; i < 8; i++) swatch('Cast ' + number(i + 1), 'Cinematics', obj + i * 32)
  let next = 0xa1800
  const menu = []
  for (let i = 0; i < 6; i++) {
    const { bytes, end } = lz(r, next)
    menu.push({ bytes, pos: next, end })
    next = end
  }
  const logo = new Uint8Array(16384)
  logo.set(menu[4].bytes)
  logo.set(menu[5].bytes, 8192)
  const titleStream = lz(r, main + 0x336)
  const map = titleStream.bytes
  function titlePage(column) {
    const title = bitmap(256, 224)
    for (let y = 0; y < 28; y++)
      for (let x = 0; x < 32; x++) {
        const a = 64 * y + x + column,
          k = word(map, a * 2)
        tile(title, logo, k * 32, x * 8, y * 8, palette(r, main + 256 + map[8192 + a] * 32))
      }
    return title
  }
  add('Title screen', 'Screens', menu[4].pos, titlePage(0), palette(r, main + 256))
  for (let i = 0; i < 9; i++) {
    const { pos, bytes } = pages[i],
      data = pages[i + 9].bytes
    const base = word(r, index + 18 + i * 2)
    const colors = [0, 32, 64].map((j) => palette(r, base + j))
    const scene = bitmap(256, 224)
    for (let n = 0; n < 896; n++) {
      const v = i === 8 ? (n & 15) + ((n & 16) << 4) + ((n & 480) >> 1) : word(data, n * 2)
      tile(
        scene,
        bytes,
        (v & 1023) * 32,
        (n % 32) * 8,
        (n >> 5) * 8,
        colors[(v >> 10) & 3] || colors[0],
        4,
        v,
        true,
      )
    }
    add('Scene ' + number(i + 1), 'Screens', pos, scene, colors[0])
    add(
      'Scene ' + number(i + 1) + ' tiles',
      'Cinematics',
      pos,
      tiles(bytes, 0, bytes.length, colors[0], 4, 32),
      colors[0],
    )
  }
  const hud = palette(r, 0x84000)
  for (const [name, p, n, pal] of [
    ['Skill panel tiles', 0x81800, 0xa00, hud],
    ['Lettering', 0x82200, 0xf40, palette(r, 0x84040)],
    ['Status tiles', 0x83140, 0x440, palette(r, 0x840a8, 4)],
    ['Pointers & particles', 0x80000, 0x1800, palette(r, 0x84120)],
    ['Exit gates', 0x83580, 0x500, palette(r, 0x84160)],
  ])
    add(name, 'Interface', p, tiles(r, p, n, pal, pal.length === 4 ? 2 : 4), pal)
  for (let i = 0; i < 6; i++) {
    const { pos, bytes } = menu[i],
      pal =
        i === 1 || i === 2
          ? palette(r, main + 8, 4)
          : palette(r, main + (i >= 4 ? 256 : i === 3 ? 320 : 32))
    add(
      [
        'Interface lettering',
        'Menu texture · Left',
        'Menu texture · Right',
        'Selection screen',
        'Title tiles I',
        'Title tiles II',
      ][i],
      'Interface',
      pos,
      tiles(bytes, 0, bytes.length, pal, i === 1 || i === 2 ? 2 : 4),
      pal,
    )
  }
  const seen = new Set()
  for (let i = 18; i < 45; i++) {
    const { pos, bytes } = pages[i]
    if (seen.has(pos)) continue
    seen.add(pos)
    const pal = palette(r, i < 36 ? word(r, index + 36 + ((i - 18) % 9) * 2) : obj)
    if (i >= 27 && i < 36) {
      const im = bitmap(256, 224),
        source = pages[i - 9].bytes
      for (let j = 0; j < 896; j++) {
        const v = word(bytes, j * 2)
        tile(im, source, (v & 1023) * 32, (j % 32) * 8, (j >> 5) * 8, pal, 4, v)
      }
      add('Overlay ' + number(i - 26), 'Cinematics', pos, im, pal)
    } else
      add(
        'Cinematic sheet ' + number(i - 17),
        'Cinematics',
        pos,
        tiles(bytes, 0, bytes.length, pal),
        pal,
      )
  }
  const casts = [],
    castData = new Uint8Array(102 * 768),
    sources = []
  let cursor = 0
  for (const pos of [
    0x29fbb, 0x2b282, 0x2c524, 0x30000, 0x311fc, 0x32486, 0x3367f, 0x34ac6, 0x35dbc, 0x370db,
  ]) {
    const data = unpack(r, pos).bytes
    castData.set(data, cursor)
    sources.push(pos)
    cursor += data.length
  }
  for (const [name, pos, pal] of [
    ['Credit font', 0x38000, 0x84040],
    ['Cinematic props', 0x2f6bd, obj],
  ]) {
    const data = unpack(r, pos).bytes,
      colors = palette(r, pal)
    add(name, 'Cinematics', pos, tiles(data, 0, data.length, colors), colors)
  }
  // Each cinematic pose has six 16px sprites, with their top halves
  // stored together, then their lower halves ($01:D530).
  for (let i = 0; i < 102; i++) {
    const dims = r[index - 112 + i],
      rows = (dims >> 4) + 1,
      cols = (dims & 15) + 1
    const im = bitmap(cols * 16, rows * 16),
      pal = palette(r, obj)
    for (let k = 0; k < 6; k++)
      for (let j = 0; j < 4; j++) {
        tile(
          im,
          castData,
          i * 768 + k * 64 + (j >> 1) * 384 + (j & 1) * 32,
          Math.floor(k / rows) * 16 + (j & 1) * 8,
          (k % rows) * 16 + (j >> 1) * 8,
          pal,
        )
      }
    casts.push({ im, pal, pos: sources[Math.floor((i * 768) / 8192)] })
  }
  const controlStream = lz(r, main + 0x180)
  const menuMap = controlStream.bytes
  const screen = bitmap(256, 224),
    menuPal = palette(r, main + 320)
  for (let j = 0; j < 896; j++) {
    const k = menuMap[j]
    // Palette overrides in the three rectangles at $01:A8FC.
    const x = j % 32,
      y = j >> 5
    const pad =
      (y >= 14 && y < 26 && x >= 16 && x < 26) ||
      (y >= 1 && y < 3 && ((x >= 12 && x < 18) || (x >= 24 && x < 30)))
    if (k !== 255)
      tile(screen, menu[3].bytes, k * 32, x * 8, y * 8, pad ? menuPal : palette(r, main + 352))
  }
  add('Controller setup', 'Screens', main + 0x180, screen, menuPal)
  for (let i = 0; i < 5; i++) {
    const pal = palette(r, 0x84160 + 32 * i)
    for (let j = 0; j < 4; j++) {
      const pos = 0xd8000 + 32768 * i + j * 8192
      const im = bitmap(128, 128)
      for (let k = 0; k < 256; k++)
        tile(im, r, pos + k * 32, ((k >> 2) & 7) * 16 + (k & 1) * 8, (k >> 5) * 16 + (k & 2) * 4, pal)
      add(styles[i] + ' animations ' + number(j + 1), 'Objects', pos, im, pal)
    }
  }
  const intro = []
  for (let i = 0; i < 6; i++) {
    const pos = pointer(r, 0x40002 + i * 5)
    intro.push({ pos, data: publisher(r, pos) })
  }
  for (let i = 0; i < 16; i++)
    if (i < 11 || i === 15) swatch('Publisher ' + number(i + 1), 'Publisher', 0x42cae + 32 * i)
  for (let i = 0; i < 3; i++) {
    const { pos, data } = intro[i],
      pal = palette(r, 0x42cae + [4, 0, 10][i] * 32)
    add(
      'Publisher tiles ' + number(i + 1),
      'Publisher',
      pos,
      tiles(data, 0, data.length, pal, i === 1 ? 2 : 4),
      pal,
    )
    const { data: layout } = intro[i + 3]
    const im = bitmap(256, i === 2 ? 512 : 224),
      bpp = i === 2 ? 2 : 4
    for (let j = 0; j < im.height * 4; j++) {
      const v = word(layout, j * 2)
      tile(
        im,
        intro[i === 2 ? 1 : 0].data,
        (v & 1023) * 8 * bpp,
        (j % 32) * 8,
        (j >> 5) * 8,
        palette(r, 0x42cae + 2 * (1 << bpp) * ((v >> 10) & 7)),
        bpp,
        v,
      )
    }
    add('Publisher layer ' + number(i + 1), 'Publisher', intro[i + 3].pos, im, pal)
  }
  return {
    graphics,
    palettes,
    casts,
    pages,
    menu,
    index,
    main,
    obj,
    intro,
    sources,
    titleStream,
    controlStream,
    titlePage,
    logo,
  }
}

// Publisher intro, $08:AEAE. Each plane can be new, blank, or a copy
// of one of this tile's earlier planes. Changes are encoded per row.
export function publisher(r, pos) {
  let p = pos
  const out = []
  while (p < r.length && out.length < 32768) {
    const mask = r[p++]
    for (let b = 128; b; b >>= 1) {
      const code = mask & b ? r[p++] : 0
      if (code === 0xc6) return Uint8Array.from(out)
      const block = new Uint8Array(32)
      const modes = [code >> 7, (code >> 5) & 3, (code >> 3) & 3, code & 7]
      const offsets = [0, 1, 16, 17]
      for (let j = 0; j < 4; j++) {
        const at = offsets[j],
          mode = modes[j]
        if (mode > j) continue
        if (mode) {
          for (let y = 0; y < 16; y += 2) block[at + y] = block[offsets[mode - 1] + y]
        } else {
          const flags = r[p++],
            row = []
          for (let y = 0; y < 8; y++) row.push(!y || flags & (128 >> y) ? r[p++] : row[y - 1])
          for (let y = 0; y < 8; y++)
            block[at + 2 * y] =
              flags & 128 ? row[y] : row.reduce((v, n) => 2 * v + ((n >> (7 - y)) & 1), 0)
        }
      }
      out.push(...block)
    }
  }
  return new Uint8Array(out)
}
