import { useSyncExternalStore } from 'react'
import { chapterAt } from './zones'
// Plain mutable object shared by GSAP (writer) and the canvas (reader): no React re-render per scroll frame.
export const walk = { p: 0, chapter: 0, snap: false } // snap: skip camera smoothing (tests, reduced-motion jumps)
const subs = new Set()
export function setWalkProgress(p) {
  walk.p = p
  const c = chapterAt(p)
  if (c !== walk.chapter) { walk.chapter = c; subs.forEach(f => f()) }
}
export const useChapter = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => walk.chapter, () => 0)
if (import.meta.env?.DEV) window.__walk = walk // dev-only: lets automated tests snap the camera
