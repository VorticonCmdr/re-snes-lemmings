import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { previewLead } from '../src/scan.js'
import { parse, renderMap, word } from '../src/rom.js'
import { library } from '../src/library.js'
import { player, audioChunk } from '../src/audio.js'

const roms = existsSync('game') ? readdirSync('game').filter((f) => f.endsWith('.smc')) : []
const read = (f) => new Uint8Array(readFileSync('game/' + f))
for (const file of roms) {
  test(file, () => {
    const r = read(file),
      game = parse(r),
      cats = library(game)
    assert.equal(game.stored === game.checksum, !/\[(b1|h1C)\]/.test(file))
    assert.equal(game.maps.length, r[0x7fd9] === 0 ? 105 : 109)
    assert.equal(game.levels.length, 145)
    assert.equal(game.levels[0].name, 'Just dig!')
    assert.equal(game.levels[0].map.id, 73)
    assert.equal(game.levels[0].song, 23)
    for (const level of game.levels) {
      assert.ok(level.name && level.map)
      assert.ok(level.save <= level.total)
      if (level.index < 125) {
        assert.ok(cats.Music[level.song])
        assert.match(level.code, /^[A-Z]{7}$/)
      }
    }
    for (const m of game.maps) {
      const pieces = game.land[m.theme].pieces
      for (const rec of m.terrain) assert.ok(pieces[rec.index])
      for (const rec of m.objects) assert.ok(game.objects[m.theme > 4 ? 0 : m.theme][rec.id])
      const im = renderMap(game, m)
      assert.ok(im.data.some(Boolean), 'empty layout ' + m.id)
    }
    for (const a of Object.values(cats).flat()) {
      assert.ok(a.pos >= 0 && a.pos < r.length, a.name)
      if (a.im) assert.ok(a.im.data.some(Boolean), a.name)
      if (a.frames)
        assert.ok(
          a.frames.some((f) => f.data.some(Boolean)),
          a.name,
        )
    }
    assert.equal(cats.Music.length, 28)
    assert.equal(cats['Sound effects'].length, 49)
    for (const a of cats['Sound effects']) assert.ok(a.banks.some((b) => b.bank === a.bank))
    assert.equal(cats.Instruments.length, 43)
    assert.deepEqual(
      cats.Instruments.flatMap((a) => a.refs.filter((x) => x.outside).map((x) => [x.name, x.slot])),
      [['Tim2', 17]],
    )
    assert.equal(game.credits.events[1].length, 8)
    assert.equal(game.credits.labels[game.credits.events[1][0].id], 'OPENNING DEMO')
    assert.ok(cats.Graphics.some((a) => a.name === 'Demo selection layout'))
    assert.ok(cats.Graphics.some((a) => a.name.includes('Settings and sound test')))
    const poses = cats.Sprites.filter((a) => a.group === 'Pose lists')
    assert.equal(poses.length, 42)
    assert.equal(new Set(poses.flatMap((a) => a.frames)).size, 102)
    assert.equal(
      cats.Sprites.filter((a) => a.name.startsWith('Flag') && a.frames?.length === 14).length,
      10,
    )
    assert.equal(cats.Sprites.find((a) => a.name === 'Particle burst').frames.length, 52)
    assert.equal(cats.Text.filter((a) => a.discovery === 'Extra codes').length, 25)
    const unplaced = game.finds.filter((a) => a.discovery === 'Unplaced')
    assert.equal(unplaced.length, r[0x7fd9] === 0 ? 16 : 15)
    assert.ok(unplaced.every((a) => a.stageCount === 0))
    if (r[0x7fd9] !== 0) assert.equal(unplaced.filter((a) => a.layoutCount > 0).length, 3)
    for (const label of game.credits.labels)
      if (label.trim())
        assert.ok(
          cats.Text.some((a) => a.name === label),
          label,
        )
    for (const { planes, pieces } of game.land.slice(0, 5)) {
      const coverage = new Uint8Array(planes[0].length)
      for (const { pos } of pieces) {
        const off = word(r, pos)
        coverage.fill(1, off, off + r[pos + 2] * r[pos + 3])
      }
      assert.ok(coverage.every(Boolean), 'unreferenced terrain plane data')
      assert.ok(planes.every((p) => p.length === coverage.length))
    }
    const { ranges, totals, checks, leads } = game.audit
    assert.ok(checks.every((s) => s.found === s.total))
    assert.equal(leads.length, r[0x7fd9] === 0 ? 11 : 1)
    for (const lead of leads) {
      const a = previewLead(r, lead)
      if (r[0x7fd9] === 0) assert.equal(a.im.width * a.im.height, 960)
      else {
        assert.equal(a.pos, 0x3d1ac)
        assert.equal(a.pcm.length, 32)
        assert.ok(a.pcm.every((x) => Math.abs(x) < 0.0001))
      }
    }
    assert.equal(ranges[0].start, 0)
    for (let i = 1; i < ranges.length; i++) assert.equal(ranges[i - 1].end, ranges[i].start)
    assert.equal(ranges.at(-1).end, game.r.length)
    assert.equal(
      Object.values(totals).reduce((a, b) => a + b),
      game.r.length,
    )
    assert.equal(new Set(cats['Sound effects'].map((e) => e.bank)).size, 7)
    assert.equal(cats.Samples.length, 83)
    assert.equal(cats.Samples.filter((a) => a.unlisted).length, 5)
    for (const a of cats.Samples) assert.ok(a.pcm.some(Boolean))
  })
}
test('Rejects an invalid image size', () => {
  assert.throws(() => parse(new Uint8Array(1024)))
})
const file = roms.find((f) => f.includes('V1.1'))
const original = file && read(file)
const requiresUS11 = { skip: original ? false : 'Requires a local US V1.1 ROM' }
test('Copier header', requiresUS11, () => {
  const headered = new Uint8Array(0x100200)
  headered.set(original, 512)
  assert.equal(parse(headered).levels[1].name, 'Only floaters can survive this')
})
test('Every soundtrack entry, instrument and effect produces PCM', requiresUS11, () => {
  const game = parse(original),
    cats = library(game)
  for (const a of [...cats.Music, ...cats.Instruments, ...cats['Sound effects']]) {
    const apu = player(
      original,
      game.audio.tracks[a.track ?? 0],
      game.audio.effects[a.bank ?? 0],
      a.cmd,
      a.preset,
    )
    const channels = audioChunk(apu, 48)
    assert.ok(
      channels.some((data) => data.some((v) => Math.abs(v) > 0.001)),
      a.name,
    )
  }
})
