import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'

// Drives a frameloop="demand" canvas at the rate the scene actually needs:
//   'full'    every display frame (camera moving, damping, intro)
//   'ambient' ~30 fps (cloth sway / turntables only)
//   'sleep'   no frames at all (nothing animating, or canvas off-screen)
// User interaction (OrbitControls 'change', R3F pointer events) invalidates on its own.
export function FrameBudget({ active = true, mode, fps = 30 }) {
  const invalidate = useThree(s => s.invalidate)
  const modeRef = useRef(mode); modeRef.current = mode
  useEffect(() => {
    if (!active) return
    let raf = 0, last = 0
    const loop = now => {
      raf = requestAnimationFrame(loop)
      const m = modeRef.current?.() ?? 'ambient'
      if (m === 'sleep') return
      if (m === 'full' || now - last >= 1000 / fps - 2) { last = now; invalidate() }
    }
    raf = requestAnimationFrame(loop)
    invalidate()
    return () => cancelAnimationFrame(raf)
  }, [active, fps, invalidate])
  return null
}
