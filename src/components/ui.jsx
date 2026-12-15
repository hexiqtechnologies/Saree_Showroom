import { memo, useState, useEffect, useRef, lazy, Suspense } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import { inr, P, slug } from '../data'
import { hasImage, hasWebp, imageUrl, webpUrl } from '../images'
import IndianSareeArt from './IndianSareeArt'
import { Tilt, Burst } from './motion'
import { useCapabilities } from '../three/capabilities'
const Viewer3D = lazy(() => import('./Viewer3D'))
const ease = [.2, .7, .2, 1]

// Neutral mark (three pleats). Swap for the real logo once the brand is decided.
export const Logo = ({ style }) => <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" style={style} aria-hidden="true"><path d="M10 6c8 7 8 15 0 22s-8 8 0 6M20 6c8 7 8 15 0 22s-8 8 0 6M30 6c8 7 8 15 0 22s-8 8 0 6" /></svg>

// Photo slot. Serves WebP with JPEG fallback when present, and bespoke Indian Traditional saree artwork otherwise (zero 404s).
export const Saree = ({ p, base, alt = '', style, eager }) => {
  const imgRef = useRef(), [ok, setOk] = useState(false), has = base && hasImage(base), webp = has && hasWebp(base)
  useEffect(() => {
    setOk(false)
    if (has && imgRef.current?.complete && imgRef.current.naturalWidth > 0) setOk(true)
  }, [base, has])
  return <div className="ph" style={{ height: '100%', background: `linear-gradient(135deg,${p[0]},${p[1]})`, ...style }}>
    {!ok && <IndianSareeArt pal={p} base={base || ''} />}
    {has && (
      <picture style={{ position: 'absolute', inset: 0, display: 'block', zIndex: 1 }}>
        {webp && <source srcSet={webpUrl(base)} type="image/webp" />}
        <img
          ref={imgRef}
          src={imageUrl(base)}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setOk(true)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: ok ? 1 : 0,
            transition: 'opacity .65s cubic-bezier(.2,.7,.2,1)',
          }}
        />
      </picture>
    )}
  </div>
}

const Heart = () => <svg viewBox="0 0 24 24" fill="currentColor" style={{ width: 18, height: 18 }} aria-hidden="true"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" /></svg>
export const WishButton = ({ wished, onClick, name, className = 'wl' }) => <motion.button className={className + (wished ? ' on' : '')} whileHover={{ scale: 1.12 }} whileTap={{ scale: .8 }} onClick={onClick} aria-pressed={wished} aria-label={`${wished ? 'Remove' : 'Add'} ${name} ${wished ? 'from' : 'to'} wishlist`}>
  <motion.span key={String(wished)} initial={{ scale: wished ? .4 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 12 }} style={{ display: 'grid' }}><Heart /></motion.span>{wished && <Burst />}
</motion.button>

export const Card = memo(({ i, wished, onWish, onQuick, onAdd }) => {
  const p = P[i]
  const off = p[3] ? Math.round((1 - p[2] / p[3]) * 100) : 0
  return <article className="pc">
    <div className="fig">
      <Link className="im" to={'/product/' + i} aria-label={p[0]}>
        <Saree p={p[1]} base={'products/' + slug(p[0]) + '/front'} alt={p[0]} />
      </Link>
      {off > 0 && <span className="pc-badge">{off}% off</span>}
      <WishButton wished={wished} onClick={() => onWish(i)} name={p[0]} />
      <div className="act">
        <button onClick={() => onQuick(i)}>Quick view</button>
        <button onClick={() => onAdd(i, true)}>Add to bag</button>
      </div>
    </div>
    <div className="pc-cat">{p[4]}</div>
    <h3><Link to={'/product/' + i}>{p[0]}</Link></h3>
    <div className="pr">{inr(p[2])}{p[3] ? <s>{inr(p[3])}</s> : null}</div>
  </article>
})

const Veil = ({ onClose }) => <motion.div className="ov on" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
export const useDialog = ref => {
  useEffect(() => {
    const el = ref.current, prev = document.activeElement, q = () => [...el.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,[tabindex="0"]')], t = setTimeout(() => (q()[0] || el).focus(), 60)
    const k = e => { if (e.key !== 'Tab') return; const f = q(); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() } }
    el.addEventListener('keydown', k); return () => { clearTimeout(t); el.removeEventListener('keydown', k); prev?.focus?.() }
  }, [])
}

export const Drawer = ({ mode, bag, wl, onClose, onAdd, onDec, onCheckout }) => {
  const ref = useRef(), isBag = mode === 'bag', rows = isBag ? bag : [...wl].map(i => ({ i })), total = bag.reduce((s, x) => s + P[x.i][2] * x.q, 0)
  useDialog(ref)
  return <><Veil onClose={onClose} />
    <motion.aside ref={ref} tabIndex={-1} aria-modal="true" className="drawer on" role="dialog" aria-label={isBag ? 'Shopping bag' : 'Wishlist'} initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: .6, ease }}>
      <header><h3>{isBag ? 'Your bag' : 'Wishlist'}</h3><button onClick={onClose} aria-label="Close">✕</button></header>
      <div className="items"><AnimatePresence initial={false}>{rows.length ? rows.map(x => { const p = P[x.i]; return <motion.div layout initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: .35, ease }} className="it" key={x.i + '|' + (x.c || '')}>
        <div className="th"><Saree p={p[1]} base={'products/' + slug(p[0]) + '/front'} alt={p[0]} /></div><div><b className="serif" style={{ fontSize: '1.3rem' }}>{p[0]}</b>{x.c && <div className="sm">{x.c}</div>}<div>{inr(p[2] * (x.q || 1))}</div>
          <div className="qty">{isBag ? <><button onClick={() => onDec(x.i, x.c || '')} aria-label="Decrease quantity">−</button><motion.span key={x.q} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>{x.q}</motion.span><button onClick={() => onAdd(x.i, true, x.c || '')} aria-label="Increase quantity">+</button></> : <button style={{ width: 'auto', padding: '0 .8rem' }} onClick={() => onAdd(x.i)}>Move to bag</button>}</div></div></motion.div> }) : <motion.p key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{isBag ? 'Your bag is empty. Add a saree to begin.' : 'Your wishlist is empty. Tap the heart on any saree to save it.'}</motion.p>}</AnimatePresence></div>
      {isBag && bag.length > 0 && <div><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.2rem', marginBottom: '1rem' }}><span>Total</span><b>{inr(total)}</b></div>
        <button className="btn on" style={{ width: '100%' }} onClick={onCheckout}>Checkout</button></div>}
    </motion.aside></>
}

export const QuickView = ({ i, onClose, onAdd }) => {
  const p = P[i], ref = useRef(); useDialog(ref)
  return <><Veil onClose={onClose} />
    <div className="modal on" onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={p[0]} initial={{ opacity: 0, y: 30, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30, scale: .97 }} transition={{ duration: .5, ease }}>
        <div className="qi"><Gallery p={p} /></div>
        <div className="q"><button className="x" onClick={onClose} aria-label="Close">✕</button><span className="sm">{p[4]}</span><h3 style={{ margin: '.6rem 0 1rem' }}>{p[0]}</h3><p>{p[5]}</p><p className="sm" style={{ opacity: .7, marginTop: '.8rem' }}>Sample product for demonstration. Details and prices are placeholders.</p>
          <p style={{ margin: '1.2rem 0', fontSize: '1.4rem' }}>{inr(p[2])}{p[3] ? <s style={{ opacity: .5, marginLeft: '.6rem' }}>{inr(p[3])}</s> : null}</p>
          <div className="row2"><button className="btn on" onClick={() => onAdd(i)}>Add to bag</button><Link className="btn" to={'/product/' + i} onClick={onClose}>Full details</Link></div></div>
      </motion.div></div></>
}

export const Menu = ({ links, NL, onClose }) => {
  const ref = useRef(); useDialog(ref)
  return <motion.div ref={ref} role="dialog" aria-modal="true" aria-label="Menu" tabIndex={-1} className="menu" initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: .7, ease }}>
    <button onClick={onClose} aria-label="Close menu">✕</button>{links.map(([t, h], k) => <motion.div key={t} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: .25 + k * .07, duration: .6, ease }}><NL h={h}>{t}</NL></motion.div>)}</motion.div>
}

const VIEWS = [['Front', 'front'], ['Back', 'back'], ['Pallu', 'pallu'], ['Border', 'border'], ['Fabric', 'fabric'], ['Model', 'model']]
const dark = h => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * .42).toString(16).padStart(2, '0')).join('')

export const Gallery = ({ p, shade, variantBase }) => {
  const caps = useCapabilities(), [mode, setMode] = useState('photo'), [v, setV] = useState(0), [z, setZ] = useState(null), base = 'products/' + slug(p[0]) + '/'
  const mv = e => { const r = e.currentTarget.getBoundingClientRect(); setZ({ x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 }) }
  const key = e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const n = (v + d + 6) % 6; setV(n); setZ(null); e.currentTarget.querySelectorAll('button')[n].focus() } }
  const activeBase = v === 0 && variantBase && hasImage(variantBase) ? variantBase : base + VIEWS[v][1]
  return <div className="galw">
    {caps.viewer && <div className="gmode" role="group" aria-label="Viewing mode"><button aria-pressed={mode === 'photo'} onClick={() => setMode('photo')}>Photographs</button><button aria-pressed={mode === '3d'} onClick={() => setMode('3d')}>360° view</button></div>}
    {mode === '3d' && caps.viewer
      ? <Suspense fallback={<div className="v3d"><div className="v3d-load" role="status">Loading 3D view</div></div>}><Viewer3D pal={shade ? [shade, dark(shade), p[1][2]] : p[1]} name={p[0]} sheer={p[4] === 'Organza Sarees'} className="v3d-pd" /></Suspense>
      : <div className="gal"><div className="tbn" role="tablist" aria-label="Product views" onKeyDown={key}>{VIEWS.map((x, k) => <button key={x[0]} role="tab" aria-selected={k === v} tabIndex={k === v ? 0 : -1} className={k === v ? 'on' : ''} onClick={() => { setV(k); setZ(null) }} aria-label={x[0] + ' view'}><Saree p={p[1]} base={k === 0 && variantBase && hasImage(variantBase) ? variantBase : base + x[1]} /></button>)}</div>
        <div className="main" onMouseMove={mv} onMouseLeave={() => setZ(null)} onClick={e => z ? setZ(null) : mv(e)}>
          <AnimatePresence mode="wait"><motion.div key={activeBase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .35 }}><Saree p={p[1]} base={activeBase} alt={`${p[0]}, ${VIEWS[v][0]} view`} eager style={z ? { transform: 'scale(2.2)', transformOrigin: `${z.x}% ${z.y}%` } : undefined} /></motion.div></AnimatePresence>
          <span className="view-pill">{VIEWS[v][0]}</span>
          <button className="zb" onMouseMove={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); setZ(z ? null : { x: 50, y: 50 }) }} aria-pressed={!!z}>{z ? 'Zoom out' : 'Zoom'}</button></div></div>}
  </div>
}
