import { useFrame } from '@react-three/fiber'

// ONE animation clock for every canvas on the page.
//
// Before: each <Canvas> wrote its own `state.clock.elapsedTime` into the shared `clothTime` uniform.
// Those clocks start at different moments and R3F zeroes them whenever `frameloop` toggles, so with two
// canvases alive (or after any pause/resume) the cloth time jumped backwards and forwards.
//
// Now: time is accumulated from real elapsed milliseconds. It only ever moves forward, a single frame can
// never advance it by more than MAX_STEP (so a paused canvas / hidden tab can't cause a leap), and any
// number of canvases may call tickClock() in the same frame, because each call only adds the time elapsed
// since the previous call by anyone.
export const clothTime = { value: 0 }
// Sway amplitude uniform: 0 freezes cloth (prefers-reduced-motion), 1 is full motion.
export const clothAmp = { value: 1 }

const MAX_STEP = 0.1
let last = 0
export function tickClock(now = performance.now()) {
  if (last === 0) { last = now; return clothTime.value }
  const dt = (now - last) / 1000
  if (dt <= 0) return clothTime.value
  last = now
  clothTime.value += dt > MAX_STEP ? MAX_STEP : dt
  return clothTime.value
}

if (typeof matchMedia === 'function') {
  const mq = matchMedia('(prefers-reduced-motion: reduce)')
  const apply = () => { clothAmp.value = mq.matches ? 0 : 1 }
  apply()
  mq.addEventListener?.('change', apply)
}
export const motionAllowed = () => clothAmp.value > 0

// Mount once per <Canvas>. Runs before every other frame callback so the whole scene sees one time value.
export function ClockDriver() {
  useFrame(() => { tickClock() }, -100)
  return null
}
