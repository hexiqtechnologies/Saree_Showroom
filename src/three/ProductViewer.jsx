import { forwardRef, useImperativeHandle, useRef, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { DressForm, Plinth } from './SareeDrape'
import { ClockDriver, motionAllowed } from './clock'
import { FrameBudget } from './frameBudget'

const TARGET = [0, .82, 0]
const HOME = [0, 1.2, 3.85]
const SPIN_SPEED = 1.35
const ease = t => t * t * (3 - 2 * t)

// Rig fills `handle` (a plain object owned by the outer component) with imperative controls.
function Rig({ handle, pal, autoRotate, lite, sheer, onInteract, onSpinDone }) {
  const get = useThree(s => s.get); if (import.meta.env?.DEV) (window.__viewers ||= []).push(get)
  const cam = useThree(s => s.camera), gl = useThree(s => s.gl), invalidate = useThree(s => s.invalidate)
  const controls = useRef(), model = useRef()
  const st = useRef({ yaw: 0, yawT: 0, tween: null, spun: 0 })
  useEffect(() => { gl.domElement.style.touchAction = 'pan-y' }, [gl])

  // Camera moves (zoom buttons, reset) are eased instead of teleporting.
  const tweenTo = (p1, t1, dur = .5) => {
    const c = controls.current; if (!c) return
    st.current.tween = { t: 0, dur, p0: cam.position.clone(), t0: c.target.clone(), p1, t1 }
    invalidate()
  }
  useEffect(() => {
    handle.zoom = k => {
      const c = controls.current; if (!c) return
      onInteract?.()
      // compound on the in-flight move so rapid presses keep zooming instead of all aiming at one distance
      const tw = st.current.tween, tgt = tw ? tw.t1 : c.target, from = tw ? tw.p1 : cam.position
      const v = from.clone().sub(tgt)
      const d = Math.min(c.maxDistance, Math.max(c.minDistance, v.length() * k))
      tweenTo(tgt.clone().add(v.setLength(d)), tgt.clone(), .3)
    }
    handle.reset = () => { onInteract?.(); st.current.yawT = 0; tweenTo(new THREE.Vector3(...HOME), new THREE.Vector3(...TARGET), .6) }
    handle.rotate = d => { st.current.yawT += d; onInteract?.(); invalidate() }
  })
  useEffect(() => { st.current.spun = 0 }, [autoRotate])

  useFrame((_, dt) => {
    const s = st.current, c = controls.current
    dt = Math.min(dt, .05)
    if (model.current && s.yaw !== s.yawT) {
      s.yaw += (s.yawT - s.yaw) * (1 - Math.exp(-10 * dt))
      if (Math.abs(s.yawT - s.yaw) < 1e-3) s.yaw = s.yawT
      model.current.rotation.y = s.yaw
      invalidate()
    }
    if (s.tween && c) {
      const t = s.tween; t.t += dt
      const k = ease(Math.min(1, t.t / t.dur))
      cam.position.lerpVectors(t.p0, t.p1, k); c.target.lerpVectors(t.t0, t.t1, k); c.update()
      if (t.t >= t.dur) s.tween = null
      invalidate()
    }
    // Auto-rotate for ONE full turn, then rest: a model that spins forever keeps the GPU busy for nothing.
    if (autoRotate) {
      s.spun += dt * (Math.PI * 2 / 60) * SPIN_SPEED
      if (s.spun >= Math.PI * 2) onSpinDone?.()
    }
  })
  return <>
    <OrbitControls
      ref={controls}
      target={TARGET}
      enablePan={false}
      enableDamping
      dampingFactor={.08}
      minDistance={1.45}
      maxDistance={5.6}
      minPolarAngle={.65}
      maxPolarAngle={1.72}
      autoRotate={autoRotate}
      autoRotateSpeed={SPIN_SPEED}
      rotateSpeed={.8}
      zoomSpeed={.7}
      onStart={() => { st.current.tween = null; onInteract?.() }}
    />
    <group ref={model}><DressForm pal={pal} lite={lite} sheer={sheer} /></group>
  </>
}

const ProductViewer = forwardRef(function ProductViewer({ pal, lite, active = true, autoRotate = true, sheer = false, onInteract, onSpinDone }, ref) {
  const handle = useRef({})
  useImperativeHandle(ref, () => ({
    zoom: k => handle.current.zoom?.(k),
    reset: () => handle.current.reset?.(),
    rotate: d => handle.current.rotate?.(d),
  }), [])
  return (
    <Canvas
      dpr={lite ? 1 : [1, 1.75]}
      // 'demand' + FrameBudget: renders on interaction, at ~30 fps for cloth sway, not at all when off-screen
      frameloop="demand"
      camera={{ fov: 34, position: HOME, near: .1, far: 30 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => { gl.domElement.addEventListener('webglcontextlost', e => e.preventDefault()) }}
    >
      <ClockDriver />
      <FrameBudget active={active} fps={30} mode={() => (autoRotate || motionAllowed() ? 'ambient' : 'sleep')} />
      <ambientLight intensity={.4} />
      <spotLight position={[2.2, 4.3, 2.8]} angle={.5} penumbra={.82} intensity={85} color="#fff2dc" />
      <pointLight position={[-2.6, 1.7, -1.8]} intensity={12} color="#ffcf90" />
      <pointLight position={[2.2, .9, -2.2]} intensity={8} color="#f5e3c2" />
      <Environment resolution={lite ? 64 : 256} frames={1}>
        <Lightformer form="rect" intensity={2.1} color="#ffe6bd" position={[0, 4, 2]} scale={[8, 3, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.25} color="#fff" position={[-4, 1.5, 1]} scale={[3, 4, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.45} color="#ffd6a0" position={[4, 1, -2]} scale={[2, 5, 1]} rotation-y={-Math.PI / 2} />
      </Environment>
      <Plinth />
      <Rig handle={handle.current} pal={pal} autoRotate={autoRotate} lite={lite} sheer={sheer} onInteract={onInteract} onSpinDone={onSpinDone} />
    </Canvas>
  )
})
export default ProductViewer
