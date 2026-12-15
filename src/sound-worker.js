import { audioChunk, player, audioBank } from './audio.js'
let processor
self.onmessage = ({ data }) => {
  if (data.rom) {
    const { tracks, effects } = audioBank(data.rom)
    processor = player(
      data.rom,
      tracks[data.track || 0],
      effects[data.bank || 0],
      data.cmd || 1,
      data.preset,
    )
  }
  const channels = audioChunk(processor)
  postMessage(
    channels,
    channels.map((a) => a.buffer),
  )
}
