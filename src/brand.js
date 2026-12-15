// Single place to edit the storefront identity.
// Neutral placeholders: replace these values when the real brand is decided.
export const BRAND = {
  name: 'Saree Showroom',          // shown in nav, footer, loader, document title
  short: 'Saree Showroom',         // compact form for tight spaces
  tagline: 'Handwoven silk, zari and organza',
  description: 'A showroom of handwoven Kanjivaram, Banarasi, organza and designer sarees.',
  year: 2026,
  // Prefix for locally stored data (bag, wishlist, orders) and order numbers.
  storagePrefix: 'sr',
  orderPrefix: 'SR',
}
export const key = k => `${BRAND.storagePrefix}_${k}`
