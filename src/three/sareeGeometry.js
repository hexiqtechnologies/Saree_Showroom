import * as THREE from 'three'

export const EX = 1.14, EZ = 0.88
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const lerp = (a, b, t) => a + (b - a) * t
// smooth maximum: avoids the crease a hard max() would leave in the surface
const smax = (a, b, k = .012) => .5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k))

export const TORSO = [
  [.12, .8], [.165, .84], [.175, .9], [.155, .96], [.115, 1.02], [.112, 1.08],
  [.126, 1.15], [.144, 1.22], [.142, 1.29], [.132, 1.35], [.112, 1.4], [.062, 1.44], [.044, 1.46], [.038, 1.52],
]
export const SKIRT_TOP = 1.01, SKIRT_BOT = .035
const WAIST_GAP = .008   // skirt stays this far outside the blouse
const PALLU_CLEAR = .01  // pallu stays at least this far outside whatever is beneath it

const skirtBase = t => .124 + .052 * ss(0, .14, t) + .205 * Math.pow(t, 1.48)
export const skirtT = y => Math.min(1, Math.max(0, (SKIRT_TOP - y) / (SKIRT_TOP - SKIRT_BOT)))

// radius of the blouse lathe at height y
export function torsoR(y) {
  if (y <= TORSO[0][1]) return TORSO[0][0]
  for (let i = 1; i < TORSO.length; i++) {
    if (y <= TORSO[i][1]) {
      const [r0, y0] = TORSO[i - 1], [r1, y1] = TORSO[i]
      return lerp(r0, r1, (y - y0) / (y1 - y0))
    }
  }
  return .038
}

// Radius of the (pleated) skirt at world angle `a`, parameter t (0 = waist, 1 = hem).
export function skirtRadius(a, t) {
  const ac = Math.atan2(Math.sin(a), Math.cos(a)) // 0 = front Nivi pleat fan
  const fanMask = Math.exp(-(ac * ac) / .38)
  const pleat = fanMask * (Math.sin(ac * 34) + .35 * Math.sin(ac * 68)) * (.013 + .034 * ss(.03, .88, t))
  const hipWrap = Math.sin(a * 2 - .5) * .014 * (1 - t * .5)
  const hemFlow = Math.sin(a * 6 + 1.1) * .014 * t + Math.sin(a * 11 + t * 3.5) * .007 * t
  let r = skirtBase(t) + pleat + hipWrap + hemFlow
  const y = lerp(SKIRT_TOP, SKIRT_BOT, t)
  if (y >= TORSO[0][1]) r = smax(r, torsoR(y) + WAIST_GAP)
  return r
}

// Radius of the outermost body layer at (angle, y): skirt below the waist, blouse above it.
export const bodyRadius = (th, y) => y >= SKIRT_TOP ? torsoR(Math.min(1.42, y)) : skirtRadius(th, skirtT(y))

// Average the normals of the first and last column of a grid that wraps around (they share positions but
// not vertices, so computeVertexNormals leaves a visible lighting crease along the seam).
export function weldSeam(geo, cols, rows) {
  const n = geo.attributes.normal
  for (let j = 0; j <= rows; j++) {
    const a = j * (cols + 1), b = a + cols
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1
    n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l)
  }
  n.needsUpdate = true
}

function finish(pos, uv, idx) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function skirtGeometry(seg, rows) {
  const pos = [], uv = [], idx = []
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, y = lerp(SKIRT_TOP, SKIRT_BOT, t)
    for (let i = 0; i <= seg; i++) {
      const a = Math.PI + i / seg * Math.PI * 2 + t * .08
      const r = skirtRadius(a, t)
      pos.push(Math.sin(a) * r * EX, y, Math.cos(a) * r * EZ)
      uv.push(i / seg * 3, 1 - t)
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + seg + 1
    idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const g = finish(pos, uv, idx)
  weldSeam(g, seg, rows)
  return g
}

export const PALLU = [
  [-.85, .96, .022, .4], [-.3, 1.08, .025, .44], [.34, 1.22, .026, .46],
  [.98, 1.35, .03, .48], [1.56, 1.4, .036, .52], [2.1, 1.28, .065, .62],
  [2.48, 1.0, .13, .72], [2.66, .66, .2, .78], [2.72, .34, .26, .82], [2.74, .12, .31, .84],
]
export function palluGeometry(ls, ws) {
  const curve = new THREE.CatmullRomCurve3(PALLU.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', .5)
  const widths = PALLU.map(p => p[3]), RS = .2, pos = [], uv = [], idx = []
  for (let i = 0; i <= ls; i++) {
    const s = i / ls, c = curve.getPoint(s), c2 = curve.getPoint(Math.min(1, s + .004)), c1 = curve.getPoint(Math.max(0, s - .004))
    let dS = (c2.x - c1.x) * RS, dY = c2.y - c1.y
    const l = Math.hypot(dS, dY) || 1; dS /= l; dY /= l
    const f = s * (widths.length - 1), k = Math.min(widths.length - 2, Math.floor(f)), w = lerp(widths[k], widths[k + 1], f - k)
    const flare = ss(.42, 1.0, s)
    for (let j = 0; j <= ws; j++) {
      const v = j / ws * 2 - 1
      const S = c.x * RS - dY * v * w / 2, y = c.y + dS * v * w / 2, th = S / RS
      // Pleats only ever push OUTWARD (0..P). They used to swing +/-A around a base only ~2 cm off the body,
      // which put the pallu edge inside the blouse/skirt (ragged intersections, flicker on motion).
      const A = .009 + .012 * flare, P = A * 1.2 + .006
      const pleats = P * .5 * (1 + Math.sin(v * 14 + s * 5)) + .004 * .5 * (1 + Math.sin(s * 30))
      const off = c.z + PALLU_CLEAR + pleats + (1 - v * v) * (.012 + .025 * flare)
      const r = bodyRadius(th, y) + off
      const sideLift = flare * .12 * (1 + v * .3)
      pos.push(Math.sin(th) * r * EX + sideLift, y, Math.cos(th) * r * EZ)
      uv.push(s, (v + 1) / 2)
    }
  }
  for (let i = 0; i < ls; i++) for (let j = 0; j < ws; j++) {
    const a = i * (ws + 1) + j, b = a + ws + 1
    idx.push(a, b, a + 1, b, b + 1, a + 1)
  }
  return finish(pos, uv, idx)
}

export const torsoGeometry = seg => new THREE.LatheGeometry(TORSO.map(p => new THREE.Vector2(p[0], p[1])), seg)
