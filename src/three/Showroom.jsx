import { useMemo, useRef, useLayoutEffect, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { P } from '../data'
import { hasImage, imageUrl } from '../images'
import { HALL, ZONES, STOPS, zoneCenter, zoneStart, HALL_END } from './zones'
import { walk } from './walkStore'
import { marbleTex, jaaliTex, carpetTex, glowTex, shade, mixc } from './textures'
import { ClockDriver, motionAllowed } from './clock'
import { FrameBudget } from './frameBudget'
import { useShared, useOwned } from './resources'
import {
  DressForm,
  Plinth,
  HangingDrape,
  SilkBolt,
  RibbonSculpture,
  Veil,
  ShelfWall,
  GlassCounter,
  LookbookFrame,
  HangingRack,
  ToranGarland,
  RangoliMedallion,
  BackdropArch,
  Column,
  Chandelier,
  RO,
} from './SareeDrape'
import { markSceneReady } from './capabilities'

const GOLD = '#deb868'
const live = { look: new THREE.Vector3(0, 1.5, -10), pos: new THREE.Vector3(), t: 0, p: 0, mx: 0, my: 0, ptr: null, busy: true }
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const pal = i => P[i][1]
const photo = base => (hasImage(base) ? imageUrl(base) : null)
const uvScale = (g, x, y) => {
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * x, uv.getY(i) * y)
  return g
}

// ---- camera path --------------------------------------------------------------------
function buildPath() {
  const pos = [new THREE.Vector3(0, 1.75, 3.2), new THREE.Vector3(0, 1.7, -4)]
  const look = [new THREE.Vector3(0, 2.05, -12), new THREE.Vector3(0, 1.95, -14)]
  ZONES.forEach((_, i) => {
    const zc = zoneCenter(i), side = i % 2 ? 1 : -1
    pos.push(new THREE.Vector3(0, 1.72, zc + 5.3), new THREE.Vector3(side * 1.95, 1.55, zc + 2.75))
    look.push(new THREE.Vector3(0, 1.25, zc), new THREE.Vector3(0, 1.15, zc))
  })
  return {
    // 'centripetal' passes through the same stops but cannot overshoot. The old uniform 'catmullrom' overshot
    // between unevenly spaced stops, so the camera briefly moved BACKWARDS while the user scrolled forwards.
    pos: new THREE.CatmullRomCurve3(pos, false, 'centripetal'),
    look: new THREE.CatmullRomCurve3(look, false, 'centripetal'),
  }
}

function CameraRig({ go }) {
  const { camera, pointer } = useThree(), rig = useMemo(buildPath, [])
  const s = useRef({ p: 0, x: 0, y: 0, intro: 0, fov: 0 })
  const P1 = useMemo(() => new THREE.Vector3(), []), L1 = useMemo(() => new THREE.Vector3(), [])
  useFrame((st, dt) => {
    const m = s.current; dt = Math.min(dt, .05)
    m.p = walk.snap ? walk.p : damp(m.p, walk.p, 4.5, dt)
    if (go) m.intro = Math.min(1, m.intro + dt / 3.2)
    const t = m.p * (STOPS - 1), k = Math.min(STOPS - 2, Math.floor(t)), u = t - k
    const tt = (k + ss(.14, .86, u)) / (STOPS - 1)
    rig.pos.getPoint(tt, P1); rig.look.getPoint(tt, L1)
    const e = 1 - Math.pow(1 - m.intro, 3), asp = st.size.width / st.size.height
    if (asp < 1) L1.y -= (1 - asp) * 1.25
    P1.z += (1 - e) * 4.2 * (1 - Math.min(1, m.p * 14))
    m.x = damp(m.x, pointer.x, 2.5, dt); m.y = damp(m.y, pointer.y, 2.5, dt)
    camera.position.set(P1.x + m.x * .28, P1.y + m.y * .08, P1.z)
    camera.lookAt(L1.x + m.x * .5, L1.y + m.y * .25, L1.z)
    const fov = 62 - 10 * e
    if (m.intro < 1 && Math.abs(fov - m.fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); m.fov = fov }
    live.look.copy(L1); live.pos.copy(P1); live.t = t
    // let the frame scheduler know whether the camera is still settling (needs full rate) or at rest
    live.p = m.p; live.mx = m.x; live.my = m.y; live.ptr = pointer
    live.busy = m.intro < 1 || Math.abs(m.p - walk.p) > 4e-4 || Math.abs(m.x - pointer.x) > 2e-3 || Math.abs(m.y - pointer.y) > 2e-3
  })
  return null
}

// ---- warm palace lighting rig -------------------------------------------------------
const MOODS = [{ light: '#ffe6bd', fog: '#10342b', sky: '#fff4de' }, ...ZONES]
const _a = new THREE.Color(), _b = new THREE.Color()
const mood = (key, cf) => {
  const a = Math.floor(cf), b = Math.min(MOODS.length - 1, a + 1), f = ss(0, 1, cf - a)
  return _a.set(MOODS[a][key]).lerp(_b.set(MOODS[b][key]), f)
}

function LightRig({ lite }) {
  const key = useRef(), spot = useRef(), hemi = useRef(), tgt = useRef(), scene = useThree(s => s.scene)
  useLayoutEffect(() => { spot.current.target = tgt.current }, [])
  useFrame(() => {
    const cf = Math.max(0, Math.min(MOODS.length - 1, (live.t - .5) / 2))
    key.current.color.copy(mood('light', cf))
    hemi.current.color.copy(mood('sky', cf))
    spot.current.color.copy(mood('light', cf))
    const f = mood('fog', cf); scene.fog?.color.copy(f); scene.background?.copy(f)
    key.current.position.set(live.pos.x, 4.9, live.pos.z - 2.6)
    tgt.current.position.copy(live.look)
    spot.current.position.set(live.look.x + 1.8, 5.5, live.look.z + 2.2)
  })
  return <>
    <hemisphereLight ref={hemi} groundColor="#57371b" intensity={1.08} />
    <pointLight ref={key} intensity={lite ? 34 : 46} distance={32} decay={1.45} />
    <spotLight ref={spot} angle={.62} penumbra={.85} intensity={lite ? 85 : 130} distance={20} decay={1.4} />
    <object3D ref={tgt} />
  </>
}

// ---- cusped Indian palace archways --------------------------------------------------
const archPath = (s, y0 = 0, W = 2.4, spring = 3.05, top = 4.98) => {
  const w = W * s, sp = spring * s, t = top * s, p = new THREE.Shape()
  p.moveTo(-w, y0); p.lineTo(-w, sp)
  p.bezierCurveTo(-w * .98, sp + .55 * s, -w * .74, sp + .95 * s, -w * .62, sp + 1.15 * s)
  p.bezierCurveTo(-w * .45, t - .55 * s, -w * .16, t - .15 * s, 0, t)
  p.bezierCurveTo(w * .16, t - .15 * s, w * .45, t - .55 * s, w * .62, sp + 1.15 * s)
  p.bezierCurveTo(w * .74, sp + .95 * s, w * .98, sp + .55 * s, w, sp)
  p.lineTo(w, y0); p.lineTo(-w, y0)
  return p
}

function Partition({ z, wall, line, closed, toran = false, lite = false }) {
  // Shared by every partition of the same kind (7 identical open arches used to build 7 copies).
  const { geo, frame } = useShared(`geo|partition|${closed}`, () => {
    // Openings start BELOW the floor (y0 = -.05). They used to start exactly at y = 0, which put the
    // doorway's wall reveal and the gold frame's sill on the very same plane as the marble floor (exact
    // coplanar faces = z-fighting that depends on GPU rounding).
    const sh = new THREE.Shape()
    sh.moveTo(-HALL.w / 2, -.1); sh.lineTo(HALL.w / 2, -.1); sh.lineTo(HALL.w / 2, HALL.h); sh.lineTo(-HALL.w / 2, HALL.h); sh.lineTo(-HALL.w / 2, -.1)
    if (!closed) { const h = archPath(1, -.05); sh.holes.push(new THREE.Path(h.getPoints(32).reverse())) }
    const geo = new THREE.ExtrudeGeometry(sh, { depth: .5, bevelEnabled: false })
    // The gold frame's inner reveal is inset 1.5% so it sits just inside the wall's reveal instead of being
    // the identical surface (gold and wall used to fight over the same pixels while walking through).
    const o = archPath(1.09, -.1), fh = new THREE.Path(archPath(.985, -.05).getPoints(32).reverse()); o.holes.push(fh)
    return { geo, frame: closed ? null : new THREE.ExtrudeGeometry(o, { depth: .62, bevelEnabled: false }) }
  })
  const map = useShared(`jaali|${wall}|${line}|.5`, () => jaaliTex(wall, line, [.5, .5]))
  return <group position={[0, 0, z - .25]}>
    <mesh geometry={geo}><meshStandardMaterial map={map} roughness={.72} /></mesh>
    {frame && <mesh geometry={frame} position={[0, 0, -.06]}><meshStandardMaterial color={GOLD} metalness={1} roughness={.24} /></mesh>}
    <mesh position={[0, HALL.h - .35, .3]}><boxGeometry args={[HALL.w, .12, .12]} /><meshStandardMaterial color={GOLD} metalness={1} roughness={.26} /></mesh>
    {toran && !closed && <ToranGarland span={4.5} sag={.62} lite={lite} position={[0, 4.18, .35]} />}
  </group>
}

function Room({ zone, len = 16, wall, wall2, runner, accent = '#9e1836' }) {
  const wBase = mixc(wall, '#fff4dc', .08), rBase = runner || mixc(wall, '#000000', .2)
  const wmap = useShared(`jaali|${wBase}|f0d494|${len}`, () => jaaliTex(wBase, '#f0d494', [len / 4, HALL.h / 4]))
  const rmap = useShared(`carpet|${rBase}|${accent}`, () => carpetTex(rBase, GOLD, accent))
  const rg = useShared(`geo|runner|${len}`, () => uvScale(new THREE.PlaneGeometry(3.5, len), 1, len / 8))
  const beams = Math.floor(len / 4)
  return <group>
    {[-1, 1].map(s => (
      <group key={s} position={[s * HALL.w / 2, 0, 0]} rotation-y={-s * Math.PI / 2}>
        <mesh position={[0, HALL.h / 2, 0]}><planeGeometry args={[len, HALL.h]} /><meshStandardMaterial map={wmap} roughness={.76} /></mesh>
        <mesh position={[0, .45, .04]}><planeGeometry args={[len, .9]} /><meshStandardMaterial color={wall2} roughness={.52} metalness={.12} /></mesh>
        <mesh position={[0, .92, .06]}><boxGeometry args={[len, .06, .06]} /><meshStandardMaterial color={GOLD} metalness={1} roughness={.26} /></mesh>
        <mesh position={[0, HALL.h - .8, .06]}><boxGeometry args={[len, .1, .06]} /><meshStandardMaterial color={GOLD} metalness={1} roughness={.26} /></mesh>
      </group>
    ))}
    <mesh position={[0, HALL.h, 0]} rotation-x={Math.PI / 2}>
      <planeGeometry args={[HALL.w, len]} />
      <meshStandardMaterial color={mixc(wall2, '#f2d9a0', .32)} roughness={.84} />
    </mesh>
    {Array.from({ length: beams }, (_, k) => (
      <mesh key={k} position={[0, HALL.h - .15, -len / 2 + (k + .5) * len / beams]}>
        <boxGeometry args={[HALL.w, .3, .22]} />
        <meshStandardMaterial color={shade(wall2, .9)} metalness={.3} roughness={.45} />
      </mesh>
    ))}
    {[-1, 1].map(s => (
      <mesh key={s} position={[s * (HALL.w / 2 - .5), HALL.h - .08, 0]}>
        <boxGeometry args={[.16, .06, len]} />
        <meshBasicMaterial color={zone?.light || '#ffe6bd'} />
      </mesh>
    ))}
    <mesh rotation-x={-Math.PI / 2} position={[0, .016, 0]} geometry={rg}>
      <meshStandardMaterial map={rmap} roughness={.82} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
    </mesh>
  </group>
}

function Floor({ tier }) {
  const len = 120
  const map = useShared(`marble|${tier}`, () => {
    const t = marbleTex(tier === 'lite' ? 256 : 512)
    t.repeat.set(HALL.w / 3, len / 3)
    return t
  })
  return <mesh rotation-x={-Math.PI / 2} position={[0, 0, -len / 2 + 10]}>
    <planeGeometry args={[HALL.w, len]} />
    <meshStandardMaterial map={map} color="#f3ead8" roughness={.24} metalness={.08} />
  </mesh>
}

const Centerpiece = ({ i, onPick, children, y = 0, pos = [0, 0, 0] }) => {
  const over = e => { e.stopPropagation(); document.body.style.cursor = 'pointer' }
  const out = () => { document.body.style.cursor = '' }
  useEffect(() => out, [])
  return (
    <group position={[pos[0], y + pos[1], pos[2]]} onClick={e => { e.stopPropagation(); onPick?.(i) }} onPointerOver={over} onPointerOut={out}>
      {children}
    </group>
  )
}

// ---- MAIN ENTRANCE ATRIUM (colourful Indian palace foyer) ---------------------------
function Foyer({ lite, onPick }) {
  const g = useRef(), z = -2, len = 20
  useFrame(({ camera }) => { if (g.current) g.current.visible = camera.position.z > (g.current.visible ? -28 : -26) })
  return <group ref={g} position={[0, 0, z]}>
    <Room zone={{ light: '#ffe8c2' }} len={len} wall="#e6d6b8" wall2="#0d5b4d" runner="#0f5b4e" accent="#b01d3f" />
    {[3.2, -2.5, -8].map(k => [-4.7, 4.7].map(x => <Column key={k + '' + x} position={[x, 0, k]} color="#0f4e43" />))}
    <Chandelier position={[0, 5.28, -1]} r={1.45} tiers={3} lite={lite} headroom={HALL.h - 5.28} />
    <ToranGarland span={9.2} sag={.85} lite={lite} position={[0, 4.8, 3.2]} />
    {/* Vibrant inlaid lotus marble medallion under the chandelier */}
    <RangoliMedallion accent1="#a31638" accent2="#0f6e62" r={2.35} position={[0, .032, -1]} />
    <GlassCounter palettes={[pal(0), pal(1), pal(4)]} position={[-3.35, 0, -.5]} rotation={[0, .28, 0]} baseColor="#0d4438" velvetColor="#3a0a16" lite={lite} />
    <GlassCounter palettes={[pal(8), pal(5), pal(6)]} position={[3.35, 0, -.5]} rotation={[0, -.28, 0]} baseColor="#0d4438" velvetColor="#3a0a16" lite={lite} />
    <Centerpiece i={0} onPick={onPick} pos={[-2.9, 0, -5.2]}><Plinth r={.54} h={.1} color="#0b382f" /><group position={[0, .1, 0]}><DressForm pal={pal(0)} lite={lite} turntable={!lite} /></group></Centerpiece>
    <Centerpiece i={1} onPick={onPick} pos={[2.9, 0, -5.2]}><Plinth r={.54} h={.1} color="#450a18" /><group position={[0, .1, 0]}><DressForm pal={pal(1)} lite={lite} turntable={!lite} /></group></Centerpiece>
    {!lite && <LookbookFrame url={photo('hero/slide-1')} position={[-5.9, 2.75, -1]} rotation={[0, Math.PI / 2, 0]} w={2.1} h={1.55} />}
    {!lite && <LookbookFrame url={photo('hero/slide-2')} position={[5.9, 2.75, -1]} rotation={[0, -Math.PI / 2, 0]} w={2.1} h={1.55} />}
  </group>
}

// ---- 1. KANCHIPURAM SILK GALLERY ----------------------------------------------------
function Kanchipuram({ lite, onPick, zone }) {
  const pals = [pal(0), pal(8), pal(5), ['#d9821a', '#7a1230', '#f5dfa0'], pal(10), pal(6)]
  return <group>
    <Room zone={zone} runner="#0b4a3e" accent="#c9831a" wall={zone.wall} wall2={zone.wall2} />
    <group position={[-HALL.w / 2 + .02, 0, 0]} rotation-y={Math.PI / 2}>
      <ShelfWall palettes={pals} width={14} lite={lite} seed={1} glow="#ffe0a6" woodColor="#2a160c" />
    </group>
    {[-6, -2, 2, 6].map(k => <Column key={k} position={[4.9, 0, k]} color="#0d4d41" />)}
    <HangingRack
      palettes={[pal(0), pal(8), pal(5), pal(10)]}
      photos={[photo('products/peacock-kanjivaram/pallu'), photo('products/lotus-pink-kanjivaram/pallu'), photo('products/emerald-tissue-silk/pallu'), photo('products/maroon-heritage-silk/pallu')]}
      position={[3.55, 0, -2.6]}
      rotation={[0, -Math.PI / 2, 0]}
      lite={lite}
    />
    <LookbookFrame url={photo('products/peacock-kanjivaram/model')} position={[5.9, 2.75, 2.2]} rotation={[0, -Math.PI / 2, 0]} w={1.55} h={1.95} tint="#0b4a3f" />
    {!lite && <LookbookFrame url={photo('products/lotus-pink-kanjivaram/model')} position={[5.9, 2.75, -2.2]} rotation={[0, -Math.PI / 2, 0]} w={1.55} h={1.95} tint="#7a1842" />}
    <GlassCounter palettes={[pal(0), pal(8), pal(4)]} position={[-2.9, 0, 2.3]} rotation={[0, .42, 0]} baseColor="#094238" velvetColor="#3a0a16" lite={lite} />
    <RangoliMedallion accent1="#0f5b5a" accent2="#d9821a" r={1.85} position={[0, .032, 0]} />
    <BackdropArch position={[0, 0, -1.65]} accent="#09382e" />
    <Centerpiece i={zone.featured} onPick={onPick}>
      <Plinth color="#0a3a30" />
      <group position={[0, .12, 0]}><DressForm pal={pal(0)} lite={lite} turntable={!lite} /></group>
    </Centerpiece>
    {[-2.35, 2.35].map(x => (
      <group key={x} position={[x, 0, -1.5]}>
        <mesh position={[0, .55, 0]}><cylinderGeometry args={[.024, .06, 1.1, 12]} /><meshStandardMaterial color="#d4ab55" metalness={1} roughness={.26} /></mesh>
        <mesh position={[0, 1.15, 0]}><sphereGeometry args={[.125, 16, 12]} /><meshBasicMaterial color="#ffe09e" /></mesh>
      </group>
    ))}
  </group>
}

// ---- 2. BANARASI SILK GALLERY -------------------------------------------------------
function Banarasi({ lite, onPick, zone }) {
  const pals = [pal(1), pal(6), pal(10), pal(5), ['#b03a6a', '#5a1535', '#e6c77f']]
  const banarasiPhotos = [
    photo('products/ruby-banarasi-brocade/pallu'),
    photo('products/midnight-indigo-banarasi/front'),
    photo('products/ruby-banarasi-brocade/front'),
    photo('products/midnight-indigo-banarasi/pallu'),
    photo('heritage/1-2'),
  ]
  const zs = [-6, -3.4, -.8, 1.8, 4.4]
  return <group>
    <Room zone={zone} runner="#580e22" accent="#d9821a" wall={zone.wall} wall2={zone.wall2} />
    <group position={[-HALL.w / 2 + .02, 0, 0]} rotation-y={Math.PI / 2}>
      <ShelfWall palettes={pals} width={14} lite={lite} seed={2} glow="#ffd8a8" />
    </group>
    {[-1, 1].map(s => (
      <group key={s}>
        <mesh position={[s * 3.9, 5.5, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[.03, .03, 15, 8]} /><meshStandardMaterial color={GOLD} metalness={1} roughness={.26} /></mesh>
        {zs.map((z, k) => (lite && k % 2) ? null : (
          <HangingDrape
            key={k}
            pal={pals[(k + (s > 0 ? 1 : 0)) % pals.length]}
            photoUrl={banarasiPhotos[(k + (s > 0 ? 2 : 0)) % banarasiPhotos.length]}
            w={1.2}
            h={3.7}
            lite={lite}
            position={[s * 3.9, 3.62, z]}
            rotation={[0, s * Math.PI / 2, 0]}
            folds={2.5}
          />
        ))}
      </group>
    ))}
    <LookbookFrame url={photo('products/ruby-banarasi-brocade/model')} position={[5.9, 2.75, 0]} rotation={[0, -Math.PI / 2, 0]} w={1.65} h={2.05} tint="#7c1733" />
    <GlassCounter palettes={[pal(1), pal(6), pal(10)]} position={[2.8, 0, 2.2]} rotation={[0, -.42, 0]} baseColor="#4a0b1c" velvetColor="#1d040c" lite={lite} />
    <RangoliMedallion accent1="#7a1230" accent2="#1b2a5c" r={1.85} position={[0, .032, 0]} />
    <BackdropArch position={[0, 0, -1.65]} accent="#4d0c1e" />
    {!lite && (
      <Centerpiece i={6} onPick={onPick} pos={[-2.5, 0, -2.5]}>
        <Plinth r={.5} h={.1} color="#18204d" />
        <group position={[0, .1, 0]}><DressForm pal={pal(6)} lite={lite} /></group>
      </Centerpiece>
    )}
    <Centerpiece i={zone.featured} onPick={onPick}>
      <Plinth color="#420919" />
      <group position={[0, .12, 0]}><DressForm pal={pal(1)} lite={lite} turntable={!lite} /></group>
    </Centerpiece>
  </group>
}

// ---- 3. ORGANZA GALLERY ------------------------------------------------------------
function Organza({ lite, onPick, zone }) {
  const pals = [pal(2), pal(9), pal(3), ['#f6e6d8', '#d9a595', '#c9a96a'], ['#e8d4d8', '#b88d95', '#d8b46a']]
  const veils = useMemo(() => {
    const r = []
    const count = lite ? 6 : 12
    for (let k = 0; k < count; k++) {
      r.push([(k % 2 ? 1 : -1) * (2.7 + (k * 37 % 10) / 10 * 1.3), -6.5 + k * (13 / count), ['#f4cfc6', '#d8ecd7', '#fff2e4'][k % 3]])
    }
    return r
  }, [lite])
  return <group>
    <Room zone={zone} runner="#c7978c" accent="#7ba384" wall={zone.wall} wall2={zone.wall2} />
    <group position={[-HALL.w / 2 + .02, 0, 0]} rotation-y={Math.PI / 2}>
      <ShelfWall palettes={pals} width={14} rows={4} lite={lite} seed={3} glow="#fff5ea" woodColor="#c4a294" />
    </group>
    {veils.map(([x, z, c], k) => (
      <HangingDrape key={k} kind="organza" pal={[c, c, c]} w={1.5} h={4.6} lite={lite} position={[x, 3.85, z]} rotation={[0, (k % 3 - 1) * .5, 0]} folds={2} amp={.1} />
    ))}
    <LookbookFrame url={photo('products/blush-floral-organza/model')} position={[5.9, 2.75, 2.0]} rotation={[0, -Math.PI / 2, 0]} w={1.55} h={1.95} tint="#e6c4b8" />
    {!lite && <LookbookFrame url={photo('products/sage-organza-ombre/model')} position={[5.9, 2.75, -2.0]} rotation={[0, -Math.PI / 2, 0]} w={1.55} h={1.95} tint="#9db8a0" />}
    <GlassCounter palettes={[pal(2), pal(9), pal(3)]} position={[-2.75, 0, 2.3]} rotation={[0, .4, 0]} baseColor="#d9c6ba" velvetColor="#5e433d" lite={lite} />
    <RangoliMedallion accent1="#d4808c" accent2="#689472" r={1.85} position={[0, .032, 0]} />
    <Centerpiece i={zone.featured} onPick={onPick}>
      <Plinth color="#efe4d6" ring="#d8b46a" r={.82} />
      <Veil position={[0, 1.4, 0]} r={.58} h={2.6} tint="#f1cfc4" lite={lite} nest={0} />
      <Veil position={[0, 1.3, 0]} r={.38} h={2.3} tint="#dfe9dc" lite={lite} nest={1} />
      <mesh position={[0, .9, 0]}><cylinderGeometry args={[.02, .02, 1.7, 8]} /><meshStandardMaterial color={GOLD} metalness={1} roughness={.28} /></mesh>
      <group position={[0, .12, 0]}><DressForm pal={pal(2)} lite={lite} sheer turntable={!lite} /></group>
    </Centerpiece>
  </group>
}

// ---- 4. DESIGNER SAREE GALLERY ------------------------------------------------------
function Designer({ lite, onPick, zone }) {
  const strips = useMemo(() => Array.from({ length: 7 }, (_, k) => -6.5 + k * 2.15), [])
  const pals = [pal(3), pal(7), pal(6), pal(5), pal(1)]
  return <group>
    <Room zone={zone} runner="#152154" accent="#b03a6a" wall={zone.wall} wall2={zone.wall2} />
    <group position={[-HALL.w / 2 + .02, 0, 0]} rotation-y={Math.PI / 2}>
      <ShelfWall palettes={pals} width={14} rows={3} lite={lite} seed={4} glow="#dce0ff" woodColor="#161d38" />
    </group>
    {strips.map(z => [-1, 1].map(s => (
      <mesh key={z + '' + s} position={[s * (HALL.w / 2 - .06), 3.2, z]}>
        <boxGeometry args={[.04, 4.4, .05]} />
        <meshBasicMaterial color="#d8dfff" />
      </mesh>
    )))}
    <LookbookFrame url={photo('products/ivory-zari-designer/model')} position={[5.9, 2.75, 2.0]} rotation={[0, -Math.PI / 2, 0]} w={1.55} h={1.95} tint="#203170" />
    {!lite && <LookbookFrame url={photo('products/rose-tissue-zari/model')} position={[5.9, 2.75, -2.0]} rotation={[0, -Math.PI / 2, 0]} w={1.55} h={1.95} tint="#6e2e43" />}
    <GlassCounter palettes={[pal(3), pal(7), pal(6)]} position={[2.85, 0, 2.3]} rotation={[0, -.42, 0]} baseColor="#121833" velvetColor="#26162b" lite={lite} />
    <RangoliMedallion accent1="#1b2a5c" accent2="#b03a6a" r={1.8} position={[0, .032, 0]} />
    <Centerpiece i={zone.featured} onPick={onPick}>
      <Plinth r={.72} h={.22} color="#101324" ring="#e8e4ff" />
      <group position={[0, .22, 0]}><DressForm pal={pal(3)} lite={lite} turntable={!lite} /></group>
    </Centerpiece>
    {[-2.2, 2.2].map((x, k) => (
      <group key={x} position={[x, 0, k ? 1 : -1]}>
        <mesh position={[0, .35, 0]}><cylinderGeometry args={[.32, .34, .7, 32]} /><meshStandardMaterial color="#101324" roughness={.3} metalness={.4} /></mesh>
        <mesh position={[0, .7, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[.32, .01, 6, 40]} /><meshStandardMaterial color="#e8e4ff" metalness={1} roughness={.2} /></mesh>
        <group position={[0, .7, 0]}><RibbonSculpture pal={k ? pal(7) : pal(3)} lite={lite} height={1.5} /></group>
      </group>
    ))}
  </group>
}

// ---- 5. SOFT SILK GALLERY -----------------------------------------------------------
function SoftSilk({ lite, onPick, zone }) {
  const pals = [pal(4), pal(11), ['#c9831a', '#6b3a07', '#f3dfa6'], pal(9), pal(8), pal(3)]
  const lamps = useRef(), n = lite ? 8 : 16
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    for (let i = 0; i < n; i++) {
      d.position.set(-3 + (i % 4) * 2 + (i * .37 % 1), 3.6 + (i * .53 % 1.2), -6 + Math.floor(i / 4) * 4 + (i % 3))
      d.scale.setScalar(.095)
      d.updateMatrix()
      lamps.current.setMatrixAt(i, d.matrix)
    }
    lamps.current.instanceMatrix.needsUpdate = true
  }, [n])
  return <group>
    <Room zone={zone} runner="#75470c" accent="#0f5b5a" wall={zone.wall} wall2={zone.wall2} />
    <group position={[-HALL.w / 2 + .02, 0, 0]} rotation-y={Math.PI / 2}>
      <ShelfWall palettes={pals} width={14} lite={lite} seed={5} glow="#ffdf9c" />
    </group>
    <group position={[HALL.w / 2 - .6, 0, 0]}>
      {[0, 1, 2].map(t => Array.from({ length: lite ? 5 : 8 }, (_, k) => (
        <SilkBolt key={t + '-' + k} pal={pals[(t + k) % pals.length]} h={.7} r={.13} rotation={[0, 0, Math.PI / 2]} position={[0, .6 + t * .5, -6.3 + k * 1.6]} />
      )))}
      {[0, 1, 2, 3].map(t => (
        <mesh key={t} position={[0, .32 + t * .5, 0]}><boxGeometry args={[.8, .04, 14]} /><meshStandardMaterial color="#593518" roughness={.5} /></mesh>
      ))}
    </group>
    <LookbookFrame url={photo('products/mustard-soft-silk/model')} position={[5.9, 3.1, 0]} rotation={[0, -Math.PI / 2, 0]} w={1.55} h={1.95} tint="#ad7016" />
    <GlassCounter palettes={[pal(4), pal(11), pal(9)]} position={[-2.85, 0, 2.3]} rotation={[0, .42, 0]} baseColor="#593518" velvetColor="#38190a" lite={lite} />
    <RangoliMedallion accent1="#d9a62e" accent2="#7a1230" r={1.85} position={[0, .032, 0]} />
    <Centerpiece i={zone.featured} onPick={onPick}>
      <mesh position={[0, .38, 0]}><cylinderGeometry args={[1.1, 1.0, .76, 40]} /><meshStandardMaterial color="#754927" roughness={.45} metalness={.15} /></mesh>
      <mesh position={[0, .77, 0]}><cylinderGeometry args={[1.14, 1.14, .04, 40]} /><meshStandardMaterial color={GOLD} metalness={1} roughness={.28} /></mesh>
      {[-.62, .62].map((x, k) => <SilkBolt key={k} pal={pals[k]} h={.5} r={.13} rotation={[Math.PI / 2, 0, 0]} position={[x, .93, .35]} />)}
      <group position={[0, .8, 0]}><DressForm pal={pal(4)} lite={lite} shadow={false} turntable={!lite} /></group>
    </Centerpiece>
    <instancedMesh ref={lamps} args={[null, null, n]}><sphereGeometry args={[1, 12, 10]} /><meshBasicMaterial color="#ffe09e" /></instancedMesh>
  </group>
}

// ---- 6. BRIDAL COLLECTION GALLERY (grand royal Indian mandap) -----------------------
function Bridal({ lite, onPick, zone }) {
  const petals = useRef(), n = lite ? 56 : 150
  useLayoutEffect(() => {
    const d = new THREE.Object3D()
    let s = 7
    const r = () => (s = (s * 9301 + 49297) % 233280) / 233280
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, rr = 1.85 + r() * 2.8
      d.position.set(Math.cos(a) * rr, .04, Math.sin(a) * rr)
      d.rotation.set(-Math.PI / 2, 0, r() * 6.28)
      d.scale.set(.055 + r() * .035, .085 + r() * .035, 1)
      d.updateMatrix()
      petals.current.setMatrixAt(i, d.matrix)
    }
    petals.current.instanceMatrix.needsUpdate = true
  }, [n])

  return <group>
    <Room zone={zone} runner="#7e1128" accent="#d9a62e" wall={zone.wall} wall2={zone.wall2} />
    {[-6, -2, 2, 6].map(k => [-4.9, 4.9].map(x => <Column key={k + '' + x} position={[x, 0, k]} color="#4d0d1d" />))}
    <ToranGarland span={9.4} sag={.78} lite={lite} position={[0, 4.85, 2.0]} />
    <ToranGarland span={9.4} sag={.78} lite={lite} position={[0, 4.85, -2.0]} />
    <Chandelier position={[0, 5.45, 0]} r={1.75} tiers={3} lite={lite} headroom={HALL.h - 5.45} />
    <LookbookFrame url={photo('collections/traditional-collections')} position={[-5.9, 2.75, 0]} rotation={[0, Math.PI / 2, 0]} w={1.7} h={2.1} tint="#681226" />
    <LookbookFrame url={photo('products/maroon-heritage-silk/model')} position={[5.9, 2.75, 0]} rotation={[0, -Math.PI / 2, 0]} w={1.7} h={2.1} tint="#681226" />
    <GlassCounter palettes={[pal(10), pal(1), pal(5)]} position={[-3.15, 0, 2.3]} rotation={[0, .4, 0]} baseColor="#450a18" velvetColor="#26050d" lite={lite} />
    <GlassCounter palettes={[pal(8), pal(0), pal(6)]} position={[3.15, 0, 2.3]} rotation={[0, -.4, 0]} baseColor="#450a18" velvetColor="#26050d" lite={lite} />
    <RangoliMedallion accent1="#8a142d" accent2="#d99a1e" r={2.55} position={[0, .032, 0]} />
    <BackdropArch w={3.2} h={3.9} position={[0, 0, -2.0]} accent="#520a1a" />
    {!lite && (
      <>
        <Centerpiece i={5} onPick={onPick} pos={[-2.6, 0, -2.8]}>
          <Plinth r={.52} h={.14} color="#360814" />
          <group position={[0, .14, 0]}><DressForm pal={pal(5)} lite={lite} /></group>
        </Centerpiece>
        <Centerpiece i={8} onPick={onPick} pos={[2.6, 0, -2.8]}>
          <Plinth r={.52} h={.14} color="#360814" />
          <group position={[0, .14, 0]}><DressForm pal={pal(8)} lite={lite} /></group>
        </Centerpiece>
      </>
    )}
    <Centerpiece i={zone.featured} onPick={onPick}>
      <mesh position={[0, .08, 0]}><cylinderGeometry args={[1.75, 1.8, .16, 48]} /><meshStandardMaterial color="#7a1228" roughness={.62} /></mesh>
      <mesh position={[0, .2, 0]}><cylinderGeometry args={[1.25, 1.3, .12, 48]} /><meshStandardMaterial color="#9c1b35" roughness={.52} /></mesh>
      <mesh position={[0, .165, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[1.76, .022, 8, 72]} /><meshStandardMaterial color={GOLD} metalness={1} roughness={.24} /></mesh>
      <mesh position={[0, .265, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[1.26, .016, 8, 72]} /><meshStandardMaterial color={GOLD} metalness={1} roughness={.24} /></mesh>
      <group position={[0, .26, 0]}><DressForm pal={pal(10)} lite={lite} turntable={!lite} /></group>
    </Centerpiece>
    <instancedMesh ref={petals} args={[null, null, n]}>
      <planeGeometry args={[1, 1]} />
      <meshStandardMaterial color="#e11d48" roughness={.6} side={THREE.DoubleSide} />
    </instancedMesh>
  </group>
}

const ZONE_VIEW = [Kanchipuram, Banarasi, Organza, Designer, SoftSilk, Bridal]
function Zone({ i, lite, onPick }) {
  const g = useRef(), zc = zoneCenter(i), C = ZONE_VIEW[i], range = lite ? 22 : 28
  // hysteresis: a zone appears at `range` but only disappears at range + 2, so it can't flicker on/off at the edge
  useFrame(({ camera }) => { if (g.current) g.current.visible = Math.abs(camera.position.z - zc) < (g.current.visible ? range + 2 : range) })
  return <group ref={g} position={[0, 0, zc]}><C lite={lite} onPick={onPick} zone={ZONES[i]} /></group>
}

function Follow({ children, offset = [0, 3, -10] }) {
  const g = useRef()
  useFrame(() => g.current?.position.set(live.pos.x, live.pos.y + offset[1] - 1.7, live.pos.z + offset[2]))
  return <group ref={g}>{children}</group>
}

function EndArch() {
  const geo = useShared('geo|endarch', () => new THREE.ShapeGeometry(archPath(1.15, 0, 2.4, 3.05, 4.98), 28))
  return <group position={[0, 0, HALL_END + .46]}>
    <mesh geometry={geo} renderOrder={RO.glow}><meshBasicMaterial color="#e5a94c" transparent opacity={.6} /></mesh>
    <mesh position={[0, 3, .01]} renderOrder={RO.fx}>
      <planeGeometry args={[4.2, 6.2]} />
      <meshBasicMaterial map={glowTex()} transparent opacity={.55} depthWrite={false} blending={THREE.AdditiveBlending} />
    </mesh>
  </group>
}

function FirstFrame() {
  const { get, gl, scene, camera } = useThree()
  const done = useRef(false)
  if (import.meta.env?.DEV) window.__showroom = get
  // Compile every shader program once, up front (all zones are still visible at mount). Otherwise each
  // zone's first appearance compiled its programs mid-scroll, which shows up as a frame-time spike.
  useEffect(() => {
    let off = false
    // async compile only where the browser can really compile in parallel; otherwise a plain compile (no warning)
    const run = gl.extensions?.has?.('KHR_parallel_shader_compile') ? gl.compileAsync(scene, camera) : Promise.resolve().then(() => gl.compile(scene, camera))
    run.catch(() => {}).finally(() => { if (!off) get().invalidate() })
    return () => { off = true }
  }, [gl, scene, camera, get])
  useFrame(() => { if (!done.current) { done.current = true; markSceneReady() } })
  return null
}

export default function Showroom({ tier = 'high', go = true, active = true, onPick, onLost }) {
  const lite = tier === 'lite', mid = tier === 'mid'
  return (
    <Canvas
      dpr={lite ? 1 : mid ? 1 : [1, 1.2]}
      frameloop="demand"
      camera={{ fov: 62, near: .35, far: 90, position: [0, 1.75, 7.2] }}
      gl={{ antialias: !lite, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene }) => {
        gl.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); onLost?.() })
        gl.toneMappingExposure = 1.18
        scene.background = new THREE.Color('#10342b')
        scene.fog = new THREE.Fog('#10342b', 20, lite ? 48 : 68)
      }}
    >
      <ClockDriver />
      <FirstFrame /><CameraRig go={go} /><LightRig lite={lite} />
      {/* Full rate while the camera moves; ~30 fps for ambient sway/turntables; nothing when idle-and-still. */}
      <FrameBudget active={active} fps={lite ? 24 : 30} mode={() => {
        if (live.busy || (live.ptr && (Math.abs(live.mx - live.ptr.x) > 2e-3 || Math.abs(live.my - live.ptr.y) > 2e-3)) || Math.abs(live.p - walk.p) > 4e-4) return 'full'
        return motionAllowed() ? 'ambient' : 'sleep'
      }} />
      <Environment resolution={lite ? 64 : mid ? 128 : 256} frames={1}>
        <Lightformer form="rect" intensity={2.6} color="#ffe8bc" position={[0, 6, -4]} scale={[4, 16, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.6} color="#ffdaa8" position={[-6, 3, 0]} scale={[16, 4, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.6} color="#ffdaa8" position={[6, 3, 0]} scale={[16, 4, 1]} rotation-y={-Math.PI / 2} />
        <Lightformer form="ring" intensity={1.4} color="#fff" position={[0, 4, 6]} scale={3} />
      </Environment>
      <Floor tier={tier} />
      <Foyer lite={lite} onPick={onPick} />
      <Partition z={8.4} wall="#e6d6b8" line="#b8904a" closed />
      {ZONES.map((z, i) => <Partition key={z.id} z={zoneStart(i)} wall={z.wall} line="#f0d494" toran={i === 0 || i === 1 || i === 5} lite={lite} />)}
      <Partition z={HALL_END} wall="#681226" line="#f0d494" closed />
      <EndArch />
      {ZONES.map((z, i) => <Zone key={z.id} i={i} lite={lite} onPick={onPick} />)}
      {!lite && <Follow offset={[0, 3.2, -10]}><Sparkles count={mid ? 20 : 36} scale={[10, 5, 24]} size={3} speed={.25} opacity={.72} color="#ffe6b0" /></Follow>}
    </Canvas>
  )
}
