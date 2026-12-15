# Saree Showroom: immersive 3D storefront

A React 18 + Vite saree store presented as a virtual showroom: a scroll-driven walk through a foyer and six themed
galleries, a 360° saree viewer, and the original shopping features (catalogue, search and filters, product pages,
bag, wishlist, checkout form, orders).

## Run it
```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build in dist/
npm run preview   # serve the build
```
Node 18+ is recommended.

## What is where
| Area | Files |
|---|---|
| Brand identity (single place to edit) | `src/brand.js`, `index.html` (title), `public/favicon.svg` |
| 3D showroom scene | `src/three/Showroom.jsx` (hall, galleries, camera path, lights) |
| Saree drape, dress form, shelves, columns, chandelier | `src/three/SareeDrape.jsx` |
| Procedural textures (marble, silk, zari, brocade, organza) | `src/three/textures.js` |
| 360° viewer scene | `src/three/ProductViewer.jsx`, UI in `src/components/Viewer3D.jsx` |
| Gallery content and camera stops | `src/three/zones.js` |
| Walk overlay, static fallback | `src/components/Walk.jsx` |
| Capability and tier detection | `src/three/capabilities.js` |
| Shopping state, products, pages | `src/store.js`, `src/data.js`, `src/App.jsx`, `src/pages/` |

### The six galleries
Kanchipuram Silk, Banarasi, Organza, Designer, Soft Silk and Bridal, each with its own walls, lighting mood, floor runner
and way of presenting sarees (dress form on a plinth, hanging brocade banners, sheer veils, ribbon sculptures on stone plinths,
rolled bolts and lanterns, a bridal dais with a chandelier). Gallery buttons link to the matching shop category
(Bridal maps to *Traditional Collections*). Clicking a form in the showroom opens quick view.

## Branding
All previous brand names, marks, storage keys and order prefixes were removed. The placeholder name "Saree Showroom"
is a descriptive label, not a company. Change `name`, `tagline`, `storagePrefix` and `orderPrefix` in `src/brand.js`,
and the `<title>` in `index.html`. The mark in `src/components/ui.jsx` (`Logo`) and `public/favicon.svg` are neutral
placeholders.

## Product images
Every existing path in `public/images/MANIFEST.txt` (105 total slots) is preserved. Generated photographs (`.jpg` + `.webp`) are tracked automatically by `npm run images:check` in `src/generated/images.json` and `src/generated/webp.json`. Until a remaining file is supplied, a woven textile placeholder tile is shown and no request is made for it (see `public/images/README.md`). Drop JPEGs at the remaining listed paths and run `npm run images:check` (or `npm run dev` / `npm run build`, which run it automatically). The 3D scene combines procedural PBR silk/zari/organza textures with real gallery lookbook photographs where present.

## Animation ownership (no element has two engines)
- **GSAP + ScrollTrigger**: showroom camera progress (written to a plain JS object, never to the DOM), horizontal best-seller
  gallery, pinned colourway and immersive sections, parallax, collection and card reveals.
- **Framer Motion**: page transitions, nav (active underline, hide on scroll), staggered text reveals, 3D card tilt, magnetic
  buttons, drawers, quick view, wishlist heart and bag badge feedback, toasts, loader, image reveal.
- **Lenis** is advanced by the GSAP ticker and destroyed on unmount. Native scrolling is used with reduced motion.

## Performance and fallbacks
- Three.js, react-three-fiber and drei load only when needed (lazy chunks); the entry bundle does not contain them.
- Tiers: phones (or low-memory devices) run a lite scene (fewer instances, simpler cloth, no sparkles, device pixel ratio 1);
  tablets run a mid scene; desktops run the full scene. Rooms far from the camera are hidden.
- Canvases pause when off-screen or when a dialog is open. Shelf stock, petals, bulbs and lanterns are instanced.
- A static, styled showroom replaces the 3D walk when: WebGL is unavailable, the WebGL context is lost, a scene error occurs,
  `prefers-reduced-motion` is set, the browser requests data saving, or the visitor chooses "Switch to simple view"
  (also in the footer). Test with `?3d=off` (`?3d=on` forces it back on).
- The 360° viewer still works with reduced motion (no auto-rotation). Keyboard: focus the viewer, then Left/Right rotate,
  + and − zoom, 0 resets. Vertical swipes still scroll the page on touch devices.

## Notes
- Sample catalogue, prices and checkout are demonstration data. No payment is taken.
- `npm audit` reports an advisory in `react-router` 6.x (open redirect / SSR hydration). Fixing it requires the breaking v7 upgrade,
  so it was left as is; this app is client-only and uses fixed internal links.
- Removed from the original: the placeholder "Account" button (it had no function).
