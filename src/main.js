import { previewLead } from './scan.js'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import { parse, number, hex, cssColor, tiles, palette, word } from './rom.js'
import { sections, library } from './library.js'
import { canvas, panorama, preview } from './art.js'
import { $, $$, icon, esc, btn, notify, duration } from './ui.js'
import { openDetail, closeDetail, moveDetail, shortcuts } from './viewer.js'
import { mapPanel } from './map-panel.js'
import { play, playing, stop, toggle } from './playback.js'

// Only the development server can discover files in the local collection.
const files = import.meta.env.DEV ? (await import('./local-roms.js')).files : {}
const roms = Object.entries(files)
  .map(([path, url]) => ({ name: path.split('/').pop(), url }))
  .sort((a, b) => Number(b.name.includes('V1.1')) - Number(a.name.includes('V1.1')))
let current,
  game,
  cats,
  category = 'Levels',
  filter = '',
  search = '',
  order = '',
  list = false,
  items = [],
  fav = new Set(),
  request = 0
const isAudio = (a) => a.cmd || a.pcm || a.track != null
const top = $('#top'),
  aside = $('aside'),
  controls = $('#controls'),
  grid = $('#results')
function header() {
  top.innerHTML = `${btn('Menu', 'Navigation', 'nav', 'mobile')}
  <button class="brand" data-cat="Levels"><span id="logo"></span><span>Lemmings<small>Asset Explorer</small></span></button>
  <div class="tools">
    <label class="search">${icon('Search', 18)}<input type="search" autocapitalize="off" placeholder="Search all assets…" aria-label="Search all assets" value="${esc(search)}"><kbd>/</kbd></label>
    <div class="rom-picker"><button class="rom" aria-expanded="false" data-act="rom"><i class="${game.stored === game.checksum ? '' : 'mismatch'}"></i><span>${esc(current.name)}</span><b>${['JPN', 'USA', 'EUR'][game.r[0x7fd9]]} 1.${game.r[0x7fdb]}</b>${icon('ChevronDown', 16)}</button><div class="popover" hidden>
      <h5>Game files</h5>
      ${roms.map((rom, i) => `<button data-load="${i}">${icon('File', 16)}${esc(rom.name)}${rom === current ? icon('Check', 16) : ''}</button>`).join('')}
    </div></div>
    <button class="open" data-act="open" aria-label="Open ROM">${icon('Upload', 16)}<span>Open ROM</span></button>
  </div>`
  const mark = document.createElement('canvas')
  mark.width = 26
  mark.height = 36
  mark
    .getContext('2d')
    .drawImage(canvas(cats.Sprites.find((a) => a.group === 'Cinematics').frames[2]), -2, -12)
  $('#logo').append(mark)
  $('#favicon').href = mark.toDataURL()
  $('.search input').oninput = (e) => {
    search = e.target.value
    filter = ''
    order = ''
    update()
  }
}
function sidebar() {
  const blocks = {
    Library: ['Levels', 'Sprites', 'Terrain', 'Graphics', 'Palettes', 'Text'],
    Audio: ['Music', 'Instruments', 'Sound effects', 'Samples'],
    Workspace: ['Discoveries', 'Favorites', 'ROM inspector'],
  }
  aside.innerHTML =
    Object.entries(blocks)
      .map(
        ([heading, names]) =>
          `<h5>${heading}</h5>${names
            .map(
              (name) => `
    <button class="nav ${category === name && !search ? 'active' : ''}" data-cat="${name}">${icon(name === 'Discoveries' ? 'Telescope' : sections[name], 18)}${name}<span>${name === 'ROM inspector' ? '' : name === 'Favorites' ? fav.size : name === 'Discoveries' ? game.finds.length : cats[name].length}</span></button>`,
            )
            .join('')}`,
      )
      .join('') +
    `<button class="help" data-act="help">${icon('Keyboard', 17)}Shortcuts<kbd>?</kbd></button>`
}
function section() {
  const searching = search.trim().length > 0
  const finds = !searching && category === 'Discoveries'
  let entries =
    searching || category === 'Favorites'
      ? Object.values(cats).flat()
      : finds
        ? game.finds.slice()
        : cats[category].slice()
  if (searching) {
    const q = search.trim().toLowerCase().split(/\s+/)
    entries = entries.filter((a) => {
      const s = [
        a.cat,
        a.group,
        a.name,
        a.tag,
        a.discovery,
        a.num && number(a.num),
        a.code,
        '$' + hex(a.pos),
      ]
        .join(' ')
        .toLowerCase()
      return q.every((w) => s.includes(w))
    })
  } else if (category === 'Favorites') entries = entries.filter((a) => fav.has(a.id))
  const key = searching || category === 'Favorites' ? 'cat' : finds ? 'discovery' : 'group'
  const groups = [...new Set(entries.map((a) => a[key]))]
  if (category === 'Sound effects' && !searching) groups.sort()
  if (!groups.includes(filter)) filter = ''
  const n = entries.length
  if (filter) entries = entries.filter((a) => a[key] === filter)
  if (order === 'az') entries.sort((a, b) => a.name.localeCompare(b.name))
  if (order === 'za') entries.sort((a, b) => b.name.localeCompare(a.name))
  if (order === 'offset') entries.sort((a, b) => a.pos - b.pos)
  const title = searching ? 'Search results' : category
  const subtitle = searching
    ? `${n} matches for “${esc(search)}”`
    : {
        Levels: `145 stages across 6 ratings · ${n - 145} unlisted layout${n - 145 === 1 ? '' : 's'}`,
        'ROM inspector': `1 MiB · LoROM · ${['Japan', 'USA', 'Europe'][game.r[0x7fd9]]} · Revision ${game.r[0x7fdb]} · Checksum $${hex(game.checksum, 4)} ${game.stored === game.checksum ? 'verified' : '≠ header $' + hex(game.stored, 4)}`,
        Discoveries: 'Recovered assets and unlisted records',
        Instruments:
          n + ' distinct sample, envelope and tuning combinations · Open details to change pitch',
        Music: 'Original sound test · SPC700 playback',
        Samples: 'BRR waveforms · 32 kHz source playback',
        Sprites: 'Character frames and level objects',
        Terrain: 'Individual pieces and special landscapes',
        'Sound effects': 'Sound driver commands by sample bank',
        Text: 'Game messages, credits and access codes',
        Favorites: 'Saved in this browser',
        Palettes: 'Original 15-bit SNES colors',
        Graphics: 'Screens, overlays and tile sheets',
      }[category]
  const hero = $('#hero')
  if (!hero.children.length) hero.append(panorama(game))
  hero.querySelector('div')?.remove()
  hero.insertAdjacentHTML('beforeend', `<div><h1>${title}</h1><p>${subtitle}</p></div>`)
  controls.innerHTML = `<div class="filters">${(groups.length > 1 ? ['', ...groups] : []).map((g) => `<button data-filter="${g}" class="${filter === g ? 'selected' : ''}">${g || 'All'}</button>`).join('')}</div>
  ${groups.length > 1 ? `<select class="mobileFilter" aria-label="Filter results"><option value="">${!searching && category === 'Levels' ? 'All ratings' : 'All groups'}</option>${groups.map((g) => `<option>${esc(g)}</option>`).join('')}</select>` : '<div class="mobileFilter"></div>'}
  <div class="view"><label class="sort" title="Sort by">${icon('ArrowDownWideNarrow', 17)}<span>${{ az: 'A–Z', za: 'Z–A', offset: 'ROM offset' }[order] || (!searching && category === 'Levels' ? 'Level order' : 'Default')}</span>${icon('ChevronDown', 14)}
  <select aria-label="Sort by"><option value="">Default order</option><option value="az">Name A–Z</option><option value="za">Name Z–A</option><option value="offset">ROM offset</option></select></label>
  <span class="seg">${btn('Grid2x2', 'Grid view', 'grid', list ? '' : 'on')}${btn('List', 'List view', 'list', list ? 'on' : '')}</span></div>`
  const compactFilter = controls.querySelector('select.mobileFilter')
  if (compactFilter) {
    compactFilter.value = filter
    compactFilter.onchange = (e) => {
      filter = e.target.value
      update(false)
    }
  }
  $('.sort select').value = order
  $('.sort select').onchange = (e) => {
    order = e.target.value
    update(false)
  }
  const currentButton = controls.querySelector('.selected')
  if (currentButton)
    currentButton.parentNode.scrollLeft = Math.max(
      0,
      currentButton.offsetLeft - currentButton.parentNode.offsetLeft - 30,
    )
  return entries
}
function star(a) {
  const has = fav.has(a.id)
  return btn(
    'Star',
    has ? 'Remove from favorites' : 'Add to favorites',
    'star',
    'star ' + (has ? 'saved' : ''),
  )
}
function card(a, i) {
  const rating = a.map
    ? `<span class="rating r${a.group.replaceAll(' ', '')}">${a.group} ${number(a.num)}</span>`
    : ''
  const info =
    a.map && a.skills
      ? `<div class="stats">${a.total ? `<span title="Lemmings">${icon('Users', 15)}${a.total}</span><span title="Rescue target">${icon('Target', 15)}${Math.round((a.save * 100) / a.total)}%</span><span title="Time limit">${icon('Timer', 15)}${duration(a.time)}</span>` : 'Two-player mode'}</div>`
      : `<div class="stats">${esc(category === 'Discoveries' && !search ? a.discovery : a.tag || a.group)}${a.frames ? ' · ' + a.frames.length + ' frames' : a.im ? ' · ' + a.im.width + ' × ' + a.im.height : a.pcm ? ' · ' + (a.pcm.length / 32).toFixed(0) + ' ms' : a.cat === 'Palettes' ? ' · ' + a.pal.length + ' colors' : ''}</div>`
  return `<article data-index="${i}" class="${a.map ? 'level' : isAudio(a) ? 'sound' : a.cat === 'Text' ? 'textcard' : ''}">
    <button class="main-card" aria-label="${esc(a.name)}" data-act="view">
    <div class="pic">${isAudio(a) ? `<span class="playmark">${icon(playing() === a.id ? 'Pause' : 'Play', 18)}</span>` : a.cat === 'Text' ? icon('Type', 24) : a.cat === 'Palettes' ? a.pal.map((v) => `<i style="background:${cssColor(v)}"></i>`).join('') : ''}</div>
    <div class="caption"><div class="title">${rating}<strong title="${esc(a.name)}">${esc(a.name)}</strong></div>${info}</div>
    <code>$${hex(a.pos)}</code></button>${isAudio(a) ? btn('Info', 'Audio details', 'audioInfo', 'audioInfo') : ''}${star(a)}</article>`
}
function thumbnail(el) {
  const a = items[+el.dataset.index]
  const pic = el.querySelector('.pic')
  if (a.cat === 'Text' || a.cat === 'Palettes') return
  if (a.cat === 'ROM inspector') {
    pic.append(canvas(tiles(game.r, a.pos, 8192, palette(game.r, 0x84000), 4, 32)))
    return
  }
  if (isAudio(a)) {
    const wave = document.createElement('canvas'),
      c = wave.getContext('2d')
    wave.width = 320
    wave.height = 76
    const data = a.pcm || a.preview
    if (!data) {
      pic.append(wave)
      requestWave(a)
      return
    }
    for (let i = 0; i < 80; i++) {
      const lo = Math.floor((i * data.length) / 80),
        hi = Math.floor(((i + 1) * data.length) / 80)
      const peak = Math.min(1, Math.max(...data.slice(lo, hi).map(Math.abs)) * (a.pcm ? 1 : 2))
      c.fillStyle = a.pcm ? '#c5a4ec' : '#86bc92'
      const h = Math.max(2, Math.round(peak * 68))
      c.fillRect(i * 4, 38 - h / 2, 2, h)
    }
    pic.append(wave)
  } else {
    const im = preview(game, a)
    if (!a.map) im.style.setProperty('--width', (im.width / Math.max(im.width, im.height)) * 100 + '%')
    pic.append(im)
  }
}
let waveWorker
function requestWave(a) {
  if (!waveWorker) {
    waveWorker = new Worker(new URL('./wave-worker.js', import.meta.url), { type: 'module' })
    waveWorker.postMessage({ rom: game.r })
    waveWorker.onmessage = ({ data }) => {
      const row = cats[data.cat].find((t) => t.id === data.id)
      row.preview = data.pcm
      const i = items.indexOf(row),
        el = grid.querySelector('article[data-index="' + i + '"]')
      if (el?.querySelector('canvas')) {
        el.querySelector('canvas').remove()
        thumbnail(el)
      }
    }
  }
  if (!a.pending) {
    a.pending = true
    const { cat, id, track, cmd, bank } = a
    waveWorker.postMessage({ cat, id, track, cmd, bank, preset: a.preset })
  }
}
let observer
function romFacts() {
  const { r, stored, checksum } = game
  return (
    '<div class="romfacts">' +
    [
      ['Internal name', game.text.slice(0x7fc0, 0x7fd5).trim()],
      ['ROM size', r.length.toLocaleString('en-US') + ' B'],
      ['Mapping', 'LoROM $' + hex(r[0x7fd5], 2)],
      ['Reset vector', '$' + hex(word(r, 0x7ffc), 4)],
      ['Checksum', '$' + hex(checksum, 4)],
      ['Header', '$' + hex(stored, 4)],
    ]
      .map(([label, v]) => `<div class="field"><small>${label}</small><b>${esc(v)}</b></div>`)
      .join('') +
    '</div>' +
    mapPanel(game.audit)
  )
}
function update(reset = true) {
  sidebar()
  items = section()
  observer?.disconnect()
  grid.className =
    (list ? 'aslist' : 'cards') +
    (!search && ['Sprites', 'Terrain'].includes(category) ? ' compact' : '')
  if (!items.length) {
    grid.innerHTML = `<div class="empty">${icon(search ? 'Search' : 'Star', 32)}<h2>${search ? 'No matching assets' : 'No favorites yet'}</h2><p>${search ? 'Try another name, asset type, or ROM offset.' : 'Use the star on any asset to save it here.'}</p><button class="open" data-cat="${category === 'Favorites' ? 'Levels' : category}">${search ? 'Clear search' : 'Browse levels'}</button></div>`
  } else {
    grid.innerHTML =
      (category === 'ROM inspector' && !search ? romFacts() : '') + items.map(card).join('')
    if (category === 'Discoveries' && !search) {
      const blurb = {
        Unlisted:
          'These records have no matching entry in their stage, sound or scene directories. They may still be reachable elsewhere.',
        Unplaced:
          'These definitions have no placements in the 145 named stages. Open an entry to see whether unlisted layouts use it.',
        Animations:
          'These frames come from separate object layers, particle coordinates, mask data and sprite assembly tables.',
        'Extra codes':
          'All 25 entries follow the 125 passwords checked by the game. These are stored strings, not confirmed unlocks.',
        'Pose lists':
          'Each sequence runs up to the next distinct pointer. Several animation routines share the same starting point.',
        Interface:
          'Menu layers, assembled panels, button labels and colors reconstructed from tile and palette tables.',
        Instruments: 'Use the information button to inspect the sample and audition different pitches.',
        Credits:
          'Each page groups the lines written at one cue in the credit script. Blank erasure rows are omitted.',
        Text: 'Short strings, rating labels and text outside the two credit scripts.',
      }
      grid.insertAdjacentHTML(
        'afterbegin',
        '<div class="scope"><b>' +
          items.length +
          ' entries</b><span>' +
          (blurb[filter] ||
            'Choose a group to explore the evidence. Each entry links back to bytes in this ROM.') +
          '</span></div>',
      )
    }
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting && entry.target.isConnected) {
            thumbnail(entry.target)
            observer.unobserve(entry.target)
          }
      },
      { rootMargin: '500px' },
    )
    $$('article').forEach((el) => observer.observe(el))
  }
  if (reset) window.scrollTo(0, 0)
}
function navigate(name) {
  search = ''
  filter = ''
  order = ''
  category = name
  list = ['Text', 'Music', 'Instruments', 'Sound effects', 'Samples', 'ROM inspector'].includes(name)
  $('.search input').value = ''
  document.body.classList.remove('nav-open')
  update()
}
function favorite(a) {
  if (fav.has(a.id)) fav.delete(a.id)
  else fav.add(a.id)
  try {
    localStorage.setItem('lemmings-stars-' + game.checksum, JSON.stringify([...fav]))
  } catch {}
  const match = items.indexOf(a)
  if (match >= 0) $(`article[data-index="${match}"] .star`).outerHTML = star(a)
  if (category === 'Favorites' && !search) update(false)
  sidebar()
}
function select(i) {
  const a = items[i]
  if (!a) return
  if (isAudio(a)) {
    play(a, game.r, items.filter(isAudio))
    return
  }
  openDetail(
    game,
    items.filter((t) => !isAudio(t)),
    a,
  )
}
function showMenu(open) {
  $('.popover').hidden = !open
  $('.rom').setAttribute('aria-expanded', open)
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (b?.dataset.lead != null) {
    const selected = game.audit.leads[Number(b.dataset.lead)]
    const entries = game.audit.leads
      .filter((x) => x.kind === selected.kind)
      .map((x) => previewLead(game.r, x))
    openDetail(
      game,
      entries,
      entries.find((a) => a.pos === selected.pos),
    )
    return
  }
  if (b?.dataset.jump) {
    const pos = Number(b.dataset.jump)
    const banks = cats['ROM inspector']
    openDetail(game, banks, banks[pos >> 15], pos)
    return
  }
  if (!e.target.closest('.rom-picker') && $('.popover')) showMenu(false)
  if (e.target.id === 'shade') document.body.classList.remove('nav-open')
  if (!b || b.closest('dialog')) return
  const d = b.dataset,
    i = Number(b.closest('article')?.dataset.index)
  if (d.load != null) {
    showMenu(false)
    load(roms[d.load])
    return
  }
  if (d.cat) navigate(d.cat)
  if (d.filter != null) {
    filter = d.filter
    update(false)
  }
  switch (d.act) {
    case 'nav':
      document.body.classList.toggle('nav-open')
      break
    case 'rom':
      showMenu($('.popover').hidden)
      break
    case 'open':
      $('#file').click()
      break
    case 'view':
      select(i)
      break
    case 'audioInfo':
      openDetail(game, items.filter(isAudio), items[i])
      break
    case 'star':
      favorite(items[i])
      break
    case 'list':
    case 'grid':
      list = d.act === 'list'
      update(false)
      break
    case 'help':
      shortcuts()
      break
  }
})
document.addEventListener('playstate', () => {
  const song = $('dialog .song')
  if (song)
    song.querySelector('svg').outerHTML = icon(song.dataset.id === playing() ? 'Pause' : 'Play', 15)
  $$('.playmark').forEach(
    (el) =>
      (el.innerHTML = icon(
        items[el.closest('article').dataset.index]?.id === playing() ? 'Pause' : 'Play',
        18,
      )),
  )
})
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !game) return
  if (e.key === 'Escape') {
    if ($('dialog').open) {
      e.preventDefault()
      closeDetail()
    } else if (!$('.popover').hidden) showMenu(false)
    else if (search) navigate(category)
    else document.body.classList.remove('nav-open')
    return
  }
  if (e.target.matches('input,select,textarea')) return
  if ($('dialog').open) {
    if (['ArrowRight', 'ArrowLeft'].includes(e.key)) moveDetail(e.key === 'ArrowRight' ? 1 : -1)
    return
  }
  if (e.key === '/') {
    e.preventDefault()
    $('.search input').focus()
  }
  if (e.key === '?') shortcuts()
  if (e.code === 'Space' && document.body.classList.contains('listening')) {
    e.preventDefault()
    toggle()
  }
})
async function load(rom) {
  const id = ++request
  try {
    const buf = rom.file ? await rom.file.arrayBuffer() : await (await fetch(rom.url)).arrayBuffer()
    if (id !== request) return
    const next = parse(new Uint8Array(buf)),
      lib = library(next)
    stop()
    closeDetail()
    if (!roms.includes(rom)) roms.push(rom)
    waveWorker?.terminate()
    waveWorker = null
    current = rom
    game = next
    cats = lib
    $('#notice').classList.remove('show')
    if (game.checksum !== game.stored) notify('Checksum differs from the ROM header. See ROM inspector.')
    try {
      fav = new Set(
        JSON.parse(localStorage.getItem('lemmings-stars-' + game.checksum) || '[]').filter((id) =>
          Object.values(lib).some((entries) => entries.some((a) => a.id === id)),
        ),
      )
    } catch {}
    $('#hero').replaceChildren()
    document.body.classList.remove('welcome')
    header()
    navigate(category)
  } catch (e) {
    console.error(e)
    notify(e.message)
    if (!game) welcome()
  }
}
function openFile(file) {
  if (file?.size === 1048576 || file?.size === 1049088) load({ name: file.name, file })
  else if (file) notify('Expected a 1 MiB Lemmings ROM, optionally with a copier header.')
}
$('#file').onchange = (e) => {
  openFile(e.target.files[0])
  e.target.value = ''
}
document.ondragover = (e) => e.preventDefault()
document.ondrop = (e) => {
  e.preventDefault()
  openFile(e.dataTransfer.files[0])
}
function welcome() {
  document.body.classList.add('welcome')
  grid.innerHTML = `<section class="launcher">
    <div class="sky"></div>
    <div class="intro">
      <small>SNES · Asset Explorer</small>
      <h1>Lemmings</h1>
      <p>Explore the levels, artwork, animations and sounds stored in your original SNES cartridge image.</p>
      <div class="dropzone">
        <button data-act="open">${icon('Upload', 18)}Open ROM</button>
        <p>or drop a <strong>.smc</strong> or <strong>.sfc</strong> file here</p>
      </div>
      <p class="privacy">Your ROM stays in this browser. No game files are included.</p>
      <a href="https://github.com/VorticonCmdr/re-snes-lemmings">Source and documentation</a>
    </div>
  </section>`
  $('.sky').append(panorama())
}
if (roms.length) load(roms[0])
else welcome()
