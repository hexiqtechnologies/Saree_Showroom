import { useEffect, useMemo } from 'react'

// Reference-counted shared GPU resources (textures, geometry) + owned resources (materials).
//
// Problems this solves in the original code:
//  * textures/geometry created in useMemo were never disposed, so palette changes and remounts leaked GPU memory
//  * 12 identical organza drapes, 12 dress forms etc. each uploaded their own copy of identical textures
//  * glowTex()/blobTex()/woodTex() were called in render bodies, creating a new texture on every re-render
//
// Disposal is deferred by a grace period, which also makes React StrictMode's mount/unmount/mount cycle safe
// and keeps resources warm across quick route changes.
const GRACE_MS = 2500
const reg = new Map()

export function disposeDeep(v) {
  if (!v) return
  if (Array.isArray(v)) { v.forEach(disposeDeep); return }
  if (typeof v.dispose === 'function') { v.dispose(); return }
  if (typeof v === 'object') Object.values(v).forEach(x => x && typeof x.dispose === 'function' && x.dispose())
}

function sweep(key) {
  const e = reg.get(key)
  if (!e || e.refs > 0) return
  reg.delete(key)
  try { e.dispose ? e.dispose(e.value) : disposeDeep(e.value) } catch { /* already gone */ }
}
const arm = (key, e) => { clearTimeout(e.timer); e.timer = setTimeout(() => sweep(key), GRACE_MS) }

function peek(key, make, dispose) {
  let e = reg.get(key)
  if (!e) { e = { value: make(), refs: 0, dispose, timer: 0 }; reg.set(key, e); arm(key, e) }
  return e.value
}
const retain = key => { const e = reg.get(key); if (e) { e.refs++; clearTimeout(e.timer) } }
const release = key => { const e = reg.get(key); if (e && --e.refs <= 0) { e.refs = 0; arm(key, e) } }

// Shared by key across all components and canvases. `make` runs once per key.
export function useShared(key, make, dispose) {
  const value = useMemo(() => peek(key, make, dispose), [key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { retain(key); return () => release(key) }, [key])
  return value
}

// Owned by one component: rebuilt when deps change, disposed when replaced or unmounted.
export function useOwned(make, deps) {
  const value = useMemo(make, deps) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => disposeDeep(value), [value])
  return value
}

export const registrySize = () => reg.size
