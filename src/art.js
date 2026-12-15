import { renderMap } from './rom.js'

export function canvas(im) {
  const el = document.createElement('canvas')
  el.width = im.width
  el.height = im.height
  const ctx = el.getContext('2d')
  ctx.imageSmoothingEnabled = false
  ctx.putImageData(new ImageData(new Uint8ClampedArray(im.data.buffer), im.width, im.height), 0, 0)
  return el
}

export function preview(game, entry) {
  if (entry.cover) return canvas(entry.cover)
  if (!entry.map) return canvas(entry.frames?.[0] || entry.im)
  const map = entry.map,
    source = canvas(renderMap(game, map))
  const out = document.createElement('canvas')
  out.width = 352
  out.height = 160
  const ctx = out.getContext('2d')
  const xs = map.objects.filter((o) => o.id === 1 || o.id === 0).map((o) => o.x + 16)
  const fit = Math.max(...xs) - Math.min(...xs) < 320
  const center = fit ? (Math.max(...xs) + Math.min(...xs)) / 2 : map.scroll + 145
  const x = Math.min(1280 - out.width, Math.max(0, center - 176))
  ctx.drawImage(source, -Math.round(x), 0)
  return out
}

// Decorative masthead, composed in memory using terrain and character frames.
export function panorama(game) {
  const el = document.createElement('canvas'),
    w = 480,
    h = 76
  el.width = w
  el.height = h
  const c = el.getContext('2d')
  c.imageSmoothingEnabled = false
  let seed = 5117
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const bg = c.createLinearGradient(0, 0, 0, h)
  ;['#161827', '#262742', '#514274', '#ba7992'].forEach((a, i) => bg.addColorStop(i / 3, a))
  c.fillStyle = bg
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 148; i++) {
    const x = Math.floor(random() * w),
      y = Math.floor(random() * 53)
    c.fillStyle = ['#9890bb', '#63668c', '#ffffff', '#51496c'][i % 4]
    c.fillRect(x, y, 1, 1)
    if (i % 27 === 0) {
      c.fillRect(x - 1, y, 3, 1)
      c.fillRect(x, y - 1, 1, 3)
    }
  }
  for (let y = -9; y <= 9; y++)
    for (let x = -9; x <= 9; x++) {
      if (x * x + y * y <= 85 && (x - 4) ** 2 + (y + 3) ** 2 > 65) {
        c.fillStyle = y > 5 ? '#e7c7b7' : '#fff6d8'
        c.fillRect(378 + x, 19 + y, 1, 1)
      }
    }
  const ridge = (inks, base, scale, phase) => {
    let noise = 0
    for (let x = 0; x < w; x++) {
      noise = noise * 0.91 + random() * 1.7 - 0.85
      let v =
        Math.sin(x * 0.044 + phase) * 6 +
        Math.sin(x * 0.097 + phase) * 3 +
        Math.sin(x * 0.27 + phase) * 1.5 +
        noise
      const top = Math.round(base + v * scale)
      c.fillStyle = inks[0]
      c.fillRect(x, top, 1, h - top)
      c.fillStyle = inks[1]
      c.fillRect(x, top, 1, Math.floor(random() * 4))
    }
  }
  ridge(['#493865', '#655080'], 48, 1.5, 0)
  ridge(['#30294e', '#433361'], 56, 1.3, 1)
  ridge(['#211e36', '#2b2944'], 65, 1, 4)
  if (!game) return el
  const piece = (i) => canvas(game.land[0].pieces[i].im)
  const dirt = piece(0),
    grass = piece(9)
  function ledge(x, y, n) {
    c.save()
    c.filter = 'brightness(.63) saturate(.75)'
    for (let i = 0; i < n; i += 20) c.drawImage(dirt, x + i, y + 1)
    c.filter = 'brightness(1.8) saturate(1.3)'
    for (let i = 0; i < n + 8; i += 12) c.drawImage(grass, x + i, y - 3)
    c.restore()
  }
  ledge(185, 61, 97)
  ledge(360, 53, 128)
  const sprite = (id, frame, x, y) => {
    const im = game.actions[id].frames[frame]
    c.filter = 'brightness(1.25) saturate(1.4)'
    c.drawImage(canvas(im), x, y - im.height * 2, im.width * 2, im.height * 2)
    c.filter = 'none'
  }
  sprite(0, 2, 237, 62)
  sprite(0, 6, 270, 62)
  sprite(6, 6, 320, 43)
  sprite(0, 7, 389, 54)
  sprite(0, 3, 424, 54)
  return el
}
