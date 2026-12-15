import { useSyncExternalStore } from 'react'
const KEY = 'sr_3d'
let gl
export const hasWebGL = () => {
  if (gl !== undefined) return gl
  try {
    const c = document.createElement('canvas')
    const ctx = c.getContext('webgl2') || c.getContext('webgl')
    gl = !!ctx
    ctx?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { gl = false }
  return gl
}
// Visitor preference: persisted, and overridable with ?3d=off / ?3d=on for testing.
const readPref = () => {
  try {
    const q = new URLSearchParams(location.search).get('3d')
    if (q === 'off') return false
    if (q === 'on') return true
    return localStorage.getItem(KEY) !== 'off'
  } catch { return true }
}
let pref = readPref()
const subs = new Set()
export const set3D = on => { pref = on; try { localStorage.setItem(KEY, on ? 'on' : 'off') } catch {} subs.forEach(f => f()) }
export const use3DPref = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => pref, () => true)

export const saveData = () => !!navigator.connection?.saveData
export const tier = (() => {
  let t
  return () => {
    if (t) return t
    const w = Math.min(innerWidth, innerHeight * 1.6 > innerWidth ? innerWidth : innerWidth)
    const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4
    t = w < 700 || mem <= 2 || cores <= 2 ? 'lite' : w < 1100 ? 'mid' : 'high'
    return t
  }
})()
export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
// walk = full scroll-driven showroom; viewer = single-product 3D (works with reduced motion, without auto-spin)
export const useCapabilities = () => {
  const on = use3DPref()
  const ok = on && hasWebGL()
  return { walk: ok && !prefersReducedMotion() && !saveData(), viewer: ok, tier: tier(), preferred: on, webgl: hasWebGL() }
}

// The loader waits for the first rendered showroom frame (with a timeout in App).
let resolveScene
export const sceneReady = new Promise(r => { resolveScene = r })
export const markSceneReady = () => resolveScene()
