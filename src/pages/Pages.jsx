import {useContext,useMemo,useState,useEffect,useRef} from 'react'
import {Link,useParams,useSearchParams,useNavigate} from 'react-router-dom'
import {motion,AnimatePresence} from 'framer-motion'
import {Ctx} from '../store'
import {C,P,SH,inr,slug} from '../data'
import {BRAND,key} from '../brand'
import {readJSON} from '../store'
import {Saree,Card,Gallery} from '../components/ui'
import {Magnetic} from '../components/motion'

const CATS=C.map(c=>c[0])
const RANGES=[['All prices',0,1e9],['Under ₹15,000',0,15000],['₹15,000 – ₹30,000',15000,30000],['Above ₹30,000',30000,1e9]]
const DESC=['Pure mulberry silk from Kanchipuram, woven with temple borders and real zari.','Brocade from Varanasi, with motifs that take weeks to set on the loom.','Sheer, light organza with delicate florals for day weddings and evenings.','Modern drapes in tissue and zari, made for people who dress for the room.','Supple soft silk that moves easily and suits long festive days.','Regional weaves and heritage patterns, passed down through weaver families.']
const Grid=({ids})=>{const {wl,wish,setQv,add}=useContext(Ctx);return <div className="grid4" style={{marginTop:'2rem'}}><AnimatePresence>{ids.map(i=><motion.div layout key={i} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}><Card i={i} wished={wl.has(i)} onWish={wish} onQuick={setQv} onAdd={add}/></motion.div>)}</AnimatePresence></div>}

export const Shop=()=>{
  const [sp,setSp]=useSearchParams(),q=sp.get('q')||'',cat=sp.get('cat')||'',pr=+(sp.get('pr')||0),sort=sp.get('sort')||'',ref=useRef()
  useEffect(()=>{if(sp.get('focus'))ref.current?.focus()},[])
  const set=(k,v)=>setSp(p=>{const n=new URLSearchParams(p);v?n.set(k,v):n.delete(k);n.delete('focus');return n},{replace:true})
  const ids=useMemo(()=>{const [,lo,hi]=RANGES[pr]||RANGES[0],r=P.map((_,i)=>i).filter(i=>{const p=P[i];return(!cat||p[4]===cat)&&p[2]>=lo&&p[2]<hi&&(p[0]+' '+p[4]).toLowerCase().includes(q.toLowerCase())});if(sort==='lo')r.sort((a,b)=>P[a][2]-P[b][2]);if(sort==='hi')r.sort((a,b)=>P[b][2]-P[a][2]);return r},[q,cat,pr,sort])
  return <main className="pg" id="shop"><span className="crumb">{BRAND.name} / Shop</span><h1>{cat||'The saree edit'}</h1>
    <div className="tb"><input ref={ref} type="search" value={q} onChange={e=>set('q',e.target.value)} placeholder="Search sarees" aria-label="Search sarees"/>
      <select value={pr} onChange={e=>set('pr',e.target.value==='0'?'':e.target.value)} aria-label="Filter by price">{RANGES.map((r,i)=><option key={i} value={i}>{r[0]}</option>)}</select>
      <select value={sort} onChange={e=>set('sort',e.target.value)} aria-label="Sort"><option value="">Featured</option><option value="lo">Price: low to high</option><option value="hi">Price: high to low</option></select>
      <span className="sm" style={{marginLeft:'auto'}} role="status">{ids.length} {ids.length===1?'saree':'sarees'}</span></div>
    <div className="chips"><button className={!cat?'on':''} onClick={()=>set('cat','')}>All</button>{CATS.map(c=><button key={c} className={cat===c?'on':''} onClick={()=>set('cat',c)}>{c}</button>)}</div>
    {ids.length?<Grid ids={ids}/>:<div style={{marginTop:'3rem'}}><p style={{marginBottom:'1rem'}}>No sarees match these filters.</p><button className="btn" onClick={()=>setSp({})}>Clear filters</button></div>}</main>
}

export const Collections=()=><main className="pg"><span className="crumb">{BRAND.name} / Collections</span><h1>Discover our collections</h1>
  {C.map((c,k)=>{const to='/shop?cat='+encodeURIComponent(c[0]),n=P.filter(p=>p[4]===c[0]).length;return <section className="colrow" key={c[0]}><Link className="cimg" to={to} aria-label={c[0]}><Saree p={c[1]} base={'collections/'+slug(c[0])} alt={c[0]}/></Link>
    <div><h2 className="serif" style={{fontSize:'clamp(2.4rem,5vw,4.4rem)'}}>{c[0]}</h2><p style={{margin:'1rem 0 1.6rem',maxWidth:'40ch'}}>{DESC[k]}</p><Link className="btn" to={to}>View {n} {n===1?'saree':'sarees'}</Link></div></section>})}</main>

const DEFAULT_SHADES=[['Signature',null],['Wine','#7a1230'],['Emerald','#0b6b4f'],['Indigo','#1b2a5c']]
export const Product=()=>{
  const {id}=useParams(),i=+id,p=P[i],{wl,wish,add}=useContext(Ctx),[sh,setSh]=useState(0),[n,setN]=useState(1)
  useEffect(()=>setSh(0),[i])
  if(!p)return <main className="pg"><h1>Saree not found</h1><p style={{margin:'1rem 0'}}>This saree is no longer available.</p><Link className="btn" to="/shop">Back to shop</Link></main>
  const shEntry=SH.find(s=>s.i===i)
  const shades=shEntry?shEntry.ways.map(w=>[w[0],w[1][0],`products/${slug(p[0])}/colour-${slug(w[0])}`]):DEFAULT_SHADES.map(s=>[s[0],s[1],null])
  const curShade=shades[sh]||shades[0]
  const off=p[3]?Math.round((1-p[2]/p[3])*100):0,more=P.map((_,k)=>k).filter(k=>k!==i).sort((a,b)=>(P[b][4]===p[4])-(P[a][4]===p[4])).slice(0,4),w=wl.has(i)
  return <main className="pg"><div className="pd">
    <Gallery p={p} key={i} shade={shEntry&&sh===0?null:curShade[1]} variantBase={sh>0?curShade[2]:null}/>
    <div><span className="crumb"><Link to="/shop">Shop</Link> / {p[4]}</span><h1>{p[0]}</h1>
      <p style={{fontSize:'1.6rem',margin:'1rem 0'}}>{inr(p[2])}{p[3]?<><s style={{opacity:.5,margin:'0 .8rem'}}>{inr(p[3])}</s><span className="disc">{off}% off</span></>:null}</p>
      <p style={{maxWidth:'46ch'}}>{p[5]}</p>
      <p className="sm" style={{margin:'1.6rem 0 .6rem'}}>Shade: {curShade[0]}</p><div className="sw sh" role="radiogroup" aria-label="Shade">{shades.map((s,k)=><button key={s[0]} role="radio" aria-checked={k===sh} aria-label={s[0]} className={k===sh?'on':''} onClick={()=>setSh(k)} style={{background:s[1]||p[1][0]}}/>)}</div>
      <p className="sm" style={{opacity:.7,letterSpacing:'.04em',marginBottom:'1rem'}}>{curShade[2]?'Select a shade above to preview its dedicated colourway weave.':'Photography shows the Signature shade. Demonstration product: details and prices are placeholders.'}</p><ul className="dl"><li><span>Collection</span><span>{p[4]}</span></li><li><span>Weave</span><span>Handloom Silk &amp; Zari</span></li><li><span>Length</span><span>5.5m Saree + 0.8m Blouse</span></li></ul>
      <div className="row2" style={{alignItems:'center'}}><div className="qty" style={{margin:0}}><button onClick={()=>setN(q=>Math.max(1,q-1))} aria-label="Decrease quantity">−</button><span aria-live="polite">{n}</span><button onClick={()=>setN(q=>Math.min(10,q+1))} aria-label="Increase quantity">+</button></div>
        <Magnetic><button className="btn on" onClick={()=>add(i,false,curShade[0],n)}>Add to bag</button></Magnetic><button className="btn" onClick={()=>wish(i)} aria-pressed={w}>{w?'Saved to wishlist':'Save to wishlist'}</button></div></div></div>
    <h2 className="serif" style={{fontSize:'clamp(2rem,4vw,3.4rem)',marginTop:'6rem'}}>You may also like</h2><Grid ids={more}/></main>
}

export const Checkout=()=>{
  const {bag,setBag}=useContext(Ctx),nav=useNavigate(),[pay,setPay]=useState('cod'),total=bag.reduce((s,x)=>s+P[x.i][2]*x.q,0)
  const submit=e=>{e.preventDefault();const o={id:BRAND.orderPrefix+Date.now().toString().slice(-8),date:new Date().toISOString(),items:bag,total,pay,ship:Object.fromEntries(new FormData(e.target)),status:0}
    try{localStorage.setItem(key('orders'),JSON.stringify([o,...readJSON('orders',[])]))}catch{}
    setBag([]);nav('/orders?new='+o.id)}
  if(!bag.length)return <main className="pg"><h1>Your bag is empty</h1><p style={{margin:'1rem 0'}}>Add a saree to begin checkout.</p><Link className="btn" to="/shop">Browse sarees</Link></main>
  const F=({n,l,w,...r})=><label className={w?'w':''}>{l}<input name={n} required {...r}/></label>
  return <main className="pg"><span className="crumb">{BRAND.name} / Checkout</span><h1>Checkout</h1>
    <form className="ck" onSubmit={submit}><div><div className="fm"><F n="name" l="Full name" autoComplete="name"/><F n="phone" l="Mobile number" type="tel" pattern="[6-9][0-9]{9}" title="10-digit Indian mobile number" autoComplete="tel"/><F n="email" l="Email" type="email" w autoComplete="email"/><F n="address" l="Address" w autoComplete="street-address"/><F n="city" l="City" autoComplete="address-level2"/><F n="state" l="State" autoComplete="address-level1"/><F n="pin" l="PIN code" pattern="[0-9]{6}" title="6-digit PIN code" inputMode="numeric" autoComplete="postal-code"/></div>
      <fieldset style={{border:0,padding:0,margin:'2rem 0 0'}}><legend className="sm" style={{marginBottom:'.8rem'}}>Payment</legend>
        {[['online','Pay online (UPI, cards, netbanking): not available in this demo'],['cod','Cash on delivery (demo order, saved on this device only)']].map(([k,t])=><label key={k} style={{display:'flex',gap:'.7rem',margin:'.5rem 0'}}><input type="radio" name="pay" checked={pay===k} disabled={k==='online'} onChange={()=>setPay(k)}/>{t}</label>)}
        <p className="sm" style={{opacity:.7,marginTop:'.8rem',letterSpacing:'.04em'}}>Live payment connects in the backend stage. Orders placed now are saved on this device only.</p></fieldset></div>
      <aside className="sum"><h2 className="serif" style={{fontSize:'2rem',marginBottom:'1rem'}}>Order summary</h2>{bag.map(x=><div key={x.i+(x.c||'')}><span>{P[x.i][0]}{x.c?` (${x.c})`:''} × {x.q}</span><span>{inr(P[x.i][2]*x.q)}</span></div>)}
        <div><span>Shipping</span><span>Free</span></div><div style={{fontSize:'1.3rem',borderTop:'1px solid var(--gold)',paddingTop:'1rem',marginTop:'1rem'}}><b>Total</b><b>{inr(total)}</b></div><button className="btn" style={{width:'100%',marginTop:'1.5rem',background:'var(--gold)',color:'var(--em)'}} type="submit">Place demo order</button></aside></form></main>}

const STEPS=['Placed','Packed','Shipped','Delivered']
export const Orders=()=>{
  const [sp]=useSearchParams();const list=readJSON('orders',[])
  return <main className="pg"><span className="crumb">{BRAND.name} / Orders</span><h1>Your orders</h1>
    {sp.get('new')&&<p className="oc" role="status">Order {sp.get('new')} is placed. Thank you.</p>}
    {list.length?list.map(o=><article className="oc" key={o.id}><div style={{display:'flex',justifyContent:'space-between',flexWrap:'wrap',gap:'.5rem'}}><b>{o.id}</b><span>{new Date(o.date).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})} · {inr(o.total)} · {o.pay==='online'?'Online':'Cash on delivery'}</span></div>
      <p style={{margin:'.6rem 0'}}>{o.items.map(x=>P[x.i]?.[0]+' × '+x.q).join(', ')}</p><div className="tl">{STEPS.map((s,k)=><span key={s} className={k<=o.status?'on':''}>{s}</span>)}</div></article>)
      :<div style={{marginTop:'2rem'}}><p style={{marginBottom:'1rem'}}>No orders yet.</p><Link className="btn" to="/shop">Browse sarees</Link></div>}
    {list.length>0&&<p className="sm" style={{marginTop:'2rem',opacity:.7,letterSpacing:'.04em'}}>Status updates connect to the admin dashboard in the backend stage.</p>}</main>}

export const NotFound=()=><main className="pg"><h1>Page not found</h1><p style={{margin:'1rem 0'}}>The page you are looking for does not exist.</p><Link className="btn" to="/">Back home</Link></main>
