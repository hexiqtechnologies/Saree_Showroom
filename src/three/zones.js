// Showroom layout and the content shown for each chapter of the walk.
// Coordinates are in metres; the hall runs down the -Z axis.
export const HALL = { w: 12, h: 6.2, zoneLen: 16, foyerFront: 8, foyerBack: -12 }
export const zoneCenter = i => -20 - 16 * i
export const zoneStart = i => -12 - 16 * i // doorway into zone i
export const HALL_END = -12 - 16 * 6

// Bright, colourful Indian royal palace palette per gallery
export const ZONES = [
  {
    id: 'kanchipuram',
    name: 'Kanchipuram Silk Gallery',
    cat: 'Kanjivaram Silk',
    featured: 0,
    title: 'Kanchipuram Silk Gallery',
    copy: 'Pure mulberry silk with temple borders in 24k gold-tone zari, lit warm and radiant like a South Indian temple courtyard.',
    wall: '#0e6254',
    wall2: '#073c33',
    light: '#ffe1a8',
    fog: '#0a332b',
    sky: '#fff0d4',
  },
  {
    id: 'banarasi',
    name: 'Banarasi Silk Gallery',
    cat: 'Banarasi Silk',
    featured: 1,
    title: 'Banarasi Silk Gallery',
    copy: 'Ruby, magenta and midnight brocade banners woven with kalga and kadwa jaal motifs over weeks on the loom.',
    wall: '#7c1733',
    wall2: '#4d0c1e',
    light: '#ffd4ae',
    fog: '#3d0b18',
    sky: '#ffe4cc',
  },
  {
    id: 'organza',
    name: 'Organza Gallery',
    cat: 'Organza Sarees',
    featured: 2,
    title: 'Organza Gallery',
    copy: 'Sheer blush, ivory and sage veils embroidered with tonal florals, weightless in moving air and bathed in morning light.',
    wall: '#eccac0',
    wall2: '#c5998e',
    light: '#fff6ec',
    fog: '#5c423d',
    sky: '#fff8f2',
  },
  {
    id: 'designer',
    name: 'Designer Saree Gallery',
    cat: 'Designer Sarees',
    featured: 3,
    title: 'Designer Saree Gallery',
    copy: 'Contemporary tissue and zari drapes poised on stone plinths amidst royal sapphire and champagne light.',
    wall: '#203170',
    wall2: '#101944',
    light: '#eeeaff',
    fog: '#12193d',
    sky: '#dce2ff',
  },
  {
    id: 'softsilk',
    name: 'Soft Silk Gallery',
    cat: 'Soft Silk',
    featured: 4,
    title: 'Soft Silk Gallery',
    copy: 'Luminous soft silk rolled in bolts and folded in sunlit mustard, saffron and sky tones for effortless festive wear.',
    wall: '#ad7016',
    wall2: '#6e420b',
    light: '#ffdf9e',
    fog: '#452807',
    sky: '#ffedc2',
  },
  {
    id: 'bridal',
    name: 'Bridal Collection Gallery',
    cat: 'Traditional Collections',
    featured: 10,
    title: 'Bridal Collection Gallery',
    copy: 'Deep sindoor maroon, ruby and champagne gold bridal weaves staged beneath crystal chandeliers and marigold torans.',
    wall: '#681226',
    wall2: '#3d0815',
    light: '#ffd8a8',
    fog: '#360813',
    sky: '#ffe4c4',
  },
]

export const CHAPTERS = [
  {
    id: 'foyer',
    name: 'Entrance',
    title: 'Walk into the showroom',
    copy: 'Six colourful palace galleries of handwoven Kanjivaram, Banarasi, organza and bridal sarees. Scroll to explore the hall.',
    cta: { to: '/shop', label: 'Browse all sarees' },
  },
  ...ZONES.map(z => ({ ...z, cta: { to: '/shop?cat=' + encodeURIComponent(z.cat), label: 'Enter the gallery' } })),
]

export const STOPS = 2 + ZONES.length * 2
export const chapterAt = p => Math.max(0, Math.min(CHAPTERS.length - 1, Math.floor((p * (STOPS - 1) + 0.5) / 2)))
export const progressOfChapter = c => (c === 0 ? 0 : (2 * c) / (STOPS - 1))
