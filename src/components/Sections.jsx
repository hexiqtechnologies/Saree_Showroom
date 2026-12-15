import { useState, useEffect, useContext, useRef, lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence, useMotionValue, useSpring } from 'framer-motion'
import { Ctx } from '../store'
import { BRAND } from '../brand'
import { C, P, SH, inr, slug } from '../data'
import { hasImage } from '../images'
import { Saree } from './ui'
import { Magnetic, Words } from './motion'
const Viewer3D = lazy(() => import('./Viewer3D'))
import { useCapabilities } from '../three/capabilities'

// Loader: progress eases toward 94% over ~2s and completes when the app reports it is ready.
export const Loader = ({ ready }) => {
  const [n, setN] = useState(0), rdy = useRef(ready); rdy.current = ready
  useEffect(() => {
    const t0 = performance.now(); let r
    const f = t => { const k = Math.min(1, (t - t0) / 2000), v = rdy.current ? 100 : Math.round(94 * (1 - Math.pow(1 - k, 2))); setN(p => Math.max(p, v)); r = requestAnimationFrame(f) }
    r = requestAnimationFrame(f); return () => cancelAnimationFrame(r)
  }, [])
  return <div className="load-in" role="status" aria-label="Loading">
    <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" style={{ width: 96, height: 96 }} aria-hidden="true">
      {[0, 10, 20].map((x, k) => <motion.path key={k} d={`M${10 + x} 6c8 7 8 15 0 22s-8 8 0 6`} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: k * .25, duration: 1.4, ease: 'easeInOut' }} />)}
    </svg>
    <motion.div className="serif load-name" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .5, duration: .8 }}>{BRAND.name}</motion.div>
    <div className="load-bar" aria-hidden="true"><motion.i style={{ scaleX: n / 100 }} /></div>
    <div className="serif load-n" aria-hidden="true">{n}%</div>
  </div>
}

export const Showcase = ({ k, setK }) => {
  const { add } = useContext(Ctx), caps = useCapabilities(), [w, setW] = useState(0), [view3d, setView3d] = useState(true)
  const it = SH[k], p = P[it.i]
  useEffect(() => setW(0), [k])
  const pal = it.ways[w][1], variantBase = `products/${slug(p[0])}/colour-${slug(it.ways[w][0])}`
  const show3d = caps.viewer && view3d
  return <section className="sx" id="sx" aria-label="Colourway showcase">
    <div className="sw" role="radiogroup" aria-label="Choose a colourway">{it.ways.map((x, j) => <button key={j} role="radio" aria-checked={j === w} aria-label={x[0]} className={j === w ? 'on' : ''} onClick={() => setW(j)} style={{ background: `linear-gradient(135deg,${x[1][0]},${x[1][1]})` }} />)}</div>
    <div className="sxc">
      {caps.viewer && (
        <div className="sxc-mode" role="group" aria-label="Showcase mode">
          <button aria-pressed={!view3d} onClick={() => setView3d(false)}>{hasImage(variantBase) ? 'Photo' : 'Weave'}</button>
          <button aria-pressed={view3d} onClick={() => setView3d(true)}>360°</button>
        </div>
      )}
      {show3d
        ? <Suspense fallback={<div className="v3d v3d-sx"><div className="v3d-load" role="status">Loading 3D view</div></div>}><Viewer3D pal={pal} name={`${p[0]} in ${it.ways[w][0]}`} sheer={p[4] === 'Organza Sarees'} className="v3d-sx" /></Suspense>
        : <AnimatePresence mode="wait"><motion.div key={k + '-' + w} style={{ position: 'absolute', inset: 0 }} initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: .45 }}><Saree p={pal} base={variantBase} alt={`${p[0]} in ${it.ways[w][0]}`} /></motion.div></AnimatePresence>}
    </div>
    <div className="sxt"><span className="sm" style={{ color: 'var(--gold)' }}>Saree of the season</span>
      <AnimatePresence mode="wait"><motion.div key={k} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .4 }}><h2 style={{ margin: '1rem 0 .5rem' }}>{p[0]}</h2><p style={{ color: 'var(--gold)' }}>{it.ways[w][0]}</p><p style={{ margin: '1rem 0', maxWidth: '44ch', opacity: .85 }}>{p[5]}</p><p className="serif" style={{ fontSize: '2rem', marginBottom: '1.5rem' }}>{inr(p[2])}</p></motion.div></AnimatePresence>
      <div className="row2"><Magnetic><button className="btn on" onClick={() => add(it.i, false, it.ways[w][0])}>Add to bag</button></Magnetic><Link className="btn" to={'/product/' + it.i}>View details</Link></div>
      <div className="row2" style={{ marginTop: '2rem' }} role="group" aria-label="Choose a saree">{SH.map((s, j) => <button key={j} className={'btn' + (j === k ? ' on' : '')} style={{ padding: '.5rem 1rem' }} onClick={() => setK(j)} aria-pressed={j === k} aria-label={'Show ' + P[s.i][0]}>{P[s.i][0]}</button>)}</div></div></section>
}

const HT = [['The wedding edit', [['Temple borders', 'Gold zari borders stepped like a gopuram.', C[0][1]], ['Bridal brocade', 'Kalga and jaal motifs, set by hand over weeks.', C[1][1]], ['The pallu', 'The most densely woven part of any saree.', C[3][1]]]],
['Heritage weaves', [['Kanchipuram', 'Silk and zari joined with a signature interlocked border.', C[5][1]], ['Varanasi', 'Katan silk and brocade from the ghats of the Ganga.', C[1][1]], ['Organza', 'Weightless, sheer and embroidered by hand.', C[2][1]]]],
['Festive drapes', [['Mustard days', 'Soft silk in sun-warm tones for daytime rituals.', C[4][1]], ['Rose evenings', 'Tissue with a quiet shimmer for the evening.', ['#c98a8a', '#8a4a55', '#f0d79a']], ['Midnight', 'Deep indigo and gold for late celebrations.', C[3][1]]]]]

export const Heritage = () => {
  const [t, setT] = useState(0), [a, setA] = useState(0)
  return <section className="sec hr"><h2 className="h2"><Words text="Our heritage, in threads" /></h2>
    <div className="hrt" role="tablist">{HT.map((x, k) => <button key={k} role="tab" aria-selected={k === t} className={k === t ? 'on' : ''} onClick={() => { setT(k); setA(0) }}>{x[0]}</button>)}</div>
    <AnimatePresence mode="wait"><motion.div key={t} className="hrp" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .35 }}>{HT[t][1].map((s, j) => <div key={j} tabIndex={0} className={j === a ? 'on' : ''} onMouseEnter={() => setA(j)} onFocus={() => setA(j)} onClick={() => setA(j)}><Saree p={s[2]} base={`heritage/${t + 1}-${j + 1}`} alt={s[0]} /><div className="tx2"><h3>{s[0]}</h3><p>{s[1]}</p></div></div>)}</motion.div></AnimatePresence></section>
}

export const Archive = () => <section className="sec" style={{ paddingBottom: '4rem' }}><h2 className="h2" style={{ textAlign: 'center' }}><Words text="The silk archive" /></h2><p style={{ textAlign: 'center', marginTop: '1rem', opacity: .82 }}>Weaves, drapes and zari motifs from our twelve signature editions.</p>
  <div className="mq" aria-hidden="true"><div>{[...P, ...P].map((p, k) => <i key={k}><Saree p={p[1]} base={`products/${slug(p[0])}/model`} /><span>{p[0]}</span></i>)}</div></div></section>

export const Cursor = () => null

export const Trends = () => <section className="sec tr"><span className="sm" style={{ color: 'var(--gold)' }}>This season</span><h2 className="h2" style={{ marginTop: '.6rem' }}><Words text="Latest trends" /></h2>
  <div className="trg"><div data-sp="-10"><div className="trf"><div className="trf-im"><Saree p={['#c98a8a', '#8a4a55', '#f0d79a']} base="products/rose-tissue-zari/fabric" alt="Rose tissue zari silk weave" /></div><h3 className="serif">Metallic sheen, reimagined</h3><p>Tissue silks that catch the light with every step.</p></div></div>
    <div data-sp="6"><div className="trc"><Saree p={C[3][1]} base="editorial/trends-centre" alt="Designer saree in indigo and gold" /></div></div>
    <div data-sp="12"><div className="trf"><div className="trf-im"><Saree p={C[5][1]} base="products/emerald-tissue-silk/pallu" alt="Emerald tissue silk pallu weave" /></div><h3 className="serif">Deconstructed motifs</h3><p>Traditional jaal, drawn larger and spaced with intent.</p><Link className="btn" to="/shop" style={{ marginTop: '1rem' }}>Shop the edit</Link></div></div></div></section>
