import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { parse, renderMap } from '../src/rom.js'
import { library } from '../src/library.js'
import { player, audioChunk } from '../src/audio.js'

const roms = readdirSync('game').filter((f) => f.endsWith('.smc'))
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
    assert.equal(cats['Sound effects'].length, 46)
    assert.equal(new Set(cats['Sound effects'].map((e) => e.bank)).size, 7)
    assert.equal(cats.Samples.length, 83)
    assert.equal(cats.Samples.filter((a) => a.unlisted).length, 5)
    for (const a of cats.Samples) assert.ok(a.pcm.some(Boolean))
  })
}
const original = read(roms.find((f) => f.includes('V1.1')))
test('Copier header and validation', () => {
  const headered = new Uint8Array(0x100200)
  headered.set(original, 512)
  assert.equal(parse(headered).levels[1].name, 'Only floaters can survive this')
  assert.throws(() => parse(new Uint8Array(1024)))
})
test('Every soundtrack entry and effect produces PCM', () => {
  const game = parse(original),
    cats = library(game)
  for (const a of [...cats.Music, ...cats['Sound effects']]) {
    const apu = player(original, game.audio.tracks[a.track ?? 0], game.audio.effects[a.bank ?? 0], a.cmd)
    const channels = audioChunk(apu, 48)
    assert.ok(
      channels.some((data) => data.some((v) => Math.abs(v) > 0.001)),
      a.name,
    )
  }
})
