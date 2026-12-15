import { audioBank, audioChunk, player } from './audio.js'
let r, bank
self.onmessage = ({ data }) => {
  if (data.rom) {
    r = data.rom
    bank = audioBank(r)
    return
  }
  const { cat, id, track, cmd } = data
  const synth = player(r, bank.tracks[track ?? 0], bank.effects[data.bank ?? 0], cmd ?? 1, data.preset)
  const [left, right] = audioChunk(synth, cmd ? 32 : 96)
  const pcm = new Float32Array(80)
  for (let i = 0; i < left.length; i++) {
    const j = Math.floor((i * 80) / left.length)
    pcm[j] = Math.max(pcm[j], Math.abs(left[i]), Math.abs(right[i]))
  }
  self.postMessage({ cat, id, pcm })
}
