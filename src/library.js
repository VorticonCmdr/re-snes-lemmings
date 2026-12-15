import { scan } from './scan.js'
import { audit } from './audit.js'
import { artwork, styles, ratings, number, hex, word } from './rom.js'
import { recover, readCredits } from './recovered.js'
import { decodeSample } from './audio.js'

export const sections = {
  Levels: 'Layers',
  Sprites: 'PersonStanding',
  Terrain: 'Mountain',
  Graphics: 'Image',
  Palettes: 'Palette',
  Text: 'Type',
  Music: 'Music2',
  Instruments: 'Piano',
  'Sound effects': 'AudioLines',
  Samples: 'Waves',
  Favorites: 'Star',
  'ROM inspector': 'Cpu',
}
export function library(game) {
  const { r, audio, levels, land, objects, actions, text } = game
  const art = artwork(game)
  const { graphics, palettes, casts } = art
  const cats = Object.fromEntries(Object.keys(sections).map((k) => [k, []]))
  const add = (cat, entry) => {
    const item = { ...entry, cat, id: cat + '-' + cats[cat].length }
    cats[cat].push(item)
    return item
  }
  levels.forEach((l) => add('Levels', { ...l, group: ratings[l.group], tag: styles[l.map.theme] }))
  for (const m of game.maps)
    if (!levels.some((l) => l.map === m))
      add('Levels', {
        group: 'Unlisted',
        discovery: 'Unlisted',
        note: 'None of the 145 named stages points to this layout.',
        name: 'Layout ' + number(m.id),
        num: m.id,
        pos: m.pos,
        map: m,
        tag: styles[m.theme],
      })
  for (const a of actions) add('Sprites', { ...a, group: 'Lemmings', tag: a.side })
  const breaks = [0, 8, 15, 19, 24, 32, 38, 44, 50, 59, 65, 73, 81, 89, 97, 102]
  for (let i = 0; i < breaks.length - 1; i++) {
    const first = breaks[i],
      poses = casts.slice(first, breaks[i + 1])
    add('Sprites', {
      name: 'Cinematic poses ' + number(first) + '–' + number(breaks[i + 1] - 1),
      group: 'Cinematics',
      pos: poses[0].pos,
      frames: poses.map((p) => p.im),
      pal: poses[0].pal,
    })
  }
  objects.forEach((set, i) =>
    set.forEach((o) => {
      const name =
        ['Exit', 'Hatch', 'Flag 1', 'Arrows left', 'Arrows right', 'Liquid', 'Exit top', 'Flag 2'][
          o.id
        ] || 'Obstacle ' + number(o.id)
      const im = o.draw()
      const frames =
        o.transfer?.count > 1 ? Array.from({ length: o.transfer.count }, (_, f) => o.draw(f)) : null
      add('Sprites', {
        name: name + ' · ' + styles[i],
        ...placement(game, i, o.id, true),
        ...([2, 7].includes(o.id)
          ? {
              discovery: 'Animations',
              note: 'Two-player flag. Each theme uses the same 14-frame transfer with its object palette.',
            }
          : {}),
        pos: o.transfer?.pos ?? o.pos,
        pal: o.pal,
        im,
        frames,
        group: styles[i],
      })
    }),
  )
  for (let i = 0; i < land.length; i++) {
    const { pieces, pal, pos } = land[i]
    pieces.forEach((t) =>
      add('Terrain', {
        im: t.im,
        ...placement(game, i, t.index, false),
        name: styles[i] + (i < 5 ? ' ' + number(t.index) : ' landscape'),
        pos: i < 5 ? t.pos : pos,
        group: i < 5 ? styles[i] : 'Special',
        pal,
      }),
    )
  }
  for (const g of graphics) add('Graphics', g)
  for (const p of palettes) add('Palettes', p)
  for (const t of audio.tracks)
    add('Music', {
      ...t,
      track: t.id,
      group: t.id < 7 ? 'Themes' : t.id < 24 ? 'Levels' : 'Special',
      tag: 'SPC700',
    })
  // The effects table starts at $3EB4 in ARAM. Effect banks replace slots
  // with different sample pointers, pitch and envelope parameters.
  // The driver subtracts $A0 from the command before indexing its
  // six-byte instrument table. The effects upload starts at slot $1E.
  function effect(cmd, bank, suffix = '') {
    const e = audio.effects[bank],
      pos = e.params + 4 + (cmd - 0xbe) * 6
    const sample = e.samples[r[pos] - 16]
    add('Sound effects', {
      pos,
      name: 'Effect ' + hex(cmd, 2) + suffix,
      cmd: 0xa00 + cmd,
      bank,
      group: 'Bank ' + number(bank + 1),
      tag: sample ? 'BRR $' + hex(sample.pos) : 'DSP noise',
    })
  }
  for (let cmd = 0xc0; cmd <= 0xe4; cmd++) {
    const bank =
      cmd >= 0xdd ? 5 : cmd >= 0xd6 ? 4 : { 0xc0: 2, 0xc1: 2, 0xc5: 3, 0xc7: 1, 0xce: 3 }[cmd] || 0
    effect(cmd, bank)
  }
  // Bank 7 has one sample, with a different pitch for C0.
  effect(0xc0, 6, ' · Bank 07')
  for (let i = 0; i < 8; i++)
    add('Sound effects', {
      pos: 0x47293 + i,
      name: 'Pitch ' + number(i + 1),
      cmd: 0xab0 + i,
      bank: 0,
      group: 'Pitched',
      tag: 'SPC700',
    })
  for (const [i, s] of audio.samples.entries()) {
    const used = audio.tracks.filter((t) => t.samples.some((a) => a.pos === s.pos))
    const fx = audio.effects.some((e) => e.samples.some((a) => a.pos === s.pos))
    add('Samples', {
      ...s,
      pcm: decodeSample(r, s),
      ...(s.unlisted
        ? {
            discovery: 'Unlisted',
            note: 'Complete BRR record in the sample bank. No pointer in the music or effect sample lists.',
          }
        : {}),
      name: 'Sample ' + number(i + 1),
      group: s.unlisted ? 'Unlisted' : fx ? (used.length ? 'Shared' : 'Effects') : 'Music',
      tag: 'BRR',
      uses: used.map((t) => t.name),
    })
  }
  function strings(start, end, group) {
    for (const m of text.slice(start, end).matchAll(/[ -~]{3,}/g)) {
      const name = m[0].trim().replace('BCDFGHJKLMNPQRSTVWXYZR', 'BCDFGHJKLMNPQRSTVWXYZ')
      if (/[A-Za-z]/.test(name) && name.length < 115)
        add('Text', { pos: start + m.index + m[0].indexOf(name), name, group })
    }
  }
  strings(
    text.slice(0, 0x8000).toLowerCase().indexOf('lemmings sound test mode') - 4,
    text.indexOf('Lemming1') - 56,
    'Sound test',
  )
  strings(text.indexOf('Enter the access code'), text.indexOf('Code for level') + 28, 'Interface')
  strings(text.indexOf('Number of Lemmings') - 4, 0x7fc0, 'Messages')
  readCredits(game, art, add)
  for (const [index, name] of Object.entries(audio.tracks.map((t) => t.name)))
    add('Text', { pos: text.indexOf('Lemming1') - 56 + 8 * index, name, group: 'Sound test' })
  for (let i = 0; i < 14; i++) {
    const pos = text.indexOf('WALKER?') + 8 * i
    if (pos > 0)
      add('Text', {
        pos,
        name: text.slice(pos, pos + 7).replaceAll('?', ''),
        group: 'Status labels',
        size: 7,
      })
  }
  levels.forEach((l) => add('Text', { pos: l.pos + 16, name: l.name, group: 'Level titles', size: 32 }))
  const codes = text.indexOf('Code for level') + 30
  for (let i = 0; i < 150; i++) {
    const pos = codes + i * 7
    add('Text', {
      pos,
      name: text.slice(pos, pos + 7),
      group: 'Access codes',
      ...(i >= 125
        ? {
            discovery: 'Extra codes',
            note:
              'Slot ' +
              (i + 1) +
              ' of 150. The password comparison loop checks only the first 125 codes.',
          }
        : {}),
      tag: i < 125 ? levels[i].name : 'Slot ' + (i + 1),
    })
  }
  for (let i = 0; i < 32; i++)
    add('ROM inspector', { pos: i * 32768, group: 'LoROM', name: 'Bank $' + hex(i, 2) })
  soundDetails(game, cats, add)
  recover(game, art, add)
  const sortFind = (a) =>
    a.name === 'Demo selection layout'
      ? 0
      : a.name === 'Sunsoft mascot'
        ? 1
        : a.name === 'Particle burst'
          ? 2
          : a.discovery === 'Unlisted'
            ? 3
            : 4
  game.finds = Object.values(cats)
    .flat()
    .filter((a) => a.discovery)
    .sort((a, b) => sortFind(a) - sortFind(b))
  game.audit = audit(game, art, cats)
  Object.assign(game.audit, scan(game, art))
  game.music = cats.Music
  game.checksum = r.reduce((a, v) => a + v, 0) & 65535
  game.stored = word(r, 0x7fde)
  return cats
}

function placement(game, style, id, object) {
  const layouts = game.maps.filter((m) => {
    if (object) return (m.theme >= 5 ? 0 : m.theme) === style && m.objects.some((o) => o.id === id)
    return m.theme === style && (style >= 5 || m.terrain.some((t) => t.index === id))
  })
  const stages = game.levels.filter((l) => layouts.includes(l.map))
  const result = { layoutCount: layouts.length, stageCount: stages.length }
  if (!stages.length) {
    result.discovery = 'Unplaced'
    result.note = layouts.length
      ? 'Only placed in unlisted layout ' + layouts.map((m) => number(m.id)).join(', ') + '.'
      : 'No placement in any of the ' +
        game.maps.length +
        ' decoded layouts. Other uses remain possible.'
  }
  return result
}

function soundDetails({ r, audio }, cats, add) {
  const { tracks, effects } = audio
  // Several declared transfer lengths run into the following sample
  // directory. Tim2 has the opposite case, one extra complete record.
  const boundaries = tracks.flatMap((t) => [t.sampleTable, t.params]).concat(0x467d7)
  const presets = new Map()
  for (const t of tracks) {
    const end = Math.min(...boundaries.filter((p) => p > t.params))
    t.voices = []
    for (let p = t.params + 4; p + 6 <= end; p += 6) {
      const sample = t.samples[r[p]]
      if (!sample) continue
      const key = [sample.pos, ...r.slice(p + 1, p + 6)].join('-')
      const outside = p >= t.params + 4 + word(r, t.params)
      if (!presets.has(key)) {
        const n = number(presets.size + 1)
        const entry = add('Instruments', {
          name: 'Instrument ' + n,
          group: 'Music',
          pos: p,
          preset: p,
          track: t.id,
          cmd: 0xa40,
          bank: 0,
          sample: sample.pos,
          tag: 'BRR $' + hex(sample.pos),
          size: 6,
          variable: true,
          refs: [],
          discovery: 'Instruments',
          note: 'Isolated preview using the original sample, envelope and tuning in the driver’s variable-pitch slot.',
        })
        presets.set(key, entry)
      }
      const entry = presets.get(key)
      entry.refs.push({ name: t.name, pos: p, slot: (p - t.params - 4) / 6, outside })
      t.voices.push(entry)
    }
    const music = cats.Music[t.id]
    music.instrumentCount = t.voices.filter((_, i) => i * 6 < word(r, t.params)).length
    music.note = t.voices
      .map(
        (v, i) =>
          'Slot ' + number(i) + ' · ' + v.name + (i >= music.instrumentCount ? ' (beyond upload)' : ''),
      )
      .join('\n')
  }
  for (const a of presets.values()) {
    a.note +=
      '\n' +
      a.refs
        .map(
          (ref) =>
            ref.name +
            ' · Slot ' +
            number(ref.slot) +
            ' · $' +
            hex(ref.pos) +
            (ref.outside ? ' · Beyond declared upload' : ''),
        )
        .join('\n')
  }
  // The driver dispatches $40–AF to slot $BE with a calculated pitch.
  // Three unique sample sources exist across the seven upload banks.
  const heard = new Set()
  for (const [bank, e] of effects.entries()) {
    const pos = e.params + 4,
      sample = e.samples[r[pos] - 16]
    if (!sample || heard.has(sample.pos)) continue
    heard.add(sample.pos)
    add('Sound effects', {
      name: 'Variable pitch · Bank ' + number(bank + 1),
      group: 'Pitched',
      pos,
      cmd: 0xa40,
      bank,
      tag: 'BRR $' + hex(sample.pos),
      variable: true,
      size: 6,
      discovery: 'Instruments',
      note: 'The SPC driver maps commands $40–$AF to 112 pitch steps on slot $BE. This is a range of pitches for one sample.',
    })
  }
  for (const a of cats['Sound effects']) {
    const cmd = a.cmd & 255
    const slot = a.variable ? 0xbe : cmd < 0xc0 ? 0xbf : cmd
    a.banks = effects.flatMap((e, bank) => {
      const pos = e.params + 4 + 6 * (slot - 0xbe),
        sample = e.samples[r[pos] - 16]
      return sample || r[pos] === 0x9f ? [{ bank, pos, sample: sample?.pos }] : []
    })
  }
}
