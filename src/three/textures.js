import * as THREE from 'three'
import { useEffect, useReducer } from 'react'
import { useShared } from './resources'

// Cached offscreen canvas generators, shared small textures and a non-blocking photo loader.
// Canvases are cached once; THREE.Texture objects are created per consumer through useShared()
// (reference counted, disposed when the last user unmounts). three keeps GPU state per renderer, so one
// Texture object can safely serve several <Canvas> contexts.
const canvasCache = new Map()

const memoCanvas = (k, f) => {
  if (!canvasCache.has(k)) canvasCache.set(k, f())
  return canvasCache.get(k)
}

const rng = seed => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const hstr = s => {
  let h = 7
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0
  return h
}

const canvas = (w, h) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

const tex = (c, { srgb = true, repeat = true, aniso = 4, rep } = {}) => {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (rep) t.repeat.set(rep[0], rep[1])
  t.anisotropy = aniso
  return t
}

const col = h => new THREE.Color(h)
export const mixc = (a, b, t) => '#' + col(a).lerp(col(b), t).getHexString()
export const shade = (a, f) => '#' + col(a).multiplyScalar(f).getHexString()

// Singletons for tiny constant textures (previously re-created on every render of every consumer).
const onceCache = new Map()
const once = (k, f) => { if (!onceCache.has(k)) onceCache.set(k, f()); return onceCache.get(k) }

// 1x1 stand-ins so materials never sample an empty (black) texture while a photo is still loading,
// and swapping in the real photo needs no shader recompile (map stays non-null).
export const whitePixel = () => once('px_w', () => { const c = canvas(1, 1), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1, 1); return tex(c, { repeat: false, aniso: 1 }) })
export const blackPixel = () => once('px_k', () => { const c = canvas(1, 1), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1, 1); return tex(c, { repeat: false, aniso: 1 }) })

function startPhoto(url, maxSide) {
  if (!url) return null
  const e = { tex: null, failed: false, dead: false, subs: new Set() }
  const img = new Image()
  img.decoding = 'async'
  img.onload = () => {
    if (e.dead) return
    // Downscale before upload: originals are up to 1600x1350 (~8 MB of GPU memory each with mipmaps).
    const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k))
    const c = canvas(w, h)
    c.getContext('2d').drawImage(img, 0, 0, w, h)
    e.tex = tex(c, { repeat: false })
    e.subs.forEach(f => f())
  }
  img.onerror = () => { e.failed = true }
  img.src = url
  return e
}
function disposePhoto(e) {
  if (!e) return
  e.dead = true; e.subs.clear()
  if (e.tex) { e.tex.dispose(); e.tex.image.width = e.tex.image.height = 1 }
}

// Returns the loaded photo texture, or null until it is ready (callers show a tint meanwhile).
export function usePhotoTexture(url, maxSide = 768) {
  const entry = useShared(`photo|${url || ''}|${maxSide}`, () => startPhoto(url, maxSide), disposePhoto)
  const [, bump] = useReducer(c => c + 1, 0)
  useEffect(() => {
    if (!entry || entry.tex || entry.failed) return
    entry.subs.add(bump)
    return () => entry.subs.delete(bump)
  }, [entry])
  return entry?.tex || null
}

// Periodic value noise so marble tiles seamlessly across the hall
const hash = (x, y, s) => {
  let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
const sm = t => t * t * (3 - 2 * t)
const vn = (x, y, per, s) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
  const x0 = ((xi % per) + per) % per, x1 = (x0 + 1) % per
  const y0 = ((yi % per) + per) % per, y1 = (y0 + 1) % per
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s)
  const u = sm(xf), v = sm(yf)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const fbm = (x, y, per, s, oct = 4) => {
  let a = 0.5, f = 1, sum = 0
  for (let i = 0; i < oct; i++) {
    sum += a * vn(x * f, y * f, per * f, s + i)
    a *= 0.5
    f *= 2
  }
  return sum
}

export const marbleTex = (size = 512) => tex(memoCanvas('marble2_' + size, () => {
  const c = canvas(size, size), g = c.getContext('2d'), im = g.createImageData(size, size), d = im.data, per = 4
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = x / size * per, ny = y / size * per
    const cloud = fbm(nx, ny, per, 1, 4), warp = fbm(nx, ny, per, 9, 5)
    const v1 = Math.pow(1 - Math.abs(Math.sin((nx * 2 + ny) * Math.PI + warp * 7.2)), 10) * .56
    const v2 = Math.pow(1 - Math.abs(Math.sin((nx - ny * 2) * Math.PI + warp * 5.2 + 2)), 15) * .5
    const goldVein = Math.pow(1 - Math.abs(Math.sin((nx * 1.4 - ny * 1.1) * Math.PI + warp * 6)), 26) * .32
    const k = Math.min(1, v1 * 0.58 + v2 * 0.34), i = (y * size + x) * 4
    const m = cloud * 1.3
    d[i] = Math.min(255, 249 - 18 * m - 42 * k + 22 * goldVein)
    d[i + 1] = Math.min(255, 242 - 20 * m - 46 * k + 12 * goldVein)
    d[i + 2] = Math.min(255, 228 - 22 * m - 54 * k - 14 * goldVein)
    d[i + 3] = 255
  }
  g.putImageData(im, 0, 0)
  // Subtle brass/sandstone tile inlay lines
  g.strokeStyle = 'rgba(182,148,88,0.28)'
  g.lineWidth = Math.max(1, size / 240)
  g.strokeRect(0, 0, size, size)
  g.beginPath()
  g.moveTo(size / 2, 0); g.lineTo(size / 2, size)
  g.moveTo(0, size / 2); g.lineTo(size, size / 2)
  g.stroke()
  return c
}))

// Colorful traditional Indian lotus rangoli marble medallion texture
export const rangoliTex = (accent1 = '#9e1836', accent2 = '#0f6a5e', gold = '#e4c16f', size = 512) => tex(
  memoCanvas(`rangoli_${accent1}_${accent2}_${gold}_${size}`, () => {
    const c = canvas(size, size), g = c.getContext('2d'), cx = size / 2, cy = size / 2
    g.clearRect(0, 0, size, size)
    // Outer cream-marble & gold mandala ring
    g.beginPath(); g.arc(cx, cy, size * .47, 0, 7); g.fillStyle = 'rgba(246,238,220,0.92)'; g.fill()
    g.lineWidth = size * .018; g.strokeStyle = gold; g.stroke()
    g.beginPath(); g.arc(cx, cy, size * .43, 0, 7); g.lineWidth = size * .007; g.strokeStyle = accent1; g.stroke()
    // 16 lotus petals in alternating jewel colours
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2
      g.save(); g.translate(cx, cy); g.rotate(a)
      g.beginPath()
      g.moveTo(0, -size * .14)
      g.quadraticCurveTo(size * .085, -size * .28, 0, -size * .41)
      g.quadraticCurveTo(-size * .085, -size * .28, 0, -size * .14)
      g.fillStyle = i % 2 === 0 ? accent1 : accent2; g.fill()
      g.lineWidth = size * .006; g.strokeStyle = gold; g.stroke()
      g.restore()
    }
    // Inner 8-petal marigold/gold lotus core
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + Math.PI / 8
      g.save(); g.translate(cx, cy); g.rotate(a)
      g.beginPath()
      g.moveTo(0, -size * .05)
      g.quadraticCurveTo(size * .06, -size * .13, 0, -size * .22)
      g.quadraticCurveTo(-size * .06, -size * .13, 0, -size * .05)
      g.fillStyle = gold; g.fill()
      g.lineWidth = size * .004; g.strokeStyle = '#6b3a07'; g.stroke()
      g.restore()
    }
    g.beginPath(); g.arc(cx, cy, size * .06, 0, 7); g.fillStyle = accent1; g.fill()
    g.lineWidth = size * .008; g.strokeStyle = gold; g.stroke()
    return c
  }),
  { repeat: false },
)

// Tangent-space normal map of a plain weave. Replaces a bump map built from a 4px black/white checkerboard:
// bumpMap shading differentiates the texture with dFdx/dFdy, which on a pixel-scale checker aliases into
// crawling sparkle as the camera moves. A smooth, pre-baked normal map with mipmaps + anisotropy is stable.
export const weaveNormalTex = (rx = 4, ry = 4) => once(`weaveN_${rx}_${ry}`, () => {
  const N = 128, P = 16, c = memoCanvas('weaveN_v1', () => {
    const cv = canvas(N, N), g = cv.getContext('2d'), img = g.createImageData(N, N), r = rng(3)
    const slub = new Float32Array(N * N); for (let i = 0; i < slub.length; i++) slub[i] = (r() - .5) * .06
    const h = (x, y) => Math.sin(2 * Math.PI * x / P) * Math.sin(2 * Math.PI * y / P) * .5 + slub[((y + N) % N) * N + ((x + N) % N)]
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * 1.6, dy = (h(x, y + 1) - h(x, y - 1)) * 1.6
      const l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4
      img.data[i] = (-dx / l * .5 + .5) * 255; img.data[i + 1] = (-dy / l * .5 + .5) * 255; img.data[i + 2] = (1 / l * .5 + .5) * 255; img.data[i + 3] = 255
    }
    g.putImageData(img, 0, 0)
    return cv
  })
  return tex(c, { srgb: false, rep: [rx, ry], aniso: 8 })
})

export const blobTex = () => once('blob', () => tex(memoCanvas('blob', () => {
  const c = canvas(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 62)
  gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  return c
}), { repeat: false }))

export const glowTex = () => once('glow', () => tex(memoCanvas('glow', () => {
  const c = canvas(128, 128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,238,195,1)'); gr.addColorStop(.32, 'rgba(255,214,140,.42)'); gr.addColorStop(1, 'rgba(255,200,120,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
  return c
}), { repeat: false }))

export const woodTex = () => once('wood', () => tex(memoCanvas('wood_v2', () => {
  const c = canvas(256, 256), g = c.getContext('2d'), r = rng(11)
  g.fillStyle = '#5a361e'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 140; i++) {
    g.fillStyle = `rgba(${r() > .45 ? '26,12,4' : '158,104,56'},${.06 + r() * .13})`
    g.fillRect(0, r() * 256, 256, 1 + r() * 3)
  }
  return c
})))

// Palace Jaali & Cusped Arch Relief Wall Paneling
export const jaaliTex = (base, line, rep = [1, 1], size = 256) => tex(memoCanvas(`jaali3_${base}_${line}_${size}`, () => {
  const c = canvas(size, size), g = c.getContext('2d'), s = size / 4, r = rng(hstr(base + line))
  g.fillStyle = base; g.fillRect(0, 0, size, size)
  for (let i = 0; i < 180; i++) {
    g.fillStyle = r() > .5 ? 'rgba(255,248,230,0.045)' : 'rgba(0,0,0,0.04)'
    g.beginPath(); g.arc(r() * size, r() * size, 4 + r() * 14, 0, 7); g.fill()
  }
  g.strokeStyle = line; g.globalAlpha = .34; g.lineWidth = Math.max(1.2, size / 120)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const cx = i * s + s / 2, cy = j * s + s / 2
    // Cusped Mughal diamond & lotus motif
    g.beginPath(); g.moveTo(cx, cy - s * .46); g.lineTo(cx + s * .46, cy); g.lineTo(cx, cy + s * .46); g.lineTo(cx - s * .46, cy); g.closePath(); g.stroke()
    g.beginPath(); g.arc(cx, cy, s * .24, 0, 7); g.stroke()
    g.beginPath(); g.rect(cx - s * .14, cy - s * .14, s * .28, s * .28); g.stroke()
    g.fillStyle = line; g.globalAlpha = .2; g.beginPath(); g.arc(cx, cy, s * .07, 0, 7); g.fill(); g.globalAlpha = .34
  }
  return c
}), { rep })

export const carpetTex = (base, gold, accent = '#9e1836') => tex(memoCanvas(`carpet3_${base}_${gold}_${accent}`, () => {
  const c = canvas(256, 512), g = c.getContext('2d')
  g.fillStyle = base; g.fillRect(0, 0, 256, 512)
  // Jewel-toned inner guard stripe + double gold borders
  g.fillStyle = accent; g.globalAlpha = .55; g.fillRect(14, 0, 14, 512); g.fillRect(228, 0, 14, 512)
  g.globalAlpha = .92; g.strokeStyle = gold; g.lineWidth = 6; g.strokeRect(8, -4, 240, 520)
  g.lineWidth = 2.5; g.strokeRect(28, -4, 200, 520)
  g.fillStyle = gold
  for (let y = 8; y < 512; y += 16) {
    g.beginPath(); g.arc(21, y, 2.5, 0, 7); g.fill()
    g.beginPath(); g.arc(235, y, 2.5, 0, 7); g.fill()
  }
  // Lotus & paisley medallions down center
  for (let y = 0; y < 4; y++) {
    const cy = y * 128 + 64
    g.beginPath(); g.moveTo(128, cy - 50); g.lineTo(188, cy); g.lineTo(128, cy + 50); g.lineTo(68, cy); g.closePath()
    g.fillStyle = accent; g.globalAlpha = .45; g.fill()
    g.globalAlpha = .92; g.lineWidth = 2.5; g.strokeStyle = gold; g.stroke()
    g.beginPath(); g.moveTo(128, cy - 28); g.lineTo(158, cy); g.lineTo(128, cy + 28); g.lineTo(98, cy); g.closePath()
    g.fillStyle = gold; g.globalAlpha = .35; g.fill(); g.globalAlpha = .75; g.stroke()
    g.beginPath(); g.arc(128, cy, 10, 0, 7); g.globalAlpha = .95; g.fill()
  }
  return c
}))

// ---- Indian Traditional Textile Motif Helpers ---------------------------------------
const paisley = (g, x, y, s, fill, accent) => {
  g.save()
  g.translate(x, y)
  g.fillStyle = fill
  g.beginPath()
  g.moveTo(0, s * .92)
  g.bezierCurveTo(-s * .9, s * .55, -s * .58, -s * .48, s * .18, -s * .88)
  g.bezierCurveTo(s * .58, -s * .62, s * .78, s * .46, 0, s * .92)
  g.fill()
  if (accent) {
    g.fillStyle = accent
    g.beginPath()
    g.arc(-s * .06, s * .18, s * .24, 0, 7)
    g.fill()
  }
  g.restore()
}

const lotusButi = (g, x, y, r, fill, accent) => {
  g.fillStyle = fill
  // Central & side lotus petals
  for (const ang of [-.55, 0, .55]) {
    g.save(); g.translate(x, y); g.rotate(ang)
    g.beginPath()
    g.moveTo(0, r * .9); g.quadraticCurveTo(r * .5, 0, 0, -r * 1.1); g.quadraticCurveTo(-r * .5, 0, 0, r * .9)
    g.fill(); g.restore()
  }
  if (accent) {
    g.beginPath(); g.arc(x, y + r * .35, r * .26, 0, 7); g.fillStyle = accent; g.fill()
  }
}

const triangles = (g, y0, y1, W, n, fill) => {
  g.fillStyle = fill
  for (let i = 0; i < n; i++) {
    const x = i * W / n
    g.beginPath(); g.moveTo(x, y1); g.lineTo(x + W / n / 2, y0); g.lineTo(x + W / n, y1); g.closePath(); g.fill()
  }
}

const rudrakshaLine = (g, y, W, n, r, fill) => {
  g.fillStyle = fill
  for (let i = 0; i < n; i++) {
    g.beginPath(); g.arc((i + .5) * W / n, y, r, 0, 7); g.fill()
  }
}

const zariChecks = (g, x0, y0, w, h, step, stroke) => {
  g.strokeStyle = stroke; g.lineWidth = Math.max(1, step * .045)
  for (let x = x0; x <= x0 + w; x += step) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 + h); g.stroke() }
  for (let y = y0; y <= y0 + h; y += step) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w, y); g.stroke() }
}

// Draws colour map, zari metalness map, or silk/zari roughness map
function drawSareeLayer(kind, pal, size, mode = 'color') {
  const isMetal = mode === 'metal'
  const isRough = mode === 'rough'
  const [c1, c2, c3] = isMetal
    ? ['#000000', '#000000', '#ffffff']
    : isRough
      ? ['#949494', '#868686', '#383838']
      : pal

  const r = rng(hstr(pal.join('') + kind))
  const W = kind === 'pallu' ? size * 2 : size
  const H = kind === 'brocade' ? size * 2 : size
  const c = canvas(W, H), g = c.getContext('2d')

  // Rich dual-tone Kanjivaram / Banarasi silk shot-silk ground
  const gr = g.createLinearGradient(0, 0, W * .4, H)
  gr.addColorStop(0, c1)
  gr.addColorStop(.55, isMetal || isRough ? c1 : mixc(c1, c2, .16))
  gr.addColorStop(1, isMetal || isRough ? c1 : mixc(c1, c2, .38))
  g.fillStyle = gr; g.fillRect(0, 0, W, H)

  if (!isMetal) {
    g.globalAlpha = isRough ? .16 : .075
    for (let x = 0; x < W; x += 2) { g.fillStyle = r() > .5 ? '#000' : '#fff'; g.fillRect(x, 0, 1, H) }
    for (let y = 0; y < H; y += 3) if (r() > .62) { g.fillStyle = '#000'; g.fillRect(0, y, W, 1) }
    g.globalAlpha = 1
  }

  const accent = isMetal ? '#000000' : isRough ? '#666666' : mixc(c2, '#ffffff', .18)

  if (kind === 'body') {
    const cell = W / 8, by = H * .72
    // Subtle woven gold check (kattam) grid across body
    g.globalAlpha = isMetal ? .32 : .24
    zariChecks(g, 0, 0, W, by, cell, c3)
    g.globalAlpha = 1
    for (let row = 0; row < 6; row++) for (let k = 0; k < 8; k++) {
      const cy = row * cell * .95 + cell * .5
      if (cy < by - cell * .35) {
        const cx = (k + (row % 2 ? .5 : 0)) * cell + cell / 2
        if (row % 2 === 0) lotusButi(g, cx, cy, cell * .17, c3, accent)
        else paisley(g, cx, cy, cell * .19, c3, accent)
      }
    }
    // Broad traditional korvai contrast border with double temple spires & rudraksha lines
    g.fillStyle = c2; g.fillRect(0, by, W, H - by)
    // Upper temple rekku teeth pointing into the body
    triangles(g, by - H * .045, by + 2, W, 16, c2)
    triangles(g, by - H * .048, by, W, 16, c3)
    g.fillStyle = c3
    g.fillRect(0, by, W, H * .016)
    g.fillRect(0, by + H * .034, W, H * .008)
    rudrakshaLine(g, by + H * .058, W, 44, Math.max(2, W * .006), c3)
    // Inner border floral paisley band
    for (let k = 0; k < 12; k++) paisley(g, (k + .5) * W / 12, by + H * .12, W * .026, c3, accent)
    g.fillStyle = c3; g.fillRect(0, by + H * .165, W, H * .008)
    // Lower temple spires & rich gold selvedge
    triangles(g, by + H * .18, H - H * .048, W, 16, c3)
    triangles(g, by + H * .215, H - H * .048, W, 16, c2)
    g.fillStyle = c3
    g.fillRect(0, H - H * .045, W, H * .014)
    g.fillRect(0, H - H * .02, W, H * .02)
  } else if (kind === 'pallu') {
    const b = H * .17
    for (const y of [0, H - b]) {
      g.fillStyle = c2; g.fillRect(0, y, W, b)
      g.fillStyle = c3
      g.fillRect(0, y + (y ? 0 : b - 6), W, 6)
      g.fillRect(0, y + b * .48, W, 3)
      rudrakshaLine(g, y + (y ? b * .24 : b * .76), W, 64, Math.max(2, H * .009), c3)
      triangles(g, y + b * .2, y + b * .82, W, 42, c3)
    }
    const cell = H / 6
    for (let k = 0; k < 22; k++) for (let row = 0; row < 5; row++) {
      const px = k * cell * 1.1 + cell / 2, py = b + row * ((H - 2 * b) / 5) + cell * .32
      if ((k + row) % 2 === 0) lotusButi(g, px, py, cell * .12, c3, accent)
      else paisley(g, px, py, cell * .13, c3, accent)
    }
    // Grand rich zari pallu end-piece with diamond jaal, paisleys & kuchulu tassels
    const x0 = W * .62
    g.fillStyle = c2; g.fillRect(x0, b, W - x0, H - 2 * b)
    g.strokeStyle = c3; g.lineWidth = Math.max(2, H * .007)
    for (let x = x0 + cell * .38; x < W - cell * .15; x += cell * .54) {
      for (let y = b + cell * .36; y < H - b - cell * .15; y += cell * .54) {
        g.beginPath()
        g.moveTo(x, y - cell * .24); g.lineTo(x + cell * .24, y); g.lineTo(x, y + cell * .24); g.lineTo(x - cell * .24, y)
        g.closePath()
        g.globalAlpha = .95; g.stroke()
        g.globalAlpha = isMetal ? .88 : .45; g.fillStyle = c3; g.fill()
        paisley(g, x, y, cell * .15, c3, accent)
      }
    }
    g.globalAlpha = 1; g.fillStyle = c3
    g.fillRect(x0 - 10, b, 10, H - 2 * b)
    g.fillRect(x0 - 20, b, 4, H - 2 * b)
    for (let y = b + 5; y < H - b; y += 9) g.fillRect(W - 18, y, 18, 3.5)
  } else {
    // Rich Varanasi Kadwa Brocade Banner
    const bh = H * .17
    g.globalAlpha = isMetal ? .38 : .26
    zariChecks(g, 0, 0, W, H - bh, W / 6, c3)
    g.globalAlpha = 1
    for (let row = 0; row < 10; row++) for (let k = 0; k < 3; k++) {
      const x = (k + (row % 2 ? .5 : 0) + .5) * W / 3
      const y = row * (H - bh) / 10 + H * .045
      paisley(g, x, y, W * .095, c3, accent)
      lotusButi(g, x + W * .15, y + H * .04, W * .045, c3, accent)
    }
    g.fillStyle = c2; g.fillRect(0, H - bh, W, bh)
    triangles(g, H - bh - 26, H - bh + 2, W, 10, c3)
    g.fillStyle = c3; g.fillRect(0, H - bh, W, 7); g.fillRect(0, H - 16, W, 16)
    triangles(g, H - bh + 20, H - 24, W, 10, c3)
    g.fillRect(0, 0, 12, H); g.fillRect(W - 12, 0, 12, H)
  }
  return c
}

export const fabricTex = (kind, pal, size = 512) => ({
  map: tex(memoCanvas(`fab3_c_${kind}_${pal.join('')}_${size}`, () => drawSareeLayer(kind, pal, size, 'color'))),
  metal: tex(memoCanvas(`fab3_m_${kind}_${pal.join('')}_${size}`, () => drawSareeLayer(kind, pal, size, 'metal')), { srgb: false }),
  rough: tex(memoCanvas(`fab3_r_${kind}_${pal.join('')}_${size}`, () => drawSareeLayer(kind, pal, size, 'rough')), { srgb: false }),
})

export const foldedStackTex = (pal, size = 256) => {
  const [c1, c2, c3] = pal, r = rng(hstr(pal.join('') + 'fold'))
  const mapCanvas = memoCanvas(`fold2_c_${pal.join('')}_${size}`, () => {
    const c = canvas(size, size), g = c.getContext('2d')
    const gr = g.createLinearGradient(0, 0, 0, size)
    gr.addColorStop(0, mixc(c1, '#ffffff', .1))
    gr.addColorStop(.5, c1)
    gr.addColorStop(1, mixc(c1, c2, .32))
    g.fillStyle = gr; g.fillRect(0, 0, size, size)
    g.globalAlpha = .08
    for (let i = 0; i < size; i += 2) { g.fillStyle = r() > .5 ? '#000' : '#fff'; g.fillRect(0, i, size, 1) }
    g.globalAlpha = 1
    g.fillStyle = c2; g.fillRect(0, size * .6, size, size * .4)
    g.fillStyle = c3; g.fillRect(0, size * .6, size, size * .055); g.fillRect(0, size * .9, size, size * .06)
    triangles(g, size * .69, size * .88, size, 12, c3)
    for (let k = 0; k < 5; k++) lotusButi(g, (k + .5) * size / 5, size * .3, size * .055, c3, 'rgba(0,0,0,.28)')
    return c
  })
  const metalCanvas = memoCanvas(`fold2_m_${pal.join('')}_${size}`, () => {
    const mc = canvas(size, size), mg = mc.getContext('2d')
    mg.fillStyle = '#000'; mg.fillRect(0, 0, size, size)
    mg.fillStyle = '#fff'; mg.fillRect(0, size * .6, size, size * .055); mg.fillRect(0, size * .9, size, size * .06)
    triangles(mg, size * .69, size * .88, size, 12, '#fff')
    for (let k = 0; k < 5; k++) lotusButi(mg, (k + .5) * size / 5, size * .3, size * .055, '#fff', '#000')
    return mc
  })
  return {
    map: tex(mapCanvas, { repeat: false }),
    metal: tex(metalCanvas, { srgb: false, repeat: false }),
  }
}

export const organzaTex = (tint = '#ffffff', size = 512) => tex(memoCanvas(`org2_${tint}_${size}`, () => {
  const c = canvas(size, size * 2), g = c.getContext('2d'), r = rng(21)
  g.fillStyle = 'rgba(255,250,245,.34)'; g.fillRect(0, 0, size, size * 2)
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1
  for (let i = 0; i < size; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, size * 2); g.stroke() }
  for (let i = 0; i < 42; i++) {
    const x = r() * size, y = r() * size * 1.82, s = 9 + r() * 16
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * 6.283
      g.fillStyle = 'rgba(255,248,236,.92)'
      g.beginPath(); g.arc(x + Math.cos(a) * s * .58, y + Math.sin(a) * s * .58, s * .42, 0, 7); g.fill()
    }
    g.fillStyle = 'rgba(218,180,104,.95)'
    g.beginPath(); g.arc(x, y, s * .28, 0, 7); g.fill()
  }
  g.fillStyle = 'rgba(218,180,104,.92)'
  g.fillRect(0, size * 2 - 14, size, 14)
  for (let x = 0; x < size; x += 24) {
    g.beginPath(); g.arc(x + 12, size * 2 - 14, 12, Math.PI, 0); g.fill()
  }
  return c
}))
