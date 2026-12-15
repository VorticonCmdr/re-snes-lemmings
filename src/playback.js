import { $, icon, btn, esc, duration, notify } from './ui.js'

let replay,
  context,
  gain,
  active,
  worker,
  tick,
  queue = [],
  nextTime,
  start,
  paused = false,
  volume = 0.72,
  loop = false,
  speed = 1
const view = () => $('#player')
export const playing = () => (active && !paused ? active.id : null)
function changed() {
  document.dispatchEvent(new Event('playstate'))
}
export function stop() {
  worker?.terminate()
  worker = null
  clearInterval(tick)
  queue.forEach((source) => {
    source.onended = null
    source.stop()
  })
  queue = []
  replay = null
  active = null
  view().onclick = null
  view().replaceChildren()
  document.body.classList.remove('listening')
  changed()
}
export function toggle() {
  if (!active) return
  if (replay) {
    replay()
    return
  }
  paused = !paused
  if (paused) context.suspend()
  else context.resume()
  $('#toggle').innerHTML = icon(paused ? 'Play' : 'Pause')
  $('#toggle').setAttribute('aria-label', paused ? 'Resume' : 'Pause')
  changed()
}
export function play(entry, r, items) {
  if (active?.id === entry.id && active.cmd === entry.cmd && active.bank === entry.bank) {
    toggle()
    return
  }
  stop()
  active = entry
  paused = false
  if (!context) {
    context = new AudioContext()
    gain = context.createGain()
    gain.connect(context.destination)
  }
  context.resume()
  gain.gain.value = volume
  start = nextTime = context.currentTime
  document.body.classList.add('listening')
  view().innerHTML = `<span class="album">${icon('AudioLines', 23)}</span><div class="track"><strong>${esc(entry.name)}</strong><small>${entry.cat} · ${esc(entry.tag)}</small></div>
    <div class="row">${btn('SkipBack', 'Previous', 'prevSound')}<button id="toggle" aria-label="Pause" class="icon primary">${icon('Pause')}</button>${btn('SkipForward', 'Next', 'nextSound')}</div>
    <span id="elapsed">0:00</span>
    <div class="volume">${icon('Volume2')}<input aria-label="Volume" type="range" min="0" max="1" step=".01" value="${volume}"></div>
    ${entry.pcm ? `<select aria-label="Sample speed" id="speed">${[0.25, 0.5, 1, 2].map((n) => `<option value="${n}" ${n === speed ? 'selected' : ''}>${n}×</option>`).join('')}</select>` : ''}
    ${btn('Repeat2', 'Loop', 'repeat', loop ? 'green' : '')}${btn('X', 'Stop playback', 'stop')}`
  const step = (n) =>
    play(items[(items.findIndex((v) => v.id === entry.id) + n + items.length) % items.length], r, items)
  view().onclick = (e) => {
    const action = e.target.closest('button')?.dataset.act
    if (e.target.closest('#toggle')) toggle()
    if (action === 'stop') stop()
    if (action === 'prevSound') step(-1)
    if (action === 'nextSound') step(1)
    if (action === 'repeat') {
      loop = !loop
      e.target.closest('button').classList.toggle('green', loop)
      if (entry.pcm && queue[0]) queue[0].loop = loop
      if (loop && replay) replay()
    }
  }
  $('.volume input').oninput = (e) => {
    gain.gain.value = volume = Number(e.target.value)
  }
  function schedule(data, final = false) {
    const src = context.createBufferSource(),
      buffer = context.createBuffer(data.length, data[0].length, 32000)
    data.forEach((v, i) => buffer.copyToChannel(v, i))
    src.buffer = buffer
    src.connect(gain)
    if (entry.pcm) {
      src.playbackRate.value = speed
      src.loop = loop
      const loopFrame = Math.floor(entry.loop / 9) * 16
      if (loopFrame < entry.pcm.length) src.loopStart = loopFrame / 32000
    }
    nextTime = Math.max(context.currentTime, nextTime)
    src.start(nextTime)
    nextTime += buffer.duration
    queue.push(src)
    src.onended = () => {
      queue = queue.filter((a) => a !== src)
      if (final) {
        if (loop) {
          stop()
          play(entry, r, items)
        } else {
          worker?.terminate()
          worker = null
          paused = true
          clearInterval(tick)
          replay = () => {
            stop()
            play(entry, r, items)
          }
          $('#toggle').innerHTML = icon('Play')
          $('#toggle').setAttribute('aria-label', 'Replay')
          changed()
        }
      } else if (worker && !ended) worker.postMessage({})
    }
  }
  let ended = false
  if (entry.pcm) {
    schedule([entry.pcm], true)
    $('#speed').onchange = (e) => {
      speed = Number(e.target.value)
      if (queue[0]) queue[0].playbackRate.value = speed
    }
  } else {
    worker = new Worker(new URL('./sound-worker.js', import.meta.url), { type: 'module' })
    let quiet = 0,
      chunks = 0
    worker.onmessage = ({ data }) => {
      if (ended) return
      if (!chunks++) start = context.currentTime
      quiet = data.some((a) => a.some((x) => Math.abs(x) > 0.0005)) ? 0 : quiet + 1
      ended = entry.cmd ? quiet >= 1 || chunks >= 20 : quiet >= 10
      schedule(data, ended)
      if (chunks < 4 && !ended) worker.postMessage({})
    }
    worker.onerror = () => {
      stop()
      notify('Unable to render this sound.')
    }
    worker.postMessage({
      rom: r,
      track: entry.track,
      cmd: entry.cmd,
      bank: entry.bank,
      preset: entry.preset,
    })
  }
  tick = setInterval(() => ($('#elapsed').innerText = duration(context.currentTime - start)), 200)
  changed()
}
