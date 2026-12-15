import { Fragment, useState, useEffect } from 'react'
import { motion, useMotionValue, useSpring, useMotionTemplate, useReducedMotion } from 'framer-motion'
const ease = [.2, .7, .2, 1]

// Magnetic CTA: the child drifts toward the pointer.
export const Magnetic = ({ children, strength = .3 }) => {
  const x = useMotionValue(0), y = useMotionValue(0), sx = useSpring(x, { stiffness: 220, damping: 16 }), sy = useSpring(y, { stiffness: 220, damping: 16 })
  return <motion.span style={{ display: 'inline-block', x: sx, y: sy }}
    onPointerMove={e => { if (e.pointerType === 'touch') return; const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left - r.width / 2) * strength); y.set((e.clientY - r.top - r.height / 2) * strength) }}
    onPointerLeave={() => { x.set(0); y.set(0) }}>{children}</motion.span>
}

// 3D hover tilt with a moving highlight. Owned entirely by Framer Motion.
export const Tilt = ({ children, max = 8, className, glare = true, ...rest }) => {
  const reduce = useReducedMotion(), rx = useMotionValue(0), ry = useMotionValue(0), gx = useMotionValue(50), gy = useMotionValue(30)
  const sx = useSpring(rx, { stiffness: 180, damping: 18 }), sy = useSpring(ry, { stiffness: 180, damping: 18 })
  const bg = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgba(255,240,205,.28), transparent 55%)`
  return <motion.div className={className} {...rest} style={{ rotateX: sx, rotateY: sy, transformPerspective: 900, transformStyle: 'preserve-3d' }}
    onPointerMove={e => { if (reduce || e.pointerType === 'touch') return; const r = e.currentTarget.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height; ry.set((px - .5) * max); rx.set(-(py - .5) * max); gx.set(px * 100); gy.set(py * 100) }}
    onPointerLeave={() => { rx.set(0); ry.set(0) }}>
    {children}{glare && <motion.span className="glare" aria-hidden="true" style={{ backgroundImage: bg }} />}
  </motion.div>
}

// Staggered word reveal. `show` lets a parent hold the text back (e.g. until the loader exits); otherwise it reveals in view.
export const Words = ({ text, as: T = 'span', className, show, delay = 0, stagger = .05, once = true }) => {
  const words = text.split(' ')
  const anim = show === undefined ? { whileInView: 'in', viewport: { once, amount: 0.1 } } : { animate: show ? 'in' : 'out' }
  return <T className={className} aria-label={text}>
    <motion.span initial="out" {...anim} transition={{ staggerChildren: stagger, delayChildren: delay }} style={{ display: 'inline' }} aria-hidden="true">
      {words.map((w, k) => <Fragment key={k}><span className="wd"><motion.span style={{ display: 'inline-block' }} variants={{ out: { y: '112%' }, in: { y: 0 } }} transition={{ duration: .85, ease }}>{w}</motion.span></span>{k < words.length - 1 ? ' ' : ''}</Fragment>)}
    </motion.span>
  </T>
}

// Small burst when something is saved to the wishlist.
export const Burst = () => <span className="burst" aria-hidden="true">{Array.from({ length: 8 }, (_, k) => {
  const a = k / 8 * Math.PI * 2
  return <motion.i key={k} initial={{ x: 0, y: 0, scale: 1, opacity: 1 }} animate={{ x: Math.cos(a) * 26, y: Math.sin(a) * 26, scale: 0, opacity: 0 }} transition={{ duration: .6, ease: 'easeOut' }} />
})}</span>

export const useInView = (ref, margin = '200px') => {
  const [v, setV] = useState(false)
  useEffect(() => { const el = ref.current; if (!el) return; const io = new IntersectionObserver(([e]) => setV(e.isIntersecting), { rootMargin: margin }); io.observe(el); return () => io.disconnect() }, [ref, margin])
  return v
}
