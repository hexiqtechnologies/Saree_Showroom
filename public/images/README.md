# Photographs
Place licensed or owned JPEGs at the exact paths listed in `MANIFEST.txt`, then run `npm run images:check`
(it also runs automatically before `npm run dev` and `npm run build`).

- Product shots: 4:5 portrait, about 1600px on the long edge, JPEG quality around 80.
- Editorial and collection slots may be wider.
- The check writes `src/generated/images.json`. The app only requests photographs listed there, so missing files never cause 404s: a woven placeholder tile (in the product's colours) is shown until the file exists, then the photograph reveals over it.
- `hero/slide-*.jpg` paths are kept in the manifest for compatibility but the 3D showroom no longer uses them.
