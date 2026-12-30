// Draws the sunflower logo: node scripts/sunflower_logo.mjs
// Writes public/favicon.svg and src/components/logo-mark.ts, so the two never drift apart.
// Made to look like an old seed-packet print: no two petals alike, veins along each petal, light from
// the upper left, colour printed slightly off its lines, worn ink and one faded, tea-stained side.
import { writeFileSync } from 'node:fs'

// Fixed seed: the same flower every run
let seed = 41
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const vary = (n) => (rnd() * 2 - 1) * n
const f = (n) => String(+n.toFixed(1)).replace(/^(-?)0\./, '$1.')
const INK = '#1f2a24'
const OFF = 'translate(.5 .35)' // the colour plate, a hair off the line plate

function petal(deg, len, width, fill, veins) {
  const bend = vary(1.5)
  const l = width * (1 + vary(0.16))
  const r = width * (1 + vary(0.16))
  const tip = -len
  const body = tip + 8
  const shape = `M${f(-l * 0.42)}-8C${f(-l * 1.05)} ${f(-8 + body * 0.38)} ${f(-l * 0.95 + bend * 0.5)} ${f(-8 + body * 0.74)} ${f(bend)} ${f(tip)}C${f(r * 0.95 + bend * 0.5)} ${f(-8 + body * 0.7)} ${f(r * 1.05)} ${f(-8 + body * 0.34)} ${f(r * 0.42)}-8Z`
  // The side turned away from the light carries more lines
  const a = (deg * Math.PI) / 180
  const dark = Math.cos(a) + Math.sin(a) > 0 ? 1 : -1
  let lines = ''
  for (let i = 0; i < veins; i++) {
    const at = dark * (-0.28 + (i / (veins - 1)) * 0.95) + vary(0.07)
    const side = at < 0 ? l : r
    const end = (1 - Math.abs(at) * 0.55) * (0.62 + rnd() * 0.28)
    lines += `M${f(at * side * 0.42)}-9Q${f(at * side * 1.05)} ${f(-8 + body * 0.45)} ${f(at * side * 0.55 + bend * end)} ${f(-8 + body * end)}`
  }
  const turn = `rotate(${f(deg)})`
  return `<path transform="${OFF}${turn}" d="${shape}" fill="${fill}"/><g transform="${turn}"><path d="${lines}" stroke-width="${(0.26 + rnd() * 0.12).toFixed(2)}"/><path d="${shape}" stroke-width="${(0.5 + rnd() * 0.25).toFixed(2)}"/></g>`
}

function ring(count, start, len, width, fills, veins) {
  const at = Array.from({ length: count }, (_, i) => i)
  // Petals overlap in no particular order
  at.sort(() => rnd() - 0.5)
  return at
    .map((i) => petal(start + (i * 360) / count + vary(4.5), len * (1 + vary(0.075)), width, fills[Math.floor(rnd() * fills.length)], veins))
    .join('')
}

function disc() {
  const edge = Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * Math.PI * 2
    const r = 10.7 + vary(0.45)
    return `${f(Math.cos(a) * r)} ${f(Math.sin(a) * r)}`
  })
  const groups = { '#8a4a16': '', '#d58c12': '', '#f5b21a': '' }
  for (let i = 2; i < 150; i++) {
    const d = 0.83 * Math.sqrt(i)
    const a = i * 2.39996
    const x = Math.cos(a) * d + vary(0.12)
    const y = Math.sin(a) * d + vary(0.12)
    // Lit from the upper left, dark in the middle where the seeds are still closed
    const light = (-x - y) / 14 + d / 11 + vary(0.18)
    const color = light > 0.85 ? '#f5b21a' : light > 0.42 ? '#d58c12' : '#8a4a16'
    groups[color] += `M${x.toFixed(2)} ${y.toFixed(2)}h.01`
  }
  const seeds = Object.entries(groups)
    .map(([c, d]) => `<path d="${d}" stroke="${c}" stroke-width="${{ '#8a4a16': 0.85, '#d58c12': 1, '#f5b21a': 1.1 }[c]}" stroke-linecap="round"/>`)
    .join('')
  return `<path d="M${edge.join('L')}Z" fill="#43190f" stroke-width=".8"/>${seeds}`
}

const filter = [
  '<filter id="sf-print" x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB">',
  // Ink edges that spread a little into the paper
  '<feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="7" result="grain"/>',
  '<feDisplacementMap in="SourceGraphic" in2="grain" scale=".7" xChannelSelector="R" yChannelSelector="G" result="ink"/>',
  // Specks where the ink never took, gathered in patches
  '<feTurbulence type="fractalNoise" baseFrequency=".07" numOctaves="2" seed="4" result="patch"/>',
  '<feTurbulence type="fractalNoise" baseFrequency="1.5" numOctaves="2" seed="23" result="dust"/>',
  '<feComposite in="dust" in2="patch" operator="arithmetic" k2=".5" k3=".5" result="mix"/>',
  '<feColorMatrix in="mix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -14 0 9.6" result="worn"/>',
  '<feComposite in="ink" in2="worn" operator="in" result="print"/>',
  // One sun-faded area and one tea stain, both with a dried edge
  '<feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="4" seed="27" result="cloud"/>',
  '<feColorMatrix in="cloud" values="0 0 0 0 .97 0 0 0 0 .9 0 0 0 0 .72 14 0 0 0 -8" result="fade"/>',
  '<feColorMatrix in="cloud" values="0 0 0 0 .42 0 0 0 0 .2 0 0 0 0 .05 0 16 0 0 -8.8" result="tea"/>',
  '<feComponentTransfer in="fade" result="fade2"><feFuncA type="linear" slope=".26"/></feComponentTransfer>',
  '<feComponentTransfer in="tea" result="tea2"><feFuncA type="linear" slope=".34"/></feComponentTransfer>',
  '<feMerge result="age"><feMergeNode in="fade2"/><feMergeNode in="tea2"/></feMerge>',
  '<feComposite in="age" in2="print" operator="atop"/></filter>',
].join('')

const art =
  ring(15, 11, 30.2, 4.3, ['#d98f10', '#cf8410', '#e09a16'], 5) + ring(17, 0, 27, 4.1, ['#f5b21a', '#f7bb2e', '#efa814'], 5) + disc()
const mark = `<defs>${filter}</defs><g filter="url(#sf-print)"><g transform="translate(32 32)" fill="none" stroke="${INK}" stroke-width=".5" stroke-linejoin="round" stroke-linecap="round">${art.replaceAll(/(<path transform="[^"]+" d="[^"]+" fill="[^"]+")/g, '$1 stroke="none"')}</g></g>`

const root = (path) => new URL(`../${path}`, import.meta.url)
writeFileSync(root('public/favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${mark}</svg>\n`)
writeFileSync(root('src/components/logo-mark.ts'), `// Generated by scripts/sunflower_logo.mjs. Edit that, not this.\nexport const MARK =\n  '${mark}'\n`)
console.log(mark.length, 'bytes')
