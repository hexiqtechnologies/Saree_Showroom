import { memo, useRef, useState, useEffect, useContext } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { Ctx } from '../store'
import { BRAND } from '../brand'
import { C, P, slug } from '../data'
import { Saree, Card } from '../components/ui'
import { Showcase, Heritage, Archive, Trends } from '../components/Sections'
import { Words } from '../components/motion'
import WalkHero from '../components/Walk'
gsap.registerPlugin(ScrollTrigger, useGSAP)
const A = { imm: ['#0b6b4f', '#03201a', '#e6c77f'], imm2: ['#d9a62e', '#9a6a12', '#7a1230'] }
const INTRO = 'Every great saree begins on a loom, where weavers pass gold thread through silk by hand. A single piece can take weeks. We believe that patience is the true luxury.'
const BEST = [1, 0, 6, 5, 7, 3], ALL = P.map((_, i) => i).slice(0, 8)
const ease = [.2, .7, .2, 1]
const rise = { initial: { opacity: 0, y: 40 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-10% 0px' }, transition: { duration: 1, ease } }

function Home() {
  const root = useRef(), { wl, wish, setQv, add, ready, locked } = useContext(Ctx), [mail, setMail] = useState(''), [mm, setMm] = useState(''), [sk, setSk] = useState(0)
  const subscribe = e => { e.preventDefault(); const ok = /^\S+@\S+\.\S+$/.test(mail.trim()); setMm(ok ? 'Thank you. Your first edit arrives soon.' : 'Enter a valid email address.'); if (ok) setMail('') }
  // GSAP: scroll-linked work only (GPU-friendly opacity/transform reveals, pinned sections, horizontal gallery).
  useGSAP(() => {
    const m = gsap.matchMedia()
    m.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo('#words span', { opacity: .48 }, { opacity: 1, stagger: .06, ease: 'none', scrollTrigger: { trigger: '#words', start: 'top 88%', end: 'top 48%', scrub: true } })
      gsap.from('.i1,.i2,.story .a', { y: 32, opacity: 0, duration: .85, stagger: .1, ease: 'power3.out', scrollTrigger: { trigger: '.intro', start: 'top 86%' } })
      gsap.from('.col', { y: 32, opacity: 0, duration: .85, stagger: .07, ease: 'power3.out', scrollTrigger: { trigger: '#cols', start: 'top 86%' } })
      gsap.from('.camp-card', { y: 30, opacity: 0, duration: .8, stagger: .08, ease: 'power3.out', scrollTrigger: { trigger: '.campaign', start: 'top 88%' } })
      gsap.from('#feat .pc', { y: 36, opacity: 0, duration: .8, stagger: .05, ease: 'power3.out', scrollTrigger: { trigger: '#feat', start: 'top 86%' } })
    })
    m.add('(prefers-reduced-motion: no-preference) and (min-width: 900px)', () => {
      const tk = root.current.querySelector('#trk'), d = () => tk.scrollWidth - innerWidth
      const w = root.current.querySelector('#bestw'), set = () => w.style.setProperty('--dx', d() + 'px'); set(); ScrollTrigger.addEventListener('refreshInit', set)
      gsap.to(tk, { x: () => -d(), ease: 'none', scrollTrigger: { trigger: w, start: 'top top', end: 'bottom bottom', scrub: 1, invalidateOnRefresh: true } })
      ScrollTrigger.create({ trigger: '#sxw', start: 'top top', end: 'bottom bottom', onUpdate: s => setSk(Math.min(2, Math.floor(s.progress * 3))) })
      return () => ScrollTrigger.removeEventListener('refreshInit', set)
    })
    m.add('(prefers-reduced-motion: no-preference) and (min-width: 900px)', () => { gsap.timeline({ scrollTrigger: { trigger: '#immw', start: 'top top', end: 'bottom bottom', scrub: 1 } }).fromTo('#imbg', { scale: 1 }, { scale: 1.22, ease: 'none' }, 0).fromTo('#imm h2', { xPercent: 18 }, { xPercent: -18, ease: 'none' }, 0).fromTo('#imfg', { yPercent: 45, rotate: 5 }, { yPercent: -45, rotate: -4, ease: 'none' }, 0) })
    m.add('(prefers-reduced-motion: no-preference) and (max-width: 899px)', () => { gsap.timeline({ scrollTrigger: { trigger: '#imm', start: 'top bottom', end: 'bottom top', scrub: true } }).fromTo('#imbg', { scale: 1 }, { scale: 1.12, ease: 'none' }, 0).fromTo('#imm h2', { xPercent: 10 }, { xPercent: -10, ease: 'none' }, 0) })
    const r = () => ScrollTrigger.refresh(); addEventListener('load', r)
    return () => { removeEventListener('load', r); m.revert() }
  }, { scope: root })
  const cards = ids => ids.map(i => <Card key={i} i={i} wished={wl.has(i)} onWish={wish} onQuick={setQv} onAdd={add} />)
  return (
    <main id="top" ref={root}>
      <WalkHero go={ready} locked={locked} />
      <section className="sec dark campaign" aria-label="Seasonal campaign lookbook">
        <div className="camp-hd">
          <div><span className="sm" style={{ color: 'var(--gold)' }}>Seasonal Campaign</span><h2 className="h2"><Words text="Woven in light and gold" /></h2></div>
          <Link className="btn" to="/collections">Explore all collections</Link>
        </div>
        <div className="camp-grid">
          {[['hero/slide-1', 'Kanjivaram Silk', 'Temple borders in 24k gold-tone zari'], ['hero/slide-2', 'Banarasi Silk', 'Handloom kalga and kadwa brocade'], ['hero/slide-3', 'Organza Sarees', 'Sheer florals in morning light']].map(([base, cat, sub]) => (
            <Link key={base} className="camp-card" to={'/shop?cat=' + encodeURIComponent(cat)}>
              <div className="camp-im"><Saree p={C[0][1]} base={base} alt={cat} eager /></div>
              <div className="camp-tx"><span className="sm">{cat}</span><p>{sub}</p></div>
            </Link>
          ))}
        </div>
      </section>
      <section className="sec intro"><div className="t"><h2 className="h2"><Words text="Elegance woven through generations" /></h2><p className="words" id="words">{INTRO.split(' ').map((w, k) => <span key={k}>{w} </span>)}</p></div>
        <div className="i1" data-sp="-8"><Saree p={C[1][1]} base="editorial/intro-1" style={{ height: '112%' }} /></div><div className="i2" data-sp="14"><Saree p={C[2][1]} base="editorial/intro-2" style={{ height: '112%' }} /></div></section>
      <section className="sec" id="collections" style={{ paddingTop: 0 }}><h2 className="h2"><Words text="Discover our collections" /></h2>
        <div className="grid3" id="cols">{C.map(c => <Link className="col" key={c[0]} to={'/shop?cat=' + encodeURIComponent(c[0])}><div className="im"><Saree p={c[1]} base={'collections/' + slug(c[0])} alt={c[0]} /></div><div className="c"><h3>{c[0]}</h3><span className="sm">Explore</span></div></Link>)}</div></section>
      <section className="sec" id="shop" style={{ background: 'var(--beige)' }}><h2 className="h2"><Words text="Handpicked for you" /></h2><div className="grid4" id="feat">{cards(ALL)}</div></section>
      <div className="pw" id="sxw" style={{ '--h': '260svh' }}><Showcase k={sk} setK={setSk} /></div>
      <div className="pw" id="immw" style={{ '--h': '230svh' }}><section className="imm" id="imm"><div className="bg" id="imbg"><Saree p={A.imm} base="editorial/immersive-bg" /></div><div className="fg" id="imfg"><Saree p={A.imm2} base="editorial/immersive-fg" /></div><h2>Every saree tells a story</h2></section></div>
      <div className="pw" id="bestw"><section className="hs" id="best"><div className="hd"><h2 className="h2"><Words text="Best sellers" /></h2></div><div className="track" id="trk">{cards(BEST)}</div></section></div>
      <Trends />
      <Heritage />
      <section className="sec dark" id="story"><div className="story"><div className="a" data-sp="-6"><Saree p={C[5][1]} base="editorial/story" style={{ height: '112%' }} /></div><div className="b"><h2 className="h2"><Words text="Six yards of living tradition" /></h2>
        <motion.p {...rise}>In Kanchipuram, weavers interlace silk with zari. In Varanasi, brocade motifs of mango, jaal and kalga bloom on the loom. These are the traditions that inspire every saree in this showroom.</motion.p>
        <motion.div className="facts" {...rise}><div>Kanchipuram<small>traditional weaving centre</small></div><div>Varanasi<small>traditional weaving centre</small></div><div>Paithan<small>traditional weaving centre</small></div></motion.div></div></div></section>
      <section className="sec craft"><span className="sm" style={{ color: 'var(--gold)' }}>Atelier Standards</span><h2 className="h2" style={{ marginTop: '.6rem' }}><Words text="Craftsmanship &amp; promise" /></h2>
        <div className="craft-grid">
          {[['01', 'Pure Mulberry & Katan Silk', 'Every traditional drape is woven with natural silk warp and fine metallic zari threads, tested for luminous fall and longevity.', 'heritage/2-1', C[0][1]],
            ['02', 'Korvai & Kadwa Loom Heritage', 'Inspired by master weaving clusters in Kanchipuram and Varanasi, featuring temple rekku edges, kalga paisleys and hand-knotted pallus.', 'heritage/2-2', C[1][1]],
            ['03', 'Bespoke Trousseau Curation', 'Inspect every weave in interactive 360° studio lighting or walk through six themed showroom galleries before selecting your saree.', 'heritage/1-3', C[5][1]]].map(([num, ttl, body, imgBase, pal]) => (
            <motion.article key={num} className="craft-card" {...rise}>
              <div className="craft-im"><Saree p={pal} base={imgBase} alt={ttl} /></div>
              <div className="craft-bd">
                <span className="serif craft-num">{num}</span>
                <h3 className="serif">{ttl}</h3>
                <p>{body}</p>
              </div>
            </motion.article>
          ))}
        </div>
      </section>
      <Archive />
      <section className="sec dark nl"><h2 className="h2"><Words text="Be part of our story" /></h2><p style={{ marginTop: '1.2rem' }}>New weaves, festive edits and private previews, once a month.</p>
        <form onSubmit={subscribe} noValidate><input type="email" value={mail} onChange={e => setMail(e.target.value)} placeholder="Your email address" aria-label="Email address" /><button className="btn" type="submit">Subscribe</button></form><div className="msg" role="status">{mm}</div></section>
    </main>
  )
}
export default memo(Home)
