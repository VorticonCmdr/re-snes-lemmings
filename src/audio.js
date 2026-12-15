import { Apu } from './vendor/apu.js'

const word = (rom, p) => rom[p] | (rom[p + 1] << 8)
const bank8 = (r, p) => word(r, p) + 0x38000
const ptr = (r, p) => (word(r, p) & 32767) + 32768 * r[p + 2]
function sampleList(rom, p) {
  const list = []
  while (word(rom, p) && list.length < 64) {
    const pos = ptr(rom, p)
    list.push({ pos, length: word(rom, pos), loop: word(rom, pos + 2) })
    p += 3
  }
  return list
}
export function audioBank(r) {
  const text = new TextDecoder('latin1').decode(r.subarray(0, 32768))
  const names = text.indexOf('Lemming1') - 56
  const tracks = Array.from({ length: 28 }, (_, id) => {
    const p = bank8(r, 0x454c7 + 2 * id)
    const pos = ptr(r, p)
    return {
      id,
      name: text.slice(names + 8 * id, names + 8 * id + 8).trim(),
      pos,
      sampleTable: bank8(r, p + 3),
      params: bank8(r, p + 5),
      samples: sampleList(r, bank8(r, p + 3)),
    }
  })
  const effects = Array.from({ length: 7 }, (_, i) => ({
    params: bank8(r, 0x455ea + 4 * i),
    samples: sampleList(r, bank8(r, 0x455e8 + 4 * i)),
  }))
  const samples = [
    ...new Map([...effects, ...tracks].flatMap((b) => b.samples.map((s) => [s.pos, s]))).values(),
  ]
  // The directory omits five BRR records. Walk each packed bank too.
  const known = new Set(samples.map((s) => s.pos))
  const afterMiss = tracks[4].pos + word(r, tracks[4].pos) + 8
  for (let pos of [0x60000, afterMiss, 0x70000, 0x78000]) {
    const end = (pos & ~32767) + 32768
    while (word(r, pos) && word(r, pos) % 16 === 0 && pos + word(r, pos) + 4 <= end) {
      const length = word(r, pos),
        loop = word(r, pos + 2)
      if (!known.has(pos)) samples.push({ pos, length, loop, unlisted: true })
      pos += 4 + length
    }
  }
  return { tracks, effects, samples }
}

// Recreate the SPC upload performed by the 65816 routine at $08:D117.
export function player(r, track, effect, command = 1, preset) {
  const apu = new Apu()
  const ram = apu.ram
  function upload(p) {
    const n = word(r, p)
    ram.set(r.subarray(p + 4, p + 4 + n), word(r, p + 2))
    return p + 4 + n
  }
  upload(ptr(r, 0x455e5))
  upload(track.params)
  upload(effect.params)
  let addr = 0x4000
  for (const [bank, base] of [
    [track, 0x3c00],
    [effect, 0x3c40],
  ]) {
    bank.samples.forEach(({ pos, length, loop }, i) => {
      const p = base + 4 * i
      ram[p] = addr
      ram[p + 1] = addr >> 8
      ram[p + 2] = addr + loop
      ram[p + 3] = (addr + loop) >> 8
      ram.set(r.subarray(pos + 4, pos + 4 + length), addr)
      addr += length
    })
  }
  let p = track.pos
  while (word(r, p)) p = upload(p)
  // For isolated auditions, use the driver's variable-pitch slot ($BE)
  // in the private APU instance. The selected track supplies its sample directory.
  if (preset != null) ram.set(r.subarray(preset, preset + 6), 0x3eb4)
  apu.spc.br[0] = 0x800
  for (const cmd of [0, 0xf4, command]) {
    apu.spcReadPorts[0] = cmd
    apu.spcReadPorts[1] = cmd >> 8
    for (let i = 0; i < (cmd === command ? 1024 : 50000); i++) apu.cycle()
  }
  return apu
}

export function decodeSample(rom, { pos, length }) {
  const apu = new Apu(),
    dsp = apu.dsp,
    out = []
  apu.ram.set(rom.subarray(pos + 4, pos + 4 + length))
  dsp.decodeOffset[0] = 0
  for (let i = 0; i + 9 <= length; i += 9) {
    dsp.decodeBrr(0)
    for (let j = 3; j < 19; j++) out.push(dsp.decodeBuffer[j] / 16384)
    if (dsp.prevFlags[0] & 1) break
  }
  return Float32Array.from(out)
}
export function audioChunk(apu, blocks = 16) {
  const left = new Float32Array(blocks * 512),
    right = new Float32Array(blocks * 512)
  for (let i = 0; i < blocks; i++) {
    apu.dsp.sampleOffset = 0
    for (let j = 0; j < 16384; j++) apu.cycle()
    left.set(apu.dsp.samplesL.subarray(0, 512), 512 * i)
    right.set(apu.dsp.samplesR.subarray(0, 512), 512 * i)
  }
  return [left, right]
}
