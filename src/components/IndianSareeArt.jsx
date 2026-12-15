import { useId } from 'react'

// Bespoke vector silk-and-zari artwork rendered cleanly whenever a slot does not yet have a JPEG/WebP photograph.
// Adapts motif (temple rekku, Banarasi kalga/jaal, organza florals, tissue checks) and view (front, back, pallu, border, fabric, model).
export default function IndianSareeArt({ pal = ['#0f5b5a', '#06302f', '#d8b46a'], base = '' }) {
  const uid = useId().replace(/:/g, '')
  const [body, border, zari] = pal
  const view = base.split('/').pop() || 'front'
  const isOrganza = /organza/i.test(base)
  const isBanarasi = /banarasi|ruby|indigo/i.test(base)
  const isTissue = /tissue|designer|ivory|rose/i.test(base)
  const isSoft = /soft|mustard|sky/i.test(base)

  const gBody = `b_${uid}`, gBorder = `br_${uid}`, gZari = `z_${uid}`, gSheen = `s_${uid}`, pWeave = `w_${uid}`, pMotif = `m_${uid}`

  return (
    <svg
      viewBox="0 0 400 500"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', zIndex: 0 }}
    >
      <defs>
        <linearGradient id={gBody} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={body} />
          <stop offset="55%" stopColor={body} stopOpacity="0.95" />
          <stop offset="100%" stopColor={border} />
        </linearGradient>
        <linearGradient id={gBorder} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={border} />
          <stop offset="100%" stopColor="#120907" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id={gZari} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f6e3ae" />
          <stop offset="45%" stopColor={zari} />
          <stop offset="100%" stopColor="#9c7228" />
        </linearGradient>
        <radialGradient id={gSheen} cx="35%" cy="22%" r="72%">
          <stop offset="0%" stopColor="#fff7e2" stopOpacity={isOrganza ? '0.32' : '0.2'} />
          <stop offset="55%" stopColor={body} stopOpacity="0" />
          <stop offset="100%" stopColor="#050807" stopOpacity="0.48" />
        </radialGradient>
        <pattern id={pWeave} width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M0 6h12M6 0v12" stroke="#fff8e8" strokeOpacity="0.06" strokeWidth="1" />
          <path d="M0 0l12 12M12 0L0 12" stroke="#000" strokeOpacity="0.06" strokeWidth="0.6" />
        </pattern>
        <pattern id={pMotif} width="48" height="48" patternUnits="userSpaceOnUse">
          {isOrganza ? (
            <g fill="none" stroke={`url(#${gZari})`} strokeOpacity="0.55" strokeWidth="1.1">
              <circle cx="24" cy="24" r="5" />
              <circle cx="24" cy="15" r="4" fill="#fff6ea" fillOpacity="0.35" />
              <circle cx="33" cy="24" r="4" fill="#fff6ea" fillOpacity="0.35" />
              <circle cx="24" cy="33" r="4" fill="#fff6ea" fillOpacity="0.35" />
              <circle cx="15" cy="24" r="4" fill="#fff6ea" fillOpacity="0.35" />
            </g>
          ) : isTissue ? (
            <g stroke={`url(#${gZari})`} strokeOpacity="0.42" strokeWidth="0.9" fill="none">
              <path d="M0 24h48M24 0v48" />
              <polygon points="24,16 30,24 24,32 18,24" fill={`url(#${gZari})`} fillOpacity="0.38" />
            </g>
          ) : isBanarasi ? (
            <g fill={`url(#${gZari})`} fillOpacity="0.55">
              <path d="M24 11c5 5 6 13 0 18-6-5-5-13 0-18z" />
              <circle cx="24" cy="22" r="2.2" fill={border} />
              <path d="M8 38c3-4 8-4 11 0M29 38c3-4 8-4 11 0" fill="none" stroke={`url(#${gZari})`} strokeWidth="0.9" strokeOpacity="0.4" />
            </g>
          ) : (
            <g fill={`url(#${gZari})`} fillOpacity={isSoft ? '0.42' : '0.6'}>
              <polygon points="24,14 31,24 24,34 17,24" />
              <circle cx="24" cy="24" r="2.5" fill={border} />
            </g>
          )}
        </pattern>
      </defs>

      {/* Rich studio / heritage backdrop */}
      <rect width="400" height="500" fill={`url(#${gBody})`} />
      <rect width="400" height="500" fill={`url(#${pWeave})`} />
      <rect width="400" height="500" fill={`url(#${gSheen})`} />

      {/* Traditional Mughal arch framing */}
      <path
        d="M36 472V168C36 86 112 36 200 24c88 12 164 62 164 144v304H36z"
        fill="#061814"
        fillOpacity="0.22"
        stroke={`url(#${gZari})`}
        strokeOpacity="0.42"
        strokeWidth="1.2"
      />

      {view === 'border' ? (
        /* Macro Temple Rekku & Rudraksha Zari Border Detail */
        <g>
          <rect x="0" y="0" width="400" height="250" fill={`url(#${pMotif})`} />
          <rect x="0" y="250" width="400" height="250" fill={`url(#${gBorder})`} />
          <rect x="0" y="246" width="400" height="12" fill={`url(#${gZari})`} />
          <rect x="0" y="266" width="400" height="5" fill={`url(#${gZari})`} fillOpacity="0.85" />
          {/* Temple rekku triangles */}
          {Array.from({ length: 10 }, (_, k) => (
            <polygon
              key={k}
              points={`${k * 40},250 ${k * 40 + 20},185 ${k * 40 + 40},250`}
              fill={`url(#${gZari})`}
              fillOpacity="0.9"
            />
          ))}
          {Array.from({ length: 16 }, (_, k) => (
            <circle key={'r' + k} cx={k * 25 + 12.5} cy="292" r="4" fill={`url(#${gZari})`} />
          ))}
          <rect x="0" y="316" width="400" height="6" fill={`url(#${gZari})`} />
          <rect x="0" y="340" width="400" height="110" fill={`url(#${pMotif})`} opacity="0.85" />
          <rect x="0" y="456" width="400" height="16" fill={`url(#${gZari})`} />
        </g>
      ) : view === 'pallu' ? (
        /* Ornamental Unfurled Pallu Panel with Tassels */
        <g transform="rotate(-12 200 250)">
          <rect x="-20" y="70" width="440" height="360" fill={`url(#${gBorder})`} rx="6" />
          <rect x="-20" y="70" width="440" height="360" fill={`url(#${pMotif})`} />
          <rect x="-20" y="74" width="440" height="18" fill={`url(#${gZari})`} />
          <rect x="-20" y="408" width="440" height="18" fill={`url(#${gZari})`} />
          {/* Grand central diamond lattice on pallu */}
          <rect x="190" y="92" width="160" height="316" fill={`url(#${gZari})`} fillOpacity="0.22" />
          {Array.from({ length: 5 }, (_, row) =>
            Array.from({ length: 3 }, (_, col) => {
              const cx = 218 + col * 52, cy = 128 + row * 60
              return (
                <g key={row + '-' + col} stroke={`url(#${gZari})`} strokeWidth="1.5" fill={`url(#${gZari})`} fillOpacity="0.45">
                  <polygon points={`${cx},${cy - 22} ${cx + 20},${cy} ${cx},${cy + 22} ${cx - 20},${cy}`} />
                  <circle cx={cx} cy={cy} r="5" fill={border} />
                </g>
              )
            }),
          )}
          <rect x="182" y="92" width="7" height="316" fill={`url(#${gZari})`} />
          <rect x="168" y="92" width="3" height="316" fill={`url(#${gZari})`} />
          {Array.from({ length: 22 }, (_, t) => (
            <line key={t} x1="350" y1={100 + t * 14} x2="386" y2={104 + t * 14} stroke={`url(#${gZari})`} strokeWidth="2.5" strokeLinecap="round" />
          ))}
        </g>
      ) : view === 'fabric' ? (
        /* Diagonal Draped Silk Swatch with Fold Highlights */
        <g>
          <rect width="400" height="500" fill={`url(#${pMotif})`} />
          {[0, 1, 2, 3, 4].map(k => (
            <path
              key={k}
              d={`M-40 ${80 + k * 90} Q 140 ${40 + k * 90}, 240 ${110 + k * 90} T 440 ${90 + k * 90} L 440 ${160 + k * 90} Q 240 ${180 + k * 90}, 120 ${120 + k * 90} T -40 ${150 + k * 90} Z`}
              fill={k % 2 ? '#fff8e6' : '#060a08'}
              fillOpacity={k % 2 ? '0.13' : '0.18'}
            />
          ))}
          <path d="M-20 355 Q 200 325 420 375 L 420 435 Q 200 385 -20 415 Z" fill={`url(#${gZari})`} fillOpacity="0.88" />
        </g>
      ) : (
        /* Graceful Traditional Saree Silhouette (Front / Back / Model / Collection / Heritage) */
        <g>
          {/* Subtle pedestal shadow */}
          <ellipse cx="200" cy="454" rx="108" ry="14" fill="#040807" fillOpacity="0.45" />
          {/* Blouse & neck silhouette */}
          <path d="M168 106 L232 106 L244 156 L156 156 Z" fill={border} stroke={`url(#${gZari})`} strokeOpacity="0.7" strokeWidth="1.2" />
          <circle cx="200" cy="84" r="10" fill="none" stroke={`url(#${gZari})`} strokeWidth="1.5" opacity="0.7" />
          {/* Flowing pleated saree skirt */}
          <path d="M156 156 Q130 285 112 444 L288 444 Q270 285 244 156 Z" fill={`url(#${gBody})`} />
          <path d="M156 156 Q130 285 112 444 L288 444 Q270 285 244 156 Z" fill={`url(#${pMotif})`} />
          {/* Crisp front saree pleats */}
          {[-28, -14, 0, 14, 28].map((dx, k) => (
            <path
              key={k}
              d={`M${196 + dx * .45} 170 L${196 + dx * 1.4} 444`}
              stroke={k % 2 ? '#fff7e0' : '#050807'}
              strokeOpacity={k % 2 ? '0.24' : '0.32'}
              strokeWidth="2.4"
            />
          ))}
          {/* Hem temple zari border */}
          <path d="M114 398 L286 398 L288 444 L112 444 Z" fill={`url(#${gBorder})`} />
          <rect x="114" y="396" width="172" height="5" fill={`url(#${gZari})`} />
          <rect x="112" y="434" width="176" height="8" fill={`url(#${gZari})`} />
          {Array.from({ length: 8 }, (_, k) => (
            <polygon
              key={k}
              points={`${120 + k * 20},397 ${130 + k * 20},381 ${140 + k * 20},397`}
              fill={`url(#${gZari})`}
              fillOpacity="0.92"
            />
          ))}
          {/* Diagonal draped pallu over shoulder */}
          {view === 'back' ? (
            <path d="M156 106 Q204 128 242 212 L272 378 L210 388 Q186 244 148 156 Z" fill={`url(#${gBorder})`} stroke={`url(#${gZari})`} strokeWidth="2.2" />
          ) : (
            <path d="M236 106 Q192 152 146 218 L124 352 L176 342 Q208 232 252 154 Z" fill={`url(#${gBorder})`} stroke={`url(#${gZari})`} strokeWidth="2.2" />
          )}
          <path
            d={view === 'back' ? 'M156 106 Q204 128 242 212 L272 378 L210 388 Q186 244 148 156 Z' : 'M236 106 Q192 152 146 218 L124 352 L176 342 Q208 232 252 154 Z'}
            fill={`url(#${pMotif})`}
          />
          {/* Waistband gold zari accent */}
          <path d="M155 157 Q200 169 245 157" fill="none" stroke={`url(#${gZari})`} strokeWidth="3.2" />
        </g>
      )}

      {/* Subtle gold inner museum border */}
      <rect x="14" y="14" width="372" height="472" fill="none" stroke={`url(#${gZari})`} strokeOpacity="0.45" strokeWidth="1" />
    </svg>
  )
}
