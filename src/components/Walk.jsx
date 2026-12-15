import { lazy, Suspense, useContext, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { Ctx } from '../store'
import { P, inr, slug } from '../data'
import { Saree } from './ui'
import { Magnetic, Words, useInView } from './motion'
import ThreeBoundary from './ThreeBoundary'
import { CHAPTERS, ZONES, progressOfChapter } from '../three/zones'
import { setWalkProgress, useChapter } from '../three/walkStore'
import { useCapabilities, set3D, tier } from '../three/capabilities'
gsap.registerPlugin(ScrollTrigger, useGSAP)
const Showroom = lazy(() => import('../three/Showroom'))
export const preloadShowroom = () => import('../three/Showroom')
const ease = [.2, .7, .2, 1]

const cardV = { h: { opacity: 0 }, s: { opacity: 1, transition: { staggerChildren: .09, delayChildren: .1 } }, x: { opacity: 0, transition: { duration: .25 } } }
const itemV = { h: { opacity: 0, y: 24 }, s: { opacity: 1, y: 0, transition: { duration: .8, ease } } }

function Overlay({ goChapter, show }) {
  const c = useChapter(), ch = CHAPTERS[c], { setQv, add } = useContext(Ctx), p = ch.featured !== undefined ? P[ch.featured] : null
  return <div className="walk-ui">
    <AnimatePresence mode="wait">
      {show && <motion.div key={c} className="walk-card" variants={cardV} initial="h" animate="s" exit="x">
        <motion.span variants={itemV} className="walk-tag">{c === 0 ? 'Grand Atrium' : `Gallery ${c} of ${ZONES.length}`}</motion.span>
        <h2 className="walk-title"><Words text={ch.title} show delay={.1} /></h2>
        <motion.p variants={itemV}>{ch.copy}</motion.p>
        <motion.div variants={itemV} className="row2">
          <Magnetic><Link className="btn on" to={ch.cta.to}>{ch.cta.label}</Link></Magnetic>
          {p && <button className="btn" onClick={() => setQv(ch.featured)}>Quick view</button>}
        </motion.div>
        {p && <motion.div variants={itemV} className="walk-pick"><span>{p[0]}</span><b>{inr(p[2])}</b><button onClick={() => add(ch.featured, true)} aria-label={`Add ${p[0]} to bag`}>Add to bag</button></motion.div>}
      </motion.div>}
    </AnimatePresence>
    <div className="walk-rail" role="navigation" aria-label="Showroom galleries">
      {CHAPTERS.map((x, k) => <button key={x.id} onClick={() => goChapter(k)} aria-label={x.name} aria-current={k === c ? 'step' : undefined} className={k === c ? 'on' : ''}><span>{x.name}</span><i /></button>)}
    </div>
    <div className={'walk-cue' + (c ? ' gone' : '')} aria-hidden="true"><i />Scroll to walk deeper</div>
    <button className="walk-mode" onClick={() => set3D(false)}>Switch to campaign view</button>
    <div className="sr-only" role="status" aria-live="polite">{ch.name}</div>
  </div>
}

function Stage({ go, locked }) {
  const wrap = useRef(), inView = useInView(wrap, '0px'), { setQv } = useContext(Ctx), [shown, setShown] = useState(false), [lost, setLost] = useState(false)
  if (lost) throw new Error('WebGL context lost')
  useEffect(() => { setShown(go) }, [go])
  useGSAP(() => {
    const st = ScrollTrigger.create({ trigger: wrap.current, start: 'top top', end: 'bottom bottom', onUpdate: s => setWalkProgress(s.progress) })
    return () => { st.kill(); setWalkProgress(0) }
  }, { scope: wrap })
  const goChapter = k => {
    const y = wrap.current.offsetTop + progressOfChapter(k) * (wrap.current.offsetHeight - innerHeight)
    window.__lenis ? window.__lenis.scrollTo(y, { duration: .95 }) : window.scrollTo({ top: y })
  }
  return <section ref={wrap} className="walk" id="hero" aria-label="Virtual saree showroom">
    <h1 className="sr-only">Virtual saree showroom: six galleries of handwoven sarees</h1>
    <div className="walk-stick">
      <div className="walk-canvas"><Suspense fallback={<div className="walk-skel" aria-hidden="true" />}>
        <Showroom tier={tier()} go={go} active={inView && !locked} onPick={setQv} onLost={() => setLost(true)} />
      </Suspense></div>
      <div className="walk-shade" aria-hidden="true" />
      <Overlay goChapter={goChapter} show={shown} />
    </div>
  </section>
}

// High-quality campaign hero fallback: displays full-bleed campaign photography + six gallery arches
export function ShowroomFallback({ go = true }) {
  const caps = useCapabilities(), [slide, setSlide] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setSlide(s => (s + 1) % 3), 5500)
    return () => clearInterval(id)
  }, [])
  return <section className="fb" id="hero" aria-label="Showroom galleries">
    <div className="fb-bg" aria-hidden="true">
      <AnimatePresence mode="wait">
        <motion.div key={slide} style={{ position: 'absolute', inset: 0 }} initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: .48, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.2, ease }}>
          <Saree p={['#073A31', '#052620']} base={`hero/slide-${slide + 1}`} eager />
        </motion.div>
      </AnimatePresence>
    </div>
    <div className="fb-arch" aria-hidden="true"><i /><i /><i /></div>
    <div className="fb-text">
      <span className="walk-tag" style={{ marginBottom: '.8rem' }}>Handwoven Silk, Zari &amp; Organza</span>
      <h1><Words text="Walk into the showroom" show={go} /></h1>
      <p>Six galleries of handwoven silk, zari and organza, from temple borders to bridal brocade.</p>
      <div className="row2"><Magnetic><Link className="btn on" to="/shop">Browse all sarees</Link></Magnetic>
        {caps.webgl && !caps.preferred && <button className="btn" onClick={() => set3D(true)}>Enter the 3D showroom</button>}</div>
    </div>
    <ul className="fb-zones">{ZONES.map(z => (
      <li key={z.id}>
        <Link to={'/shop?cat=' + encodeURIComponent(z.cat)} style={{ '--z1': z.wall, '--z2': z.wall2 }}>
          <span className="fb-zimg" aria-hidden="true"><Saree p={[z.wall, z.wall2]} base={'collections/' + slug(z.cat)} /></span>
          <span>{z.name}</span>
        </Link>
      </li>
    ))}</ul>
  </section>
}

export default function WalkHero({ go, locked }) {
  const caps = useCapabilities()
  if (!caps.walk) return <ShowroomFallback go={go} />
  return <ThreeBoundary fallback={<ShowroomFallback go={go} />}><Stage go={go} locked={locked} /></ThreeBoundary>
}
