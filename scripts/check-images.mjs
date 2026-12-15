import fs from 'node:fs'
import {P,C,SH,slug} from '../src/data.js'
const need=[]
P.forEach(p=>['front','back','pallu','border','fabric','model'].forEach(v=>need.push(`products/${slug(p[0])}/${v}`)))
C.forEach(c=>need.push('collections/'+slug(c[0])))
;[1,2,3].forEach(n=>need.push('hero/slide-'+n))
;['intro-1','intro-2','story','immersive-bg','immersive-fg','trends-centre'].forEach(n=>need.push('editorial/'+n))
SH.forEach(s=>s.ways.forEach(w=>need.push(`products/${slug(P[s.i][0])}/colour-${slug(w[0])}`)))
for(let t=1;t<=3;t++)for(let j=1;j<=3;j++)need.push(`heritage/${t}-${j}`)
fs.mkdirSync('public/images',{recursive:true})
fs.writeFileSync('public/images/MANIFEST.txt',need.map(b=>b+'.jpg').join('\n')+'\n')
const have=need.filter(b=>fs.existsSync(`public/images/${b}.jpg`))
const webp=have.filter(b=>fs.existsSync(`public/images/${b}.webp`))
fs.mkdirSync('src/generated',{recursive:true})
// The app reads this list so it only requests photographs that exist (no 404 noise, placeholders otherwise).
fs.writeFileSync('src/generated/images.json',JSON.stringify(have,null,1)+'\n')
fs.writeFileSync('src/generated/webp.json',JSON.stringify(webp,null,1)+'\n')
console.log(`${have.length}/${need.length} photographs present (${webp.length} WebP). Full list: public/images/MANIFEST.txt`)
