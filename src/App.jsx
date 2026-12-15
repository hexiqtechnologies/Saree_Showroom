import {useState,useEffect,useRef,useCallback,useMemo,lazy,Suspense,Component} from 'react'
import {motion,AnimatePresence,useReducedMotion} from 'framer-motion'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import {useGSAP} from '@gsap/react'
import {useLenis} from './animations/useLenis'
import {P} from './data'
import {BRAND,key} from './brand'
import {Routes,Route,Link,useLocation,useNavigate} from 'react-router-dom'
import {Ctx,readJSON} from './store'
import Home from './pages/Home'
import {Drawer,QuickView,Logo,Menu} from './components/ui'
import {Loader,Cursor} from './components/Sections'
import {useCapabilities,use3DPref,set3D,hasWebGL,sceneReady} from './three/capabilities'
const L=n=>lazy(()=>import('./pages/Pages').then(m=>({default:m[n]})))
const Shop=L('Shop'),Collections=L('Collections'),Product=L('Product'),Checkout=L('Checkout'),Orders=L('Orders'),NotFound=L('NotFound')
class Boundary extends Component{state={e:0};static getDerivedStateFromError(){return{e:1}};render(){return this.state.e?<main className="pg"><h1>Something went wrong</h1><p style={{margin:'1rem 0'}}>Please reload the page.</p><button className="btn" onClick={()=>location.reload()}>Reload</button></main>:this.props.children}}
const NL=({h,children,...r})=>h.startsWith('#')?<a href={h} {...r}>{children}</a>:<Link to={h} {...r}>{children}</Link>
gsap.registerPlugin(ScrollTrigger,useGSAP)
const LINKS=[['Showroom','/'],['Collections','/collections'],['Shop','/shop'],['Our story','/#story']]
const ease=[.2,.7,.2,1],gold={color:'var(--gold)'}
const Badge=({n})=><motion.b initial={{scale:1.8}} animate={{scale:1}} transition={{type:'spring',stiffness:500,damping:14}}>{n}</motion.b>
const wait=ms=>new Promise(r=>setTimeout(r,ms))
export default function App(){
  const root=useRef(),reduce=useReducedMotion(),loc=useLocation(),nav=useNavigate(),caps=useCapabilities(),pref3D=use3DPref()
  const [load,setLoad]=useState(true),[boot,setBoot]=useState(false),[sc,setSc]=useState(false),[hide,setHide]=useState(false),[menu,setMenu]=useState(false),[bag,setBag]=useState(()=>readJSON('bag',[])),[wl,setWl]=useState(()=>new Set(readJSON('wl',[]))),[panel,setPanel]=useState(null),[qv,setQv]=useState(null),[toast,setToast]=useState('')
  useLenis(l=>{setSc(l.scroll>60);setHide(l.direction===1&&l.scroll>500)})
  useEffect(()=>{try{localStorage.setItem(key('bag'),JSON.stringify(bag));localStorage.setItem(key('wl'),JSON.stringify([...wl]))}catch{}},[bag,wl])
  useEffect(()=>setMenu(false),[loc.pathname])
  useEffect(()=>{const t=loc.pathname,m={'/':'','/shop':'Shop','/collections':'Collections','/checkout':'Checkout','/orders':'Orders'},n=t.startsWith('/product/')?(P[+t.split('/')[2]]?.[0]||'Saree'):(m[t]??'Page not found');document.title=(n?n+' | ':'')+BRAND.name},[loc.pathname])
  // Loader closes when fonts are ready, a minimum time has passed and, on the home page, the first showroom frame has rendered.
  useEffect(()=>{let live=true;const need3D=loc.pathname==='/'&&caps.walk
    Promise.all([wait(reduce?0:1800),document.fonts?.ready,need3D?Promise.race([sceneReady,wait(6000)]):0]).then(()=>live&&setBoot(true))
    const hard=setTimeout(()=>live&&setBoot(true),8000);return()=>{live=false;clearTimeout(hard)}},[])
  useEffect(()=>{if(!boot)return;const t=setTimeout(()=>setLoad(false),reduce?0:450);return()=>clearTimeout(t)},[boot,reduce])
  useEffect(()=>{const k=e=>{if(e.key==='Escape'){setPanel(null);setQv(null);setMenu(false)}};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[])
  const locked=!!(panel||qv!==null||menu)
  useEffect(()=>{window.__lenis?.[locked?'stop':'start']();document.documentElement.classList.toggle('lock',locked)},[locked])
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),2600);return()=>clearTimeout(t)},[toast])
  useEffect(()=>{if(loc.pathname!=='/'||!loc.hash)return;const id=loc.hash;const t=setTimeout(()=>{window.__lenis?window.__lenis.scrollTo(id==='#top'?0:id,{duration:1}):document.querySelector(id)?.scrollIntoView({behavior:'smooth'})},160);return()=>clearTimeout(t)},[loc.pathname,loc.hash])
  const anchor=e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;e.preventDefault();setMenu(false);const t=a.getAttribute('href'),go=()=>window.__lenis?window.__lenis.scrollTo(t==='#top'?0:t,{duration:1}):document.querySelector(t)?.scrollIntoView({behavior:'smooth'}),home=loc.pathname==='/';if(home)go();else nav('/'+(t==='#top'?'':t))}
  const add=useCallback((i,stay,c='',n=1)=>{setBag(b=>b.some(x=>x.i===i&&(x.c||'')===c)?b.map(x=>x.i===i&&(x.c||'')===c?{...x,q:x.q+n}:x):[...b,{i,c,q:n}]);setQv(null);if(stay)setToast(`${P[i][0]} added to your bag`);else setPanel('bag')},[])
  const dec=useCallback((i,c='')=>setBag(b=>b.flatMap(x=>x.i!==i||(x.c||'')!==c?[x]:x.q>1?[{...x,q:x.q-1}]:[])),[])
  const wish=useCallback(i=>setWl(s=>{const n=new Set(s),had=n.has(i);had?n.delete(i):n.add(i);setTimeout(()=>setToast(`${P[i][0]} ${had?'removed from':'saved to'} your wishlist`),0);return n}),[])
  const count=bag.reduce((s,x)=>s+x.q,0)
  const ctxv=useMemo(()=>({bag,setBag,wl,add,dec,wish,setQv,ready:!load,locked}),[bag,wl,add,dec,wish,load,locked])
  const active=h=>h==='/'?loc.pathname==='/':!h.startsWith('#')&&loc.pathname.startsWith(h)
  return <Ctx.Provider value={ctxv}><div ref={root} onClick={anchor}>
    <a className="skip" href="#top" onClick={e=>{e.preventDefault();e.stopPropagation();const m=document.querySelector('main');m.tabIndex=-1;m.focus()}}>Skip to content</a>
    <AnimatePresence>{load&&<motion.div key="load" className="load" exit={{yPercent:-100,transition:{duration:1.1,ease:[.76,0,.24,1]}}}><Loader ready={boot}/></motion.div>}</AnimatePresence>
    <motion.nav id="nav" aria-label="Primary" className={sc||loc.pathname!=='/'?'on':''} initial={false} animate={{y:hide&&!locked?'-100%':'0%'}} transition={{duration:.45,ease}}>
      <Link className="logo" to="/" aria-label={`${BRAND.name} home`}><Logo style={gold}/><span>{BRAND.name}</span></Link>
      <div className="links">{LINKS.map(([t,h])=><NL key={t} h={h} aria-current={active(h)?'page':undefined}>{t}{active(h)&&<motion.i layoutId="navline" className="navline" transition={{duration:.5,ease}}/>}</NL>)}</div>
      <div className="icons"><button className="hm" onClick={()=>nav('/shop?focus=1')}>Search</button>
        <button onClick={()=>setPanel('wl')} aria-label={`Wishlist, ${wl.size} saved`}>Wishlist<Badge key={wl.size} n={wl.size}/></button><button onClick={()=>setPanel('bag')} aria-label={`Shopping bag, ${count} items`}>Bag<Badge key={count} n={count}/></button><button className="burger" onClick={()=>setMenu(true)} aria-label="Open menu">Menu</button></div>
    </motion.nav>
    <AnimatePresence>{menu&&<Menu key="menu" links={LINKS} NL={NL} onClose={()=>setMenu(false)}/>}</AnimatePresence>
    <motion.div key={'c'+loc.pathname} className="curtain" aria-hidden="true" initial={{opacity:0,scaleY:1}} animate={{opacity:[0,1,1,0],scaleY:[1,1,0,0]}} transition={{duration:1.05,times:[0,.25,.9,1],ease}} style={{originY:0}}/>
      <AnimatePresence mode="wait" onExitComplete={()=>{window.__lenis?.scrollTo(0,{immediate:true});ScrollTrigger.refresh()}}><motion.div key={loc.pathname} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:.35}}><Boundary><Suspense fallback={<div className="pg" aria-busy="true"/>}><Routes location={loc}><Route path="/" element={<Home/>}/><Route path="/shop" element={<Shop/>}/><Route path="/collections" element={<Collections/>}/><Route path="/product/:id" element={<Product/>}/><Route path="/checkout" element={<Checkout/>}/><Route path="/orders" element={<Orders/>}/><Route path="*" element={<NotFound/>}/></Routes></Suspense></Boundary></motion.div></AnimatePresence>
    <footer><div className="fg4"><div><Link className="logo" to="/" style={{color:'#F3EBD8'}}><Logo style={gold}/><span>{BRAND.name}</span></Link><p style={{marginTop:'1.2rem',maxWidth:'30ch'}}>{BRAND.tagline}.</p></div>
      <div><h4>Explore</h4><ul><li><Link to="/#story">Our story</Link></li><li><Link to="/#collections">Collections</Link></li><li><Link to="/shop">Shop</Link></li></ul></div>
      <div><h4>Help</h4><ul><li><Link to="/orders">Your orders</Link></li><li>Shipping &amp; returns: coming soon</li></ul></div><div><h4>Contact</h4><ul><li>Contact details will be added before launch.</li></ul>
      {hasWebGL()&&<><h4 style={{marginTop:'1.6rem'}}>Display</h4><button className="fbtn" onClick={()=>set3D(!pref3D)} aria-pressed={pref3D}>{pref3D?'3D showroom: on':'3D showroom: off'}</button></>}</div></div>
      <p className="demo" role="note">Demonstration preview: products, prices and checkout are samples. No orders are fulfilled and no payments are taken.</p><div className="word" aria-hidden="true">{BRAND.name}</div><div className="legal"><span>© {BRAND.year} {BRAND.name}</span><span>Privacy policy and terms: coming soon</span></div></footer>
    <AnimatePresence>{panel&&<Drawer key="d" mode={panel} bag={bag} wl={wl} onClose={()=>setPanel(null)} onAdd={add} onDec={dec} onCheckout={()=>{setPanel(null);nav('/checkout')}}/>}</AnimatePresence>
    <AnimatePresence>{qv!==null&&<QuickView key="q" i={qv} onClose={()=>setQv(null)} onAdd={add}/>}</AnimatePresence>
    <Cursor/><AnimatePresence>{toast&&<motion.div key={toast} className="toast" role="status" initial={{opacity:0,y:20,scale:.96}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:20}} transition={{duration:.4,ease}}>{toast}</motion.div>}</AnimatePresence>
  </div></Ctx.Provider>
}
