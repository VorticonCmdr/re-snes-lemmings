import apuLicense from './vendor/LICENSE.txt?raw'
import { $, icon, btn, esc, duration, download } from './ui.js'
import { hex, number, renderMap, tiles, skills, styles, palette, cssColor } from './rom.js'
import { canvas } from './art.js'
import { play, playing } from './playback.js'
const dlg = $('dialog')
let target, game, items, timer
export function closeDetail() {
  clearInterval(timer)
  dlg.close()
  dlg.innerHTML = ''
  target = null
}
export function moveDetail(delta) {
  if (target)
    openDetail(game, items, items[(items.indexOf(target) + delta + items.length) % items.length])
}
dlg.oncancel = closeDetail
dlg.addEventListener('click', (e) => {
  if (e.target === dlg) closeDetail()
})
const head = (
  name,
  label,
  nav = true,
) => `<div class="detailtop"><div><small>${esc(label)}</small><h2>${esc(name)}</h2></div>
  ${nav ? btn('ChevronLeft', 'Previous asset', 'prev') + btn('ChevronRight', 'Next asset', 'next') : ''}${btn('X', 'Close', 'close')}</div>`
export function shortcuts() {
  dlg.className = 'shortcuts'
  dlg.innerHTML = `<section>${head('Keyboard shortcuts', 'Asset explorer', false)}
    ${[
      ['/', 'Search across all assets'],
      ['← →', 'Previous or next asset'],
      ['Space', 'Play or pause audio'],
      ['Esc', 'Close viewer or clear search'],
      ['?', 'Show keyboard shortcuts'],
    ]
      .map(([k, t]) => `<p>${t}<kbd>${k}</kbd></p>`)
      .join('')}
    <p>Drop a Lemmings .smc file anywhere to open it.</p><details><summary>Audio emulator · SnesJs license</summary><pre style="white-space:pre-wrap">${esc(apuLicense)}</pre></details></section>`
  dlg.onclick = (e) => {
    if (e.target.closest('button')) closeDetail()
  }
  dlg.showModal()
}
const field = (key, value) => `<div class="field"><small>${key}</small><b>${esc(value)}</b></div>`
function colors(pal) {
  return `<div class="colors">${pal.map((c) => `<div><i style="background:${cssColor(c)}"></i><code>${cssColor(c)}</code></div>`).join('')}</div>`
}
export function openDetail(g, entries, a) {
  clearInterval(timer)
  game = g
  items = entries
  target = a
  const { r } = g,
    map = a.map,
    raw = a.cat === 'ROM inspector'
  const title = a.map
    ? a.group + ' ' + number(a.num) + ' · ' + styles[map.theme]
    : a.cat + ' / ' + a.group + (a.side ? ' / ' + a.side : '')
  let mask = false,
    zoom = 0,
    frame = 0,
    im,
    obj = true,
    land = true,
    steel = false,
    bpp = 4,
    offset = a.pos,
    idx = 0,
    cols = 32
  const img = map || a.im || a.frames || raw
  const audio = a.track != null || a.cmd || a.pcm
  const song = audio ? a : g.music[a.song]
  const songButton = () => icon(playing() === song?.id ? 'Pause' : 'Play', 15) + esc(song?.name)
  if (map && innerWidth < 700) zoom = 1
  const audioDetails = audio
    ? `<div class="facts">${a.pcm ? field('BRR data', a.length + ' B') + field('Loop offset', a.loop + ' B') + field('PCM samples', a.pcm.length) : a.cmd ? field('SPC command', '$' + hex(a.cmd, 4)) + field('Sound bank', number(a.bank + 1)) : field('Track', number(a.track + 1)) + field('Instruments', a.samples.length)}</div>
    <div class="bar"><button class="song" data-id="${a.id}" data-act="song">${songButton()}</button>${a.pcm ? btn('Download', 'Download WAV', 'wav') : ''}</div>
    ${a.pcm ? `<p>${a.unlisted ? 'Absent from the music and effect directories' : a.uses.length ? 'Instruments in ' + esc(a.uses.join(', ')) : 'Effect sample'}</p>` : a.samples ? `<p>Sample records · ${a.samples.map((s) => '$' + hex(s.pos)).join('  ')}</p>` : `<p>${esc(a.tag)}</p>`}`
    : ''
  const layers = map
    ? `<label><input id="land" type="checkbox" checked>Terrain</label><label><input type="checkbox" id="obj" checked>Objects</label><label><input type="checkbox" id="steel">Steel (${map.steel.length})</label>`
    : ''
  const stats = !map
    ? ''
    : `<div class="facts">${field('Terrain pieces', map.terrain.length)}${field('Objects', map.objects.length)}${field('Layout', '$' + hex(map.pos))}
    ${a.total ? field('Lemmings', a.total) + field('Rescue', a.save + ' of ' + a.total) + field('Time', duration(a.time)) : ''}
    ${a.skills ? field('Release rate', a.rate) : ''}${a.code ? field('Access code', a.code) : ''}</div>
    ${a.skills ? `<h5>Skills</h5><div class="skills">${a.skills.map((n, i) => field(skills[i], n)).join('')}</div>` : ''}`
  const tools = raw
    ? `<div class="rawtools"><label>Offset $<input id="offset" value="${hex(offset)}" maxlength="6"></label>
    <select aria-label="Bit depth" id="bpp"><option>4 bpp</option><option>2 bpp</option><option>8 bpp</option></select>
    <label>Tiles wide <input id="cols" type="number" value="32" min="1" max="64"></label>
    <select aria-label="Palette" id="pal"><option>Grayscale</option>${['Dirt', 'Fire', 'Marble', 'Pillar', 'Crystal', 'Interface'].map((s) => '<option>' + s + '</option>').join('')}</select>
    <span>32 KiB bank</span></div>`
    : ''
  dlg.className = img ? 'visual' : 'record'
  dlg.innerHTML = `<section>${head(a.name, title)}
  ${tools}${audioDetails}${
    img
      ? `<div class="stage ${map ? 'map' : ''}"><div class="sheet"></div></div><div class="bar">${layers}
    ${a.masks ? '<label><input id="mask" type="checkbox">Mask</label>' : ''}
    ${a.frames ? `${btn('Pause', 'Play or pause frames', 'animate')}<input type="range" min="0" max="${a.frames.length - 1}" id="frame" value="0" aria-label="Frame"><span id="frameCount"></span>` : ''}
    ${song ? `<button data-act="song" data-id="${song?.id}" class="song" title="Play level music">${songButton()}</button>` : ''}<span class="space"></span>${btn('Minus', 'Zoom out', 'minus')}<button id="scale" data-act="fit">Fit</button>${btn('Plus', 'Zoom in', 'plus')}${btn('Grid3x3', 'Pixel grid', 'grid')}${btn('Download', 'Download PNG', 'png')}</div>`
      : a.cat === 'Text'
        ? `<pre>${esc(a.name)}</pre>`
        : ''
  }
    ${stats}
    ${a.pal && !map ? colors(a.pal) : ''}
    <div class="meta"><span id="source"></span><span id="dims"></span></div>
    <details ${raw || !img ? 'open' : ''}><summary>ROM bytes</summary><pre id="bytes"></pre></details>
    </section>`
  if (!dlg.open) dlg.showModal()
  dlg.scrollTop = 0
  const stage = $('.stage')
  function size() {
    const node = stage.querySelector('canvas')
    if (!node) return
    const ratio =
      zoom || Math.min((stage.clientWidth - 2) / node.width, (stage.clientHeight - 2) / node.height, 16)
    node.style.width = node.width * ratio + 'px'
    node.style.height = node.height * ratio + 'px'
    $('#scale').textContent = zoom ? zoom + '×' : 'Fit'
    stage.style.setProperty('--step', Math.max(1, ratio >= 6 ? ratio : 8 * ratio) + 'px')
  }
  function show() {
    if (raw) dlg.querySelector('h2').textContent = 'Bank $' + hex(offset >> 15, 2)
    if (img) {
      if (raw) {
        const n = 1 << bpp
        const pal = idx
          ? palette(r, idx === 6 ? 0x84000 : 0x84160 + 32 * (idx - 1), n)
          : Array.from({ length: n }, (_, i) => 0xff000000 | (Math.round((i * 255) / (n - 1)) * 0x10101))
        im = tiles(r, offset, Math.min(32768, r.length - offset), pal, bpp, cols)
      } else if (map) im = renderMap(g, map, { objects: obj, terrain: land })
      else im = mask ? a.masks[frame] : a.frames?.[frame] || a.im
      const node = canvas(im)
      if (steel) {
        const c = node.getContext('2d')
        c.fillStyle = '#ff568588'
        map.steel.forEach((s) => c.fillRect(s.x, s.y, s.w, s.h))
      }
      const sheet = stage.querySelector('.sheet')
      const previous = sheet.firstElementChild
      if (previous && previous.width === node.width && previous.height === node.height) {
        const ctx = previous.getContext('2d')
        ctx.clearRect(0, 0, node.width, node.height)
        ctx.drawImage(node, 0, 0)
      } else sheet.replaceChildren(node)
      size()
      if (a.frames) {
        $('#frame').value = frame
        $('#frameCount').innerText = frame + 1 + ' / ' + a.frames.length
      }
      $('#dims').textContent = im.width + ' × ' + im.height + ' px'
    }
    $('#source').textContent =
      'ROM $' +
      hex(offset) +
      '  ·  LoROM $' +
      hex(offset >> 15, 2) +
      ':' +
      hex(32768 + (offset & 32767), 4)
    const len = raw
      ? 32768
      : map
        ? a.skills
          ? 48
          : map.length + 2
        : a.cat === 'Text'
          ? a.size || a.name.length
          : a.cat === 'Palettes'
            ? a.pal.length * 2
            : 128
    const rows = []
    for (let i = offset; i < Math.min(offset + len, r.length); i += 16) {
      const d = r.subarray(i, Math.min(offset + len, i + 16))
      rows.push(
        hex(i) +
          '  ' +
          Array.from(d, (v) => hex(v, 2))
            .join(' ')
            .padEnd(48) +
          '  ' +
          Array.from(d, (v) => (v >= 32 && v < 127 ? String.fromCharCode(v) : '.')).join(''),
      )
    }
    $('#bytes').textContent = rows.join('\n')
  }
  show()
  if (map && zoom) stage.scrollLeft = map.scroll - 24
  function animate(start) {
    clearInterval(timer)
    timer = null
    if (start)
      timer = setInterval(() => {
        frame = (frame + 1) % a.frames.length
        show()
      }, 130)
    $('button[data-act=animate]').innerHTML = icon(timer ? 'Pause' : 'Play')
  }
  if (a.frames) animate(a.frames.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  function scale(delta) {
    const node = stage.querySelector('canvas')
    const old = node.clientWidth / node.width,
      cx =
        node.clientWidth <= stage.clientWidth
          ? 0.5
          : (stage.scrollLeft + stage.clientWidth / 2) / node.clientWidth,
      cy =
        node.clientHeight <= stage.clientHeight
          ? 0.5
          : (stage.scrollTop + stage.clientHeight / 2) / node.clientHeight
    zoom = delta
      ? Math.max(
          0.25,
          Math.min(
            40,
            delta > 0 ? Math.floor(old + 0.01) + 1 : old > 1 ? Math.ceil(old - 0.01) - 1 : old / 2,
          ),
        )
      : 0
    size()
    stage.scrollLeft = node.clientWidth * Math.min(0.99, cx) - stage.clientWidth / 2
    stage.scrollTop = node.clientHeight * Math.min(0.99, cy) - stage.clientHeight / 2
  }
  if (stage) {
    stage.onwheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      scale(e.deltaY < 0 ? 1 : -1)
    }
    stage.onpointerdown = (e) => {
      if (e.pointerType === 'touch') return
      stage.setPointerCapture(e.pointerId)
      const x = e.clientX + stage.scrollLeft,
        y = e.clientY + stage.scrollTop
      stage.onpointermove = (t) => {
        stage.scrollLeft = x - t.clientX
        stage.scrollTop = y - t.clientY
      }
    }
    stage.onlostpointercapture = () => (stage.onpointermove = null)
    stage.ondblclick = () => scale(zoom ? 0 : 1)
  }
  dlg.onclick = (e) => {
    switch (e.target.closest('button')?.dataset.act) {
      case 'song':
        play(song, r, audio ? items : g.music)
        dlg.querySelector('.song').innerHTML = songButton()
        break
      case 'prev':
        moveDetail(-1)
        break
      case 'next':
        moveDetail(1)
        break
      case 'close':
        closeDetail()
        break
      case 'minus':
        scale(-1)
        break
      case 'plus':
        scale(1)
        break
      case 'fit':
        scale(0)
        break
      case 'grid':
        stage.classList.toggle('lined')
        e.target.closest('button').classList.toggle('green')
        break
      case 'wav':
        download(wav(a.pcm), a.name + '.wav')
        break
      case 'png':
        stage.querySelector('canvas').toBlob((b) => download(b, a.name + '.png'))
        break
      case 'animate':
        animate(!timer)
        break
    }
  }
  dlg.oninput = (e) => {
    const v = e.target
    if (v.id === 'frame') {
      animate(false)
      frame = +v.value
    }
    if (v.id === 'mask') {
      mask = v.checked
      offset = a.pos + (mask ? 0x22be : 0)
    }
    if (v.id === 'obj') obj = v.checked
    if (v.id === 'steel') steel = v.checked
    if (v.id === 'land') land = v.checked
    if (raw) {
      offset = Math.max(0, Math.min(r.length - 64, parseInt($('#offset').value, 16) || 0))
      cols = Math.max(1, Math.min(64, Math.floor(+$('#cols').value) || 32))
      bpp = parseInt($('#bpp').value)
      idx = $('#pal').selectedIndex
    }
    const x = stage.scrollLeft,
      y = stage.scrollTop
    show()
    stage.scrollLeft = x
    stage.scrollTop = y
  }
}

function wav(pcm) {
  const payload = new ArrayBuffer(44 + pcm.length * 2),
    view = new DataView(payload)
  const write = (index, text) =>
    new Uint8Array(payload, index, text.length).set(new TextEncoder().encode(text))
  write(0, 'RIFF')
  view.setUint32(4, payload.byteLength - 8, true)
  write(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, 32000, true)
  view.setUint32(28, 64000, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, payload.byteLength - 44, true)
  pcm.forEach((v, i) => view.setInt16(44 + 2 * i, Math.round(v * 32767), true))
  return new Blob([payload], { type: 'audio/wav' })
}
