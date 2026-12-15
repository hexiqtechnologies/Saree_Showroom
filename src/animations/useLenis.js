import {useEffect,useRef} from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
gsap.registerPlugin(ScrollTrigger)
// One Lenis instance, driven by the GSAP ticker (so ScrollTrigger and Lenis share a clock), destroyed on unmount.
// Reduced-motion visitors get native scrolling.
export function useLenis(onScroll){
  const cb=useRef(onScroll);cb.current=onScroll
  useEffect(()=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      const h=()=>cb.current?.({scroll:scrollY,direction:0});addEventListener('scroll',h,{passive:true});return()=>removeEventListener('scroll',h)
    }
    const l=new Lenis({lerp:.18,wheelMultiplier:1.15,smoothWheel:true}),tick=t=>l.raf(t*1000),h=e=>cb.current?.(e)
    l.on('scroll',ScrollTrigger.update);l.on('scroll',h)
    gsap.ticker.add(tick);window.__lenis=l
    return()=>{gsap.ticker.remove(tick);l.off?.('scroll',h);l.destroy();delete window.__lenis}
  },[])
}
