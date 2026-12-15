import { lazy, Suspense, useCallback, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import ThreeBoundary from './ThreeBoundary'
import { useInView } from './motion'
import { useCapabilities } from '../three/capabilities'
const ProductViewer = lazy(() => import('../three/ProductViewer'))
export const preloadViewer = () => import('../three/ProductViewer')

const Unavailable = ({ pal }) => <div className="v3d-off" style={{ background: `linear-gradient(135deg,${pal[0]},${pal[1]})` }}><p>The 3D view is not available on this device. Photographs are shown instead.</p></div>

// Interactive 360° saree viewer: drag/touch to rotate, pinch or buttons to zoom, arrow keys when focused.
export default function Viewer3D({ pal, name, className = '', sheer = false }) {
  const caps = useCapabilities(), reduce = useReducedMotion(), box = useRef(), api = useRef(), vis = useInView(box, '100px')
  const [spin, setSpin] = useState(!reduce)
  // Mount the canvas the first time it scrolls into view and KEEP it: unmounting on scroll-out destroyed the
  // WebGL context and rebuilt every texture on scroll-back (and churns the browser's ~16-context budget).
  // While off-screen it simply stops rendering (active=false).
  const [armed, setArmed] = useState(false)
  if (vis && !armed) setArmed(true)
  const stopSpin = useCallback(() => setSpin(false), [])
  if (!caps.viewer) return <Unavailable pal={pal} />
  const key = e => {
    const m = { ArrowLeft: () => api.current?.rotate(-.35), ArrowRight: () => api.current?.rotate(.35), '+': () => api.current?.zoom(.85), '=': () => api.current?.zoom(.85), '-': () => api.current?.zoom(1.18), 0: () => api.current?.reset() }[e.key]
    if (m) { e.preventDefault(); m() }
  }
  return <div ref={box} className={'v3d ' + className} tabIndex={0} role="group" onKeyDown={key} style={{ '--v1': pal[0], '--v2': pal[1] }}
    aria-label={`${name}: interactive 360 degree view. Arrow keys rotate, plus and minus zoom, zero resets.`}>
    <div className="v3d-cv"><ThreeBoundary fallback={<Unavailable pal={pal} />}>
      <Suspense fallback={<div className="v3d-load" role="status">Loading 3D view</div>}>
        {armed && <ProductViewer ref={api} pal={pal} lite={caps.tier === 'lite'} active={vis} autoRotate={spin && vis} sheer={sheer} onInteract={stopSpin} onSpinDone={stopSpin} />}
      </Suspense>
    </ThreeBoundary></div>
    <div className="v3d-bar">
      <button onClick={() => setSpin(s => !s)} aria-pressed={spin}>{spin ? 'Pause rotation' : 'Rotate'}</button>
      <button onClick={() => api.current?.zoom(.82)} aria-label="Zoom in">+</button>
      <button onClick={() => api.current?.zoom(1.2)} aria-label="Zoom out">−</button>
      <button onClick={() => api.current?.reset()}>Reset</button>
    </div>
    <p className="v3d-hint" aria-hidden="true">Drag to turn. Pinch or use + and − to zoom.</p>
  </div>
}
