import { useMemo, useLayoutEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import {
  fabricTex,
  foldedStackTex,
  organzaTex,
  rangoliTex,
  weaveNormalTex,
  blobTex,
  glowTex,
  woodTex,
  usePhotoTexture,
  whitePixel,
  blackPixel,
  mixc,
  shade,
} from './textures'
import { clothTime, clothAmp, motionAllowed } from './clock'
import { useShared, useOwned } from './resources'
import { EX, EZ, skirtGeometry, palluGeometry, torsoGeometry, weldSeam } from './sareeGeometry'

// The single animation clock lives in ./clock (re-exported for existing imports).
export { clothTime }

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const lerp = (a, b, t) => a + (b - a) * t

// Explicit draw order for every transparent layer. three sorts transparent objects by the distance of their
// ORIGIN only; layers that share an origin (veil + dress form, shadow decal + sheer skirt, glass + glow...)
// tied, and their order flipped as the camera moved - visible as popping/flicker. renderOrder is compared
// before distance, so the layering below is now deterministic from every angle.
export const RO = { rangoli: 1, shadow: 2, glow: 3, sheerBack: 4, sheer: 5, sheerPallu: 5.5, sheerFront: 6, glass: 7, fx: 8 }

// Gentle cloth sway done in the vertex shader.
//  * time comes from the shared monotonic clock (clothTime), amplitude from clothAmp (0 = reduced motion)
//  * the displacement's analytic slope also tilts the normal, so shading follows the moving surface
//  * pallu mode only pushes OUTWARD from the body (always >= 0) so animation can never sink the cloth into
//    the blouse/skirt, which is what caused the shimmering intersection lines
export function swayMaterial(mat, strength = 1, mode = 'y') {
  const pallu = mode === 'pallu'
  const k = strength.toFixed(2)
  const setup = pallu
    ? `float sw_ph = modelMatrix[3][0]*1.7 + modelMatrix[3][2]*.4;
float sw_w = smoothstep(0.45, 1.0, uv.x) * ${k} * uAmp;
float sw_arg = uTime*1.35 + position.y*3.2 + sw_ph;
float sw_a = ((sin(sw_arg)*.5+.5)*.030 + (sin(uTime*.75+sw_ph)*.5+.5)*.012) * sw_w;
vec3 sw_d = normalize(vec3(position.x/${(EX * EX).toFixed(4)}, 0., position.z/${(EZ * EZ).toFixed(4)}));
vec3 sw_g = vec3(0., cos(sw_arg)*3.2*.5*.030*sw_w, 0.);`
    : `float sw_ph = modelMatrix[3][0]*1.7 + modelMatrix[3][2]*.4;
float sw_w = (1.0 - uv.y) * ${k} * uAmp;
float sw_arg = uTime*1.35 + position.x*3.2 + sw_ph;
float sw_a = (sin(sw_arg)*.022 + sin(uTime*.75+sw_ph)*.014) * sw_w;
vec3 sw_d = vec3(0., 0., 1.);
vec3 sw_g = vec3(cos(sw_arg)*3.2*.022*sw_w, 0., 0.);`
  mat.onBeforeCompile = s => {
    s.uniforms.uTime = clothTime
    s.uniforms.uAmp = clothAmp
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uAmp;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
{
${setup}
objectNormal = normalize(objectNormal - dot(sw_d, objectNormal) * (sw_g - objectNormal * dot(objectNormal, sw_g)));
}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
${setup}
transformed += sw_d * sw_a;
${pallu ? '' : 'transformed.x += cos(uTime*1.1+position.y*2.4+sw_ph)*.012*sw_w;'}
}`)
  }
  mat.customProgramCacheKey = () => 'sway2_' + strength + '_' + mode
  return mat
}

// Saree fabric material: shared textures (one GPU copy per palette), weave NORMAL map instead of a bump map
// (bump = derivative of a pixel-scale checkerboard -> crawling sparkle), silk sheen on non-lite tiers.
// NB: scene.environment overrides material.envMapIntensity in three r163+, so that property is not set here.
function useFabricMaterial(kind, pal, lite, { sheer = false, rep = [4, 4], sway = null } = {}) {
  const res = lite ? 256 : 512
  const fab = useShared(`fab|${kind}|${pal.join('')}|${res}`, () => fabricTex(kind, pal, res))
  const [rx, ry] = rep, sStrength = sway?.strength, sMode = sway?.mode
  return useOwned(() => {
    const isPallu = kind === 'pallu'
    const Mat = lite ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial
    const m = new Mat({
      map: fab.map,
      metalnessMap: fab.metal,
      roughnessMap: fab.rough,
      metalness: isPallu ? 0.94 : 0.92,
      roughness: isPallu ? 0.74 : 0.76,
      normalMap: weaveNormalTex(rx, ry),
      normalScale: new THREE.Vector2(lite ? .1 : .2, lite ? .1 : .2), // subtle: a micro-weave, not a visible check
      side: THREE.DoubleSide,
      ...(sheer ? { transparent: true, opacity: isPallu ? 0.82 : 0.86 } : {}),
    })
    if (!lite) { m.sheen = .7; m.sheenRoughness = .55; m.sheenColor = new THREE.Color(mixc(pal[1], '#ffffff', .35)) }
    return sMode ? swayMaterial(m, sStrength, sMode) : m
  }, [fab, lite, sheer, rx, ry, sStrength, sMode])
}

// Traditional Indian Nivi-Draped Saree Form with brocade blouse, zari sleeves, layered Haaram jewelry, Kamarbandh & live-swaying Pallu
export function DressForm({ pal, lite, shadow = true, sheer = false, turntable = false }) {
  const root = useRef()
  const skirt = useShared(`geo|skirt|${lite}`, () => skirtGeometry(lite ? 56 : 96, lite ? 12 : 18))
  const pallu = useShared(`geo|pallu|${lite}`, () => palluGeometry(lite ? 24 : 38, 10))
  const torso = useShared(`geo|torso|${lite}`, () => torsoGeometry(lite ? 16 : 24))
  const body = useFabricMaterial('body', pal, lite, { sheer, rep: [2.2, 4.2] })
  const pm = useFabricMaterial('pallu', pal, lite, { sheer, rep: [15, 2.5], sway: { strength: 1.15, mode: 'pallu' } })

  const bKey = pal.join('')
  const bTex = useShared(`blouse|${bKey}`, () => {
    const bPal = [shade(mixc(pal[1], pal[0], .18), .9), pal[1], pal[2]]
    const { map, metal } = fabricTex('brocade', bPal, 256)
    return { map, metal }
  })
  const blouse = useOwned(() => new THREE.MeshStandardMaterial({ map: bTex.map, metalnessMap: bTex.metal, metalness: 0.85, roughness: .56 }), [bTex])

  useFrame((_, dt) => {
    if (turntable && root.current && motionAllowed()) root.current.rotation.y += Math.min(dt, .05) * .28
  })

  return <group ref={root}>
    <mesh geometry={torso} material={blouse} scale={[EX, 1, EZ]} />
    {/* Traditional brocade silk blouse sleeves with gold zari cuffs */}
    {[-1, 1].map(s => (
      <group key={s} position={[s * .152, 1.31, 0]} rotation={[0, 0, -s * .46]}>
        <mesh material={blouse}><cylinderGeometry args={[.045, .055, .12, 16]} /></mesh>
        <mesh position={[0, -.054, 0]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[.053, .007, 6, 20]} />
          <meshStandardMaterial color={pal[2]} metalness={0.95} roughness={0.25} />
        </mesh>
      </group>
    ))}
    <mesh geometry={skirt} material={body} renderOrder={sheer ? RO.sheer : 0} />
    <mesh geometry={pallu} material={pm} renderOrder={sheer ? RO.sheerPallu : 0} />
    {/* Layered Indian bridal gold jewelry: Kanthi choker + long Rani Haaram + jewel pendants */}
    <mesh position={[0, 1.405, .02]} rotation={[Math.PI / 2 + .3, 0, 0]} scale={[1.02, .85, 1]}>
      <torusGeometry args={[.078, .006, 8, 28]} />
      <meshStandardMaterial color={pal[2]} metalness={0.98} roughness={0.22} />
    </mesh>
    <mesh position={[0, 1.365, .03]} rotation={[Math.PI / 2 + .42, 0, 0]} scale={[1.08, .88, 1]}>
      <torusGeometry args={[.102, .007, 8, 32]} />
      <meshStandardMaterial color={pal[2]} metalness={0.98} roughness={0.22} />
    </mesh>
    <mesh position={[0, 1.305, .118]}>
      <octahedronGeometry args={[.017, 0]} />
      <meshStandardMaterial color={pal[1]} metalness={0.45} roughness={0.25} />
    </mesh>
    {/* Ornate gold Kamarbandh waist belt with hanging chain drop */}
    <mesh position={[0, .995, 0]} rotation-x={Math.PI / 2} scale={[EX, EZ, 1]}>
      <torusGeometry args={[.137, .009, 8, 40]} />
      <meshStandardMaterial color={pal[2]} metalness={0.96} roughness={0.24} />
    </mesh>
    <mesh position={[0, .995, .125]}>
      <boxGeometry args={[.036, .028, .018]} />
      <meshStandardMaterial color={pal[2]} metalness={0.98} roughness={0.22} />
    </mesh>
    {/* Brass neck collar & lotus finial */}
    <mesh position={[0, 1.465, 0]}><cylinderGeometry args={[.044, .052, .09, 20]} /><meshStandardMaterial color="#c9a45a" metalness={1} roughness={.25} /></mesh>
    <mesh position={[0, 1.535, 0]}><sphereGeometry args={[.034, 20, 14]} /><meshStandardMaterial color="#d9b872" metalness={1} roughness={.2} /></mesh>
    {shadow && <mesh rotation-x={-Math.PI / 2} position={[0, .016, 0]} renderOrder={RO.shadow}><planeGeometry args={[1.6, 1.6]} /><meshBasicMaterial map={blobTex()} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} /></mesh>}
  </group>
}

export function Plinth({ r = .64, h = .12, color = '#1a1410', ring = '#d4b06a', glow = true }) {
  return <group>
    <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r, r * 1.05, h, 48]} /><meshStandardMaterial color={color} roughness={.32} metalness={.22} /></mesh>
    <mesh position={[0, h + .008, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[r * .98, .013, 8, 64]} /><meshStandardMaterial color={ring} metalness={1} roughness={.25} /></mesh>
    <mesh position={[0, .022, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[r * 1.045, .01, 8, 64]} /><meshStandardMaterial color={ring} metalness={1} roughness={.28} /></mesh>
    {glow && <mesh position={[0, h + .018, 0]} rotation-x={-Math.PI / 2} renderOrder={RO.glow}><circleGeometry args={[r * .96, 48]} /><meshBasicMaterial map={glowTex()} transparent opacity={.2} depthWrite={false} blending={THREE.AdditiveBlending} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} /></mesh>}
  </group>
}

// Royal carved golden Jharokha / Mandap arch frame behind centerpiece sarees
export function BackdropArch({ w = 2.6, h = 3.5, color = '#d4b06a', accent = '#5e1620', position = [0, 0, -1.6] }) {
  return <group position={position}>
    <mesh position={[-w / 2, h / 2, 0]}><cylinderGeometry args={[.06, .07, h, 14]} /><meshStandardMaterial color={color} metalness={.94} roughness={.26} /></mesh>
    <mesh position={[w / 2, h / 2, 0]}><cylinderGeometry args={[.06, .07, h, 14]} /><meshStandardMaterial color={color} metalness={.94} roughness={.26} /></mesh>
    <mesh position={[0, h, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[.055, .055, w + .18, 14]} /><meshStandardMaterial color={color} metalness={.94} roughness={.26} /></mesh>
    <mesh position={[0, h * .55, -.05]}>
      <planeGeometry args={[w - .24, h - .2]} />
      <meshStandardMaterial color={accent} roughness={.78} />
    </mesh>
    <mesh position={[0, h + .22, 0]}><torusGeometry args={[w * .28, .035, 8, 32, Math.PI]} /><meshStandardMaterial color={color} metalness={.95} roughness={.24} /></mesh>
  </group>
}

export function HangingDrape({ pal, w = 1.1, h = 3.4, lite, kind = 'brocade', folds = 3, amp = .06, photoUrl = null, position, rotation }) {
  const geo = useShared(`geo|drape|${w}|${h}|${lite}|${folds}|${amp}`, () => {
    const g = new THREE.PlaneGeometry(w, h, lite ? 12 : 24, lite ? 20 : 40), p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i)
      p.setZ(i, Math.sin(x / w * Math.PI * 2 * folds + y * .4) * amp * (.5 + .5 * (1 - (y + h / 2) / h)))
    }
    g.computeVertexNormals()
    return g
  })
  const size = lite ? 256 : 384
  const organza = useShared(`org|${size}`, () => organzaTex('#fff', size))
  const brocade = useShared(`fab|brocade|${pal.join('')}|${size}`, () => fabricTex('brocade', pal, size))
  const photo = usePhotoTexture(kind === 'organza' ? null : photoUrl, lite ? 512 : 768)
  const mat = useOwned(() => {
    if (kind === 'organza') {
      return swayMaterial(new THREE.MeshStandardMaterial({
        map: organza, color: pal[0], transparent: true, opacity: 0.78, side: THREE.DoubleSide, roughness: 0.42, depthWrite: false,
      }), 1.4)
    }
    if (photoUrl) {
      // Until the photo has decoded, show a flat tint instead of an empty (black) texture.
      return swayMaterial(new THREE.MeshStandardMaterial({
        map: photo || whitePixel(), color: photo ? '#ffffff' : pal[0], roughness: 0.56, metalness: 0.14, side: THREE.DoubleSide,
      }))
    }
    return swayMaterial(new THREE.MeshStandardMaterial({
      map: brocade.map, metalnessMap: brocade.metal, roughnessMap: brocade.rough, metalness: 0.9, roughness: 0.82, side: THREE.DoubleSide,
    }))
  }, [pal.join(''), kind, photoUrl, photo, organza, brocade])
  // organza is see-through and writes no depth: draw it after floor decals/shadows so they blend behind it
  return <mesh geometry={geo} material={mat} position={position} rotation={rotation} renderOrder={kind === 'organza' ? RO.sheerFront : 0} />
}

export function SilkBolt({ pal, h = 1, r = .13, ...props }) {
  const mat = useFabricMaterial('body', pal, true, { rep: [2, 2] })
  return <mesh {...props} material={mat}><cylinderGeometry args={[r, r, h, 20, 1]} /></mesh>
}

export function RibbonSculpture({ pal, lite, height = 1.5, turns = 1.6 }) {
  const geo = useShared(`geo|ribbon|${lite}|${height}|${turns}`, () => {
    const n = lite ? 60 : 120, pos = [], uv = [], idx = []
    for (let i = 0; i <= n; i++) {
      const s = i / n, a = s * turns * Math.PI * 2, R = .1 + .16 * Math.sin(s * Math.PI), w = .13 + .06 * Math.sin(s * 6)
      for (const v of [-1, 1]) {
        const rr = R + v * w
        pos.push(Math.cos(a) * rr, s * height, Math.sin(a) * rr)
        uv.push(s * 3, (v + 1) / 2)
      }
    }
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  })
  const mat = useFabricMaterial('pallu', pal, lite, { rep: [2.8, 1.2] })
  return <mesh geometry={geo} material={mat} />
}

// `nest` orders concentric veils: 0 = outermost. Each veil is two meshes (back faces, then front faces) so the
// composite is far-wall -> inner veil -> dress -> near-wall regardless of camera angle. A single double-sided
// mesh cannot do that, and tied origins made the layers swap order as the camera moved.
export function Veil({ tint = '#f6d9d0', r = .5, h = 3, lite, nest = 0, ...p }) {
  const geo = useShared(`geo|veil|${r}|${h}|${lite}`, () => {
    const rad = lite ? 24 : 44, hs = lite ? 10 : 20
    const g = new THREE.CylinderGeometry(r * .9, r * 1.25, h, rad, hs, true), q = g.attributes.position
    for (let i = 0; i < q.count; i++) {
      const a = Math.atan2(q.getZ(i), q.getX(i)), k = 1 + Math.sin(a * 6) * .06 * (1 - (q.getY(i) / h + .5))
      q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k)
    }
    g.computeVertexNormals()
    weldSeam(g, rad, hs)
    return g
  })
  const size = lite ? 256 : 384
  const organza = useShared(`org|${size}`, () => organzaTex('#fff', size))
  const mats = useOwned(() => [THREE.BackSide, THREE.FrontSide].map(side => swayMaterial(new THREE.MeshStandardMaterial({
    map: organza, color: tint, transparent: true, opacity: 0.72, side, depthWrite: false, roughness: .38,
  }), 1.2)), [tint, organza])
  return <group {...p}>
    <mesh geometry={geo} material={mats[0]} renderOrder={RO.sheerBack + nest * .1} />
    <mesh geometry={geo} material={mats[1]} renderOrder={RO.sheerFront + .5 - nest * .1} />
  </group>
}

export function ToranGarland({ span = 4.6, sag = .68, lite = false, position = [0, 4.35, 0], rotation = [0, 0, 0] }) {
  const flowers = useRef(), bells = useRef()
  const count = lite ? 24 : 40, bellCount = 5
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    const palette = [new THREE.Color('#f59e0b'), new THREE.Color('#fbbf24'), new THREE.Color('#e11d48'), new THREE.Color('#fef3c7')]
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1), x = (t - .5) * span, y = -Math.sin(t * Math.PI) * sag
      d.position.set(x, y, 0)
      const sc = .054 + (i % 3 === 0 ? .014 : 0)
      d.scale.setScalar(sc)
      d.updateMatrix()
      flowers.current.setMatrixAt(i, d.matrix)
      flowers.current.setColorAt(i, palette[i % 4])
    }
    flowers.current.instanceMatrix.needsUpdate = true
    flowers.current.instanceColor.needsUpdate = true
    for (let b = 0; b < bellCount; b++) {
      const t = (b + 1) / (bellCount + 1), x = (t - .5) * span, y = -Math.sin(t * Math.PI) * sag - .14
      d.position.set(x, y, 0); d.scale.set(.038, .09, .038); d.updateMatrix()
      bells.current.setMatrixAt(b, d.matrix)
    }
    bells.current.instanceMatrix.needsUpdate = true
  }, [count, span, sag])
  return <group position={position} rotation={rotation}>
    <instancedMesh ref={flowers} args={[null, null, count]}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial roughness={.65} />
    </instancedMesh>
    <instancedMesh ref={bells} args={[null, null, bellCount]}>
      <coneGeometry args={[1, 1.5, 10]} />
      <meshStandardMaterial color="#e0ba68" metalness={.95} roughness={.25} />
    </instancedMesh>
  </group>
}

// Raised slightly & using polygonOffset + depthWrite:false so it NEVER Z-fights with marble or carpet
export function RangoliMedallion({ accent1 = '#9e1836', accent2 = '#0f6a5e', r = 2.0, position = [0, .032, 0] }) {
  const map = useShared(`rangoli|${accent1}|${accent2}`, () => rangoliTex(accent1, accent2, '#e4c16f', 512))
  return <mesh rotation-x={-Math.PI / 2} position={position} renderOrder={RO.rangoli}>
    <circleGeometry args={[r, 64]} />
    {/* factor alone does nothing on a flat decal (slope is ~0); units supplies the constant offset */}
    <meshStandardMaterial map={map} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} roughness={.3} metalness={.1} />
  </mesh>
}

// Colour-organized folded saree shelves (edges cleanly separated from stack face to avoid Z-fighting)
function FoldedPaletteGroup({ pal, items, lite }) {
  const mesh = useRef(), edges = useRef()
  const size = lite ? 128 : 256
  const ft = useShared(`fold|${pal.join('')}|${size}`, () => foldedStackTex(pal, size))
  const mat = useOwned(() => new THREE.MeshStandardMaterial({
    map: ft.map,
    metalnessMap: ft.metal,
    metalness: 0.9,
    roughness: 0.65,
  }), [ft])

  useLayoutEffect(() => {
    if (!mesh.current || !edges.current) return // no items in this colour bucket -> nothing mounted
    const d = new THREE.Object3D()
    items.forEach((it, i) => {
      d.position.set(it.x, it.y, it.z)
      d.rotation.set(0, it.ry, 0)
      d.scale.set(it.sw, .042, .36)
      d.updateMatrix()
      mesh.current.setMatrixAt(i, d.matrix)
      // Positioned cleanly in front of stack (0.36/2 = 0.18 -> edge center at 0.188, depth 0.008 -> back at 0.184)
      d.position.set(it.x, it.y + .004, it.z + .188)
      d.scale.set(it.sw * .96, .009, .008)
      d.updateMatrix()
      edges.current.setMatrixAt(i, d.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
    edges.current.instanceMatrix.needsUpdate = true
  }, [items])

  if (!items.length) return null
  return <>
    <instancedMesh ref={mesh} args={[null, null, items.length]} material={mat}><boxGeometry /></instancedMesh>
    <instancedMesh ref={edges} args={[null, null, items.length]}><boxGeometry /><meshStandardMaterial color={pal[2]} metalness={0.95} roughness={0.28} /></instancedMesh>
  </>
}

export function ShelfWall({
  colors,
  palettes,
  width = 12,
  rows = 5,
  lite,
  seed = 1,
  trim = '#c9a45a',
  glow = '#ffcf90',
  woodColor = '#2a1a10',
}) {
  const boards = useRef()
  const cols = lite ? 10 : 18, layersMax = lite ? 4 : 6, rowH = .6, y0 = .45
  const pals = useMemo(() => {
    if (palettes?.length) return palettes
    return colors.map(c => [c, shade(c, .55), trim])
  }, [palettes, colors, trim])

  const grouped = useMemo(() => {
    let s = seed * 9301
    const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }
    const buckets = pals.map(() => [])
    for (let row = 0; row < rows; row++) {
      for (let c = 0; c < cols; c++) {
        const pIdx = Math.floor(((c + row * 0.6) / cols) * pals.length) % pals.length
        const n = 3 + Math.floor(r() * (layersMax - 2))
        const x = (c + .5) / cols * width - width / 2
        for (let l = 0; l < n; l++) {
          buckets[pIdx].push({
            x: x + (r() - .5) * .016,
            y: y0 + row * rowH + .035 + l * .048,
            z: .32 + (r() - .5) * .012,
            ry: (r() - .5) * .04,
            sw: width / cols * .84,
          })
        }
      }
    }
    return buckets
  }, [pals, rows, cols, width, layersMax, seed])

  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    for (let i = 0; i < rows + 1; i++) {
      d.position.set(0, y0 + i * rowH - .005, .32)
      d.scale.set(width, .034, .52)
      d.updateMatrix()
      boards.current.setMatrixAt(i, d.matrix)
    }
    boards.current.instanceMatrix.needsUpdate = true
  }, [rows, width])

  const wood = useWood()
  return <group>
    {grouped.map((items, k) => <FoldedPaletteGroup key={k} pal={pals[k]} items={items} lite={lite} />)}
    <instancedMesh ref={boards} args={[null, null, rows + 1]}>
      <boxGeometry />
      <meshStandardMaterial map={wood} color={woodColor} roughness={.48} metalness={.18} />
    </instancedMesh>
    {Array.from({ length: rows + 1 }, (_, i) => (
      <mesh key={'tr' + i} position={[0, y0 + i * rowH - .005, .592]}>
        <boxGeometry args={[width, .016, .014]} />
        <meshStandardMaterial color={trim} metalness={1} roughness={.28} />
      </mesh>
    ))}
    {Array.from({ length: rows }, (_, i) => (
      <mesh key={'gl' + i} position={[0, y0 + i * rowH + rowH - .06, .14]}>
        <boxGeometry args={[width - .2, .016, .022]} />
        <meshBasicMaterial color={glow} />
      </mesh>
    ))}
    {[-width / 2, -width / 6, width / 6, width / 2].map((vx, k) => (
      <mesh key={'div' + k} position={[vx, y0 + rows * rowH / 2, .3]}>
        <boxGeometry args={[.045, rows * rowH + .08, .52]} />
        <meshStandardMaterial color={trim} metalness={.95} roughness={.32} />
      </mesh>
    ))}
    <mesh position={[0, y0 + rows * rowH / 2, .04]}>
      <planeGeometry args={[width, rows * rowH + .12]} />
      <meshStandardMaterial color="#120b07" roughness={.88} />
    </mesh>
  </group>
}

function CounterStack({ pal, lite, x, y, k }) {
  const size = lite ? 128 : 256
  const ft = useShared(`fold|${pal.join('')}|${size}`, () => foldedStackTex(pal, size))
  const mat = useOwned(() => new THREE.MeshStandardMaterial({ map: ft.map, metalnessMap: ft.metal, metalness: 0.9, roughness: 0.62 }), [ft])
  return <group position={[x, y, 0]} rotation={[0, (k - 1) * .1, 0]}>
    <mesh material={mat}><boxGeometry args={[.36, .055, .44]} /></mesh>
    <mesh position={[0, .052, -.015]} material={mat}><boxGeometry args={[.31, .042, .38]} /></mesh>
  </group>
}

export function GlassCounter({
  palettes,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  w = 1.9,
  d = .82,
  h = 1.02,
  baseColor = '#162822',
  trim = '#d4b06a',
  velvetColor = '#2a0d16',
  lite = false,
}) {
  const baseH = h * .64, glassH = h - baseH
  const glassMat = useOwned(() => new THREE.MeshStandardMaterial({
    color: '#f5faf8',
    transparent: true,
    opacity: 0.16,
    roughness: 0.12,
    metalness: 0.12,
    depthWrite: false,
  }), [])
  const stacks = palettes.slice(0, 3)
  const cornerX = w / 2 - .015, cornerZ = d / 2 - .015
  return <group position={position} rotation={rotation}>
    <mesh position={[0, baseH / 2, 0]}><boxGeometry args={[w, baseH, d]} /><meshStandardMaterial color={baseColor} roughness={.42} metalness={.18} /></mesh>
    <mesh position={[0, .045, 0]}><boxGeometry args={[w + .024, .08, d + .024]} /><meshStandardMaterial color={trim} metalness={1} roughness={.28} /></mesh>
    <mesh position={[0, baseH + .018, 0]}><boxGeometry args={[w + .026, .032, d + .026]} /><meshStandardMaterial color={trim} metalness={1} roughness={.26} /></mesh>
    <mesh position={[0, baseH + .046, 0]}><boxGeometry args={[w - .08, .024, d - .08]} /><meshStandardMaterial color={velvetColor} roughness={.92} /></mesh>
    {stacks.map((pal, k) => <CounterStack key={k} pal={pal} lite={lite} x={(k - (stacks.length - 1) / 2) * (w * .29)} y={baseH + .09} k={k} />)}
    <mesh position={[0, h - .025, 0]}><boxGeometry args={[w - .14, .014, .04]} /><meshBasicMaterial color="#ffe5b8" /></mesh>
    <mesh position={[0, baseH + glassH / 2 + .02, 0]} material={glassMat} renderOrder={RO.glass}><boxGeometry args={[w - .04, glassH - .02, d - .04]} /></mesh>
    {[[-cornerX, -cornerZ], [cornerX, -cornerZ], [-cornerX, cornerZ], [cornerX, cornerZ]].map(([cx, cz], k) => (
      <mesh key={k} position={[cx, baseH + glassH / 2 + .02, cz]}><boxGeometry args={[.024, glassH - .01, .024]} /><meshStandardMaterial color={trim} metalness={1} roughness={.25} /></mesh>
    ))}
    <mesh position={[0, h + .022, d / 2 - .015]}><boxGeometry args={[w + .01, .022, .024]} /><meshStandardMaterial color={trim} metalness={1} roughness={.25} /></mesh>
    <mesh position={[0, h + .022, -d / 2 + .015]}><boxGeometry args={[w + .01, .022, .024]} /><meshStandardMaterial color={trim} metalness={1} roughness={.25} /></mesh>
  </group>
}

export function LookbookFrame({
  url,
  position = [0, 2.5, 0],
  rotation = [0, 0, 0],
  w = 1.6,
  h = 2.0,
  trim = '#d4b06a',
  tint = '#1b2a24',
}) {
  const map = usePhotoTexture(url, 768)
  return <group position={position} rotation={rotation}>
    <mesh position={[0, 0, -.02]}><boxGeometry args={[w + .16, h + .16, .04]} /><meshStandardMaterial color="#100d0b" roughness={.6} /></mesh>
    <mesh position={[0, h / 2 + .05, .015]}><boxGeometry args={[w + .14, .07, .06]} /><meshStandardMaterial color={trim} metalness={1} roughness={.26} /></mesh>
    <mesh position={[0, -h / 2 - .05, .015]}><boxGeometry args={[w + .14, .07, .06]} /><meshStandardMaterial color={trim} metalness={1} roughness={.26} /></mesh>
    <mesh position={[-w / 2 - .04, 0, .015]}><boxGeometry args={[.07, h + .06, .06]} /><meshStandardMaterial color={trim} metalness={1} roughness={.26} /></mesh>
    <mesh position={[w / 2 + .04, 0, .015]}><boxGeometry args={[.07, h + .06, .06]} /><meshStandardMaterial color={trim} metalness={1} roughness={.26} /></mesh>
    <mesh position={[0, h / 2 + .14, .12]}><boxGeometry args={[w * .55, .022, .028]} /><meshBasicMaterial color="#ffe4b5" /></mesh>
    <mesh position={[0, 0, .018]}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial
        map={map || whitePixel()}
        color={map ? '#ffffff' : tint}
        emissive="#fff3df"
        emissiveMap={map || blackPixel()}
        emissiveIntensity={0.28}
        roughness={0.35}
      />
    </mesh>
  </group>
}

export function HangingRack({ palettes, photos = [], position = [0, 0, 0], rotation = [0, 0, 0], w = 2.6, h = 2.25, lite = false, kind = 'brocade' }) {
  const trim = '#d4b06a'
  const count = lite ? 3 : Math.min(4, palettes.length)
  return <group position={position} rotation={rotation}>
    <mesh position={[-w / 2, .035, 0]}><boxGeometry args={[.14, .06, .55]} /><meshStandardMaterial color="#1a1410" roughness={.35} /></mesh>
    <mesh position={[w / 2, .035, 0]}><boxGeometry args={[.14, .06, .55]} /><meshStandardMaterial color="#1a1410" roughness={.35} /></mesh>
    <mesh position={[-w / 2, h / 2, 0]}><cylinderGeometry args={[.024, .028, h, 12]} /><meshStandardMaterial color={trim} metalness={1} roughness={.26} /></mesh>
    <mesh position={[w / 2, h / 2, 0]}><cylinderGeometry args={[.024, .028, h, 12]} /><meshStandardMaterial color={trim} metalness={1} roughness={.26} /></mesh>
    <mesh position={[0, h, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[.025, .025, w + .14, 12]} /><meshStandardMaterial color={trim} metalness={1} roughness={.26} /></mesh>
    <mesh position={[-w / 2 - .09, h, 0]}><sphereGeometry args={[.042, 14, 12]} /><meshStandardMaterial color={trim} metalness={1} roughness={.22} /></mesh>
    <mesh position={[w / 2 + .09, h, 0]}><sphereGeometry args={[.042, 14, 12]} /><meshStandardMaterial color={trim} metalness={1} roughness={.22} /></mesh>
    {Array.from({ length: count }, (_, k) => {
      const x = (k - (count - 1) / 2) * (w / (count + .2))
      return <HangingDrape key={k} pal={palettes[k % palettes.length]} photoUrl={photos[k] || null} kind={kind} w={.56} h={1.85} lite={lite} position={[x, h - .96, .01]} folds={2.2} amp={.045} />
    })}
  </group>
}

export function Column({ h = 5.6, r = .22, color = '#2b1b12', trim = '#c9a45a', ...p }) {
  return <group {...p}>
    <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r * .9, r, h, 24]} /><meshStandardMaterial color={color} roughness={.34} metalness={.22} /></mesh>
    <mesh position={[0, .26, 0]}><cylinderGeometry args={[r * 1.04, r * 1.26, .28, 24]} /><meshStandardMaterial color={color} roughness={.34} metalness={.22} /></mesh>
    <mesh position={[0, h - .28, 0]}><cylinderGeometry args={[r * 1.32, r * .92, .32, 24]} /><meshStandardMaterial color={trim} metalness={.95} roughness={.28} /></mesh>
    {[.2, .52, h * .5, h - .42].map((y, i) => (
      <mesh key={i} position={[0, y, 0]}>
        <cylinderGeometry args={[r * 1.14, r * 1.14, .05, 24]} />
        <meshStandardMaterial color={trim} metalness={1} roughness={.28} />
      </mesh>
    ))}
    <mesh position={[0, .06, 0]}><boxGeometry args={[r * 2.8, .12, r * 2.8]} /><meshStandardMaterial color={trim} metalness={1} roughness={.32} /></mesh>
    <mesh position={[0, h - .06, 0]}><boxGeometry args={[r * 3.1, .14, r * 3.1]} /><meshStandardMaterial color={trim} metalness={1} roughness={.32} /></mesh>
  </group>
}

// `headroom` = distance from the chandelier origin up to the ceiling. The glow billboard is clamped to it:
// a billboard wider than that crosses the ceiling plane and the depth test slices it along a line that
// swings with the camera (a visible "cut" through the glow).
export function Chandelier({ r = 1, tiers = 2, lite, color = '#ffe2a8', headroom = Infinity, ...p }) {
  const glowS = Math.min(r * 5, 2 * (headroom + .25))
  const bulbs = useRef(), crystals = useRef(), n = (lite ? 12 : 24) * tiers
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    for (let i = 0; i < n; i++) {
      const t = i % (n / tiers), tier = Math.floor(i / (n / tiers))
      const a = t / (n / tiers) * 6.283 + tier * .3, rr = r * (1 - tier * .36)
      d.position.set(Math.cos(a) * rr, -tier * .56 - .05, Math.sin(a) * rr)
      d.scale.setScalar(.065)
      d.updateMatrix()
      bulbs.current.setMatrixAt(i, d.matrix)
      if (crystals.current) {
        d.position.set(Math.cos(a) * rr * .92, -tier * .56 - .18, Math.sin(a) * rr * .92)
        d.scale.set(.026, .09, .026)
        d.updateMatrix()
        crystals.current.setMatrixAt(i, d.matrix)
      }
    }
    bulbs.current.instanceMatrix.needsUpdate = true
    if (crystals.current) crystals.current.instanceMatrix.needsUpdate = true
  }, [n, r, tiers])
  return <group {...p}>
    <mesh position={[0, 1, 0]}><cylinderGeometry args={[.028, .028, 2, 10]} /><meshStandardMaterial color="#b8924a" metalness={1} roughness={.28} /></mesh>
    <mesh position={[0, .05, 0]}><sphereGeometry args={[.09, 16, 12]} /><meshStandardMaterial color="#c9a45a" metalness={1} roughness={.25} /></mesh>
    {Array.from({ length: tiers }, (_, t) => (
      <mesh key={t} position={[0, -t * .56, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[r * (1 - t * .36), .03, 10, 64]} />
        <meshStandardMaterial color="#c9a45a" metalness={1} roughness={.24} />
      </mesh>
    ))}
    <instancedMesh ref={bulbs} args={[null, null, n]}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color={color} /></instancedMesh>
    {!lite && (
      <instancedMesh ref={crystals} args={[null, null, n]} renderOrder={RO.glass}>
        <octahedronGeometry args={[1, 0]} />
        {/* depthWrite off: instances can't be sorted, so a near crystal drawn first used to hide far ones */}
        <meshStandardMaterial color="#fff8e8" transparent opacity={0.82} roughness={0.1} metalness={0.35} depthWrite={false} />
      </instancedMesh>
    )}
    <sprite scale={[glowS, glowS, 1]} position={[0, -.3, 0]} renderOrder={RO.fx}>
      <spriteMaterial map={glowTex()} transparent opacity={.55} depthWrite={false} blending={THREE.AdditiveBlending} />
    </sprite>
  </group>
}

export const useWood = () => woodTex()
