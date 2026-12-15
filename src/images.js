import present from './generated/images.json'
import presentWebp from './generated/webp.json'
// public/images/MANIFEST.txt lists every expected path. scripts/check-images.mjs scans public/images
// and writes src/generated/images.json (+ webp.json), so the app only requests photographs that exist (no 404s).
const HAVE = new Set(present)
const HAVE_WEBP = new Set(presentWebp)
export const hasImage = base => HAVE.has(base)
export const hasWebp = base => HAVE_WEBP.has(base)
export const imageUrl = base => `/images/${base}.jpg`
export const webpUrl = base => `/images/${base}.webp`
