#!/usr/bin/env node
// Colors: reads them from a logo, builds a full light and dark set, and measures every text and background pair.
//
//   node palette.mjs logo  <logo.svg|png|jpg|webp>              the colors in a logo, with how much of it they cover
//   node palette.mjs build --accent "#5b5bd6" --out <folder>    tokens.css, tokens.json and preview.html
//        [--neutral pure|cool|warm|brand]                       tint of the greys (default: brand, barely visible)
//        [--light-only]                                         leave the dark theme out
//   node palette.mjs check "#667085" "#ffffff"                  contrast of one pair
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { ffmpeg, need } from './lib.mjs'

// ---- color math: sRGB <-> OKLCH, WCAG contrast ----
const clamp = (x) => Math.min(1, Math.max(0, x))
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
function hexToRgb(hex) {
  let h = String(hex).trim().replace(/^#/, '')
  if (/^[0-9a-f]{3,4}$/i.test(h)) h = [...h].map((c) => c + c).join('')
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) die(`"${hex}" is not a hex color like #5b5bd6`)
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
}
const toHex = (rgb) => '#' + rgb.map((c) => Math.round(clamp(c) * 255).toString(16).padStart(2, '0')).join('')
function labOf(rgb) {
  const [r, g, b] = rgb.map(lin)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
function labToRgbRaw([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
}
const lch = (hex) => { const [L, a, b] = labOf(hexToRgb(hex)); return { L, C: Math.hypot(a, b), H: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 } }
// Keeps lightness and hue, lowers vividness until a screen can show the color.
function hexOf(L, C, H) {
  const at = (c) => labToRgbRaw([L, c * Math.cos((H * Math.PI) / 180), c * Math.sin((H * Math.PI) / 180)])
  const ok = (rgb) => rgb.every((v) => v >= -0.0005 && v <= 1.0005)
  let lo = 0, hi = C
  if (!ok(at(C))) for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (ok(at(m))) lo = m; else hi = m } else lo = C
  return toHex(at(lo).map((v) => gam(clamp(v))))
}
const lum = (hex) => { const [r, g, b] = hexToRgb(hex).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const STRONG = 0.11 // the least color strength of a mark; below this green, amber and red look washed out
const hueGap = (a, b) => Math.abs(((a - b + 540) % 360) - 180)
const hueName = ({ L, C, H }) => C < 0.03 ? (L > 0.97 ? 'white' : L < 0.2 ? 'black' : 'grey') : [[20, 'pink red'], [40, 'red'], [70, 'orange'], [100, 'amber'], [120, 'yellow'], [160, 'green'], [200, 'teal'], [225, 'petrol or cyan'], [240, 'sky blue'], [275, 'blue'], [300, 'violet'], [330, 'purple'], [360, 'pink']].find(([h]) => H < h)[1]
function die(m) { console.error(`ERROR: ${m}`); process.exit(1) }

// Moves lightness (down for light themes, up for dark) until the color reaches `min` against every background.
function reach({ L, C, H }, backs, min, dir) {
  for (let l = L; l >= 0.08 && l <= 0.99; l += dir * 0.004) { const x = hexOf(l, C, H); if (backs.every((b) => contrast(x, b) >= min + 0.03)) return x }
  return dir < 0 ? '#111111' : '#fafafa'
}

const [mode, ...argv] = process.argv.slice(2)
const opt = (n, d) => { const i = argv.indexOf(n); return i < 0 ? d : argv[i + 1] }

if (mode === 'check') {
  if (argv.length < 2) die('give two colors: text, then background')
  const c = contrast(argv[0], argv[1])
  console.log(`${c.toFixed(2)}:1  body text (4.5): ${c >= 4.5 ? 'pass' : 'FAIL'}   large text and icons (3): ${c >= 3 ? 'pass' : 'FAIL'}`)
} else if (mode === 'logo') await logo(need(argv[0]))
else if (mode === 'build') build()
else { console.error('Usage: palette.mjs logo <file> | build --accent "#hex" --out <folder> [--neutral pure|cool|warm|brand] [--light-only] | check <text> <background>'); process.exit(1) }

async function logo(file) {
  const found = [] // { hex, share }
  if (extname(file).toLowerCase() === '.svg') {
    const svg = readFileSync(file, 'utf8')
    const NAMES = { black: '#000000', white: '#ffffff', red: '#ff0000', blue: '#0000ff', green: '#008000', orange: '#ffa500', yellow: '#ffff00', purple: '#800080' }
    const COLOR = '(#[0-9a-f]{3,8}\\b|rgba?\\([^)]*\\)|black|white|red|blue|green|orange|yellow|purple)'
    const toColor = (v) => {
      v = v.toLowerCase()
      if (NAMES[v]) return NAMES[v]
      if (v[0] === '#') return toHex(hexToRgb(v))
      const n = v.match(/[\d.]+%?/g)?.slice(0, 3)
      return n?.length === 3 ? toHex(n.map((x) => (x.endsWith('%') ? parseFloat(x) / 100 : x / 255))) : null
    }
    const count = new Map()
    const add = (h, n) => h && count.set(h, (count.get(h) || 0) + n)
    const num = (tag, k) => parseFloat(tag.match(new RegExp(`\\s${k}\\s*=\\s*["']\\s*(-?[\\d.]+)`))?.[1] ?? 'NaN')
    const vb = svg.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/)
    const whole = vb ? vb[1] * vb[2] : (parseFloat(svg.match(/<svg[^>]*\swidth=["']([\d.]+)/)?.[1]) || 100) * (parseFloat(svg.match(/<svg[^>]*\sheight=["']([\d.]+)/)?.[1]) || 100)
    // Rough size of a path: the box around its points, times a typical fill.
    const pathArea = (d) => {
      let x = 0, y = 0, sx = 0, sy = 0
      const box = [Infinity, Infinity, -Infinity, -Infinity]
      const see = (px, py) => { box[0] = Math.min(box[0], px); box[1] = Math.min(box[1], py); box[2] = Math.max(box[2], px); box[3] = Math.max(box[3], py) }
      for (const [, c, rest] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
        const n = (rest.match(/-?(?:\d*\.\d+|\d+)(?:e-?\d+)?/gi) || []).map(Number)
        const C = c.toUpperCase(), rel = c !== C, size = { M: 2, L: 2, T: 2, H: 1, V: 1, S: 4, Q: 4, C: 6, A: 7 }[C]
        if (C === 'Z') { x = sx; y = sy; continue }
        if (!size) continue
        for (let i = 0; i + size <= n.length; i += size) {
          const q = n.slice(i, i + size)
          if (C === 'H') x = rel ? x + q[0] : q[0]
          else if (C === 'V') y = rel ? y + q[0] : q[0]
          else { x = (rel ? x : 0) + q[size - 2]; y = (rel ? y : 0) + q[size - 1] }
          if (C === 'M' && i === 0) { sx = x; sy = y }
          see(x, y)
        }
      }
      return box[0] < box[2] ? (box[2] - box[0]) * (box[3] - box[1]) * 0.6 : 0
    }
    for (const [tag, kind] of svg.matchAll(/<(rect|circle|ellipse|path|polygon|polyline|text|g|svg|style|stop|linearGradient|radialGradient)\b[^>]*>/gi)) {
      const fill = tag.match(new RegExp(`(?:fill)\\s*[:=]\\s*["']?\\s*${COLOR}`, 'i'))?.[1]
      const stop = tag.match(new RegExp(`stop-color\\s*[:=]\\s*["']?\\s*${COLOR}`, 'i'))?.[1]
      const stroke = tag.match(new RegExp(`stroke\\s*[:=]\\s*["']?\\s*${COLOR}`, 'i'))?.[1]
      const pts = tag.match(/\spoints\s*=\s*["']([^"']+)/)?.[1]
      const d = tag.match(/\sd\s*=\s*["']([^"']+)/)?.[1]
      const area = kind === 'rect' ? (/width=["'][\d.]+%/.test(tag) ? whole : num(tag, 'width') * num(tag, 'height'))
        : kind === 'circle' ? Math.PI * num(tag, 'r') ** 2 : kind === 'ellipse' ? Math.PI * num(tag, 'rx') * num(tag, 'ry')
          : d ? pathArea(d) : pts ? pathArea('M' + pts) : whole * 0.15
      if (fill) add(toColor(fill), Math.min(whole, area || whole * 0.05))
      if (stop) add(toColor(stop), whole * 0.3)
      if (stroke) add(toColor(stroke), whole * 0.08)
    }
    // Colors set in a <style> block have no shape next to them.
    for (const [, block] of svg.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) for (const m of block.matchAll(new RegExp(`(?:fill|stroke|stop-color)\\s*:\\s*${COLOR}`, 'gi'))) add(toColor(m[1]), whole * 0.2)
    if (/<image\b/i.test(svg)) console.log('Note: this SVG holds a picture inside it. Export it as PNG and run this on the PNG for exact colors.')
    const all = [...count.values()].reduce((a, b) => a + b, 0)
    for (const [hex, n] of count) found.push({ hex, share: n / all })
    console.log(found.length ? 'Colors in the SVG. Their share is estimated from the shapes, so look at the logo and correct it if needed:' : 'No colors are written in this SVG, so it draws in black or in the page\'s text color.')
  } else {
    const S = 160
    const { out, err } = await ffmpeg(['-v', 'error', '-i', file, '-frames:v', '1', '-vf', `scale=${S}:${S}:flags=neighbor,format=rgba`, '-f', 'rawvideo', '-'])
    if (out.length < S * S * 4) die(`could not read that picture. ${err.trim().split('\n').pop()}`)
    const at = (x, y) => { const i = (y * S + x) * 4; return out[i + 3] < 128 ? null : toHex([out[i] / 255, out[i + 1] / 255, out[i + 2] / 255]) }
    const corners = [at(1, 1), at(S - 2, 1), at(1, S - 2), at(S - 2, S - 2)]
    const near = (a, b) => { const p = labOf(hexToRgb(a)), q = labOf(hexToRgb(b)); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }
    const back = corners.every((c) => c && near(c, corners[0]) < 0.03) ? corners[0] : null
    const count = new Map()
    let total = 0
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const h = at(x, y); if (!h || (back && near(h, back) < 0.03)) continue; total++; count.set(h, (count.get(h) || 0) + 1) }
    const groups = []
    for (const [hex, n] of [...count].sort((a, b) => b[1] - a[1])) { const g = groups.find((q) => near(q.hex, hex) < 0.07); if (g) g.n += n; else groups.push({ hex, n }) }
    // A thin blend between two real colors is the soft edge of a shape, not a brand color.
    for (const g of groups.sort((a, b) => b.n - a.n)) if (g.n / total >= 0.03) found.push({ hex: g.hex, share: g.n / total })
    console.log(`Colors in the logo${back ? `, leaving out its ${back} background` : ''}:`)
  }
  found.sort((a, b) => b.share - a.share)
  for (const f of found.slice(0, 8)) { const c = lch(f.hex); console.log(`  ${f.hex}  ${String(Math.round(f.share * 100)).padStart(3)}%  ${hueName(c)}${c.C >= 0.03 ? `, vividness ${c.C.toFixed(2)}` : ''}`) }
  const lead = found.map((f) => ({ ...f, c: lch(f.hex) })).filter((f) => f.c.C >= 0.05).sort((a, b) => b.share * Math.min(b.c.C, 0.15) - a.share * Math.min(a.c.C, 0.15))
  console.log(lead.length ? `\nAccent to start from: ${lead[0].hex}${lead[1] ? `. The other brand colors (${lead.slice(1, 4).map((l) => l.hex).join(', ')}) belong in charts, illustrations or one brand moment, not on more buttons.` : ''}`
    : '\nThis logo has no strong color. Two good routes: keep the interface black, white and grey with a near-black main button (build --accent "#18181b"), or choose one accent that suits the product.')
}

function build() {
  const asked = opt('--accent')
  if (!asked) die('give the main color: --accent "#5b5bd6"')
  const brand = toHex(hexToRgb(asked))
  const dir = resolve(opt('--out', '.'))
  const kind = opt('--neutral', 'brand')
  const lightOnly = argv.includes('--light-only')
  const b = lch(brand)
  const mono = b.C < 0.03
  const tint = { pure: [0, 0], cool: [0.006, 255], warm: [0.006, 75], brand: [mono ? 0 : 0.005, b.H] }[kind]
  if (!tint) die('--neutral takes pure, cool, warm or brand')
  const notes = []
  const grey = (L, k = 1) => hexOf(L, tint[0] * k, tint[1])

  function theme(dark) {
    const t = {}
    const dirn = dark ? 1 : -1
    Object.assign(t, dark
      ? { 'bg-page': grey(0.165), 'bg-surface': grey(0.2), 'bg-raised': grey(0.235), 'bg-subtle': grey(0.225), 'bg-hover': grey(0.26), border: grey(0.3) }
      : { 'bg-page': grey(0.982), 'bg-surface': '#ffffff', 'bg-raised': '#ffffff', 'bg-subtle': grey(0.965), 'bg-hover': grey(0.945), border: grey(0.915) })
    const backs = [t['bg-page'], t['bg-surface'], t['bg-raised'], t['bg-subtle'], t['bg-hover']]
    t['border-control'] = reach({ L: dark ? 0.45 : 0.72, C: tint[0] * 1.5, H: tint[1] }, [t['bg-page'], t['bg-surface']], 3, dirn)
    t.text = dark ? grey(0.95) : grey(0.21, 1.6)
    t['text-secondary'] = reach({ L: dark ? 0.76 : 0.45, C: tint[0] * 2, H: tint[1] }, backs, 5.5, dirn)
    t['text-muted'] = reach({ L: dark ? 0.62 : 0.58, C: tint[0] * 2, H: tint[1] }, backs, 4.5, dirn)

    // A filled color with readable text on it, moved as little as possible from what was asked.
    const solid = (c, name, exact) => {
      const inks = ['#ffffff', dark ? '#0d0d0f' : grey(0.18, 1.6)]
      const good = (hex) => { const i = inks.find((k) => contrast(k, hex) >= 4.5); return i && contrast(hex, t['bg-surface']) >= (dark ? 3 : 1.25) ? i : null }
      const own = exact ?? hexOf(c.L, c.C, c.H)
      if (good(own)) return [own, good(own)]
      for (let d = 0.004; d < 0.6; d += 0.004) for (const s of dark ? [1, -1] : [-1, 1]) {
        const l = c.L + s * d
        if (l < 0.15 || l > 0.95) continue
        const hex = hexOf(l, c.C, c.H)
        if (good(hex)) { if (exact) notes.push(`${dark ? 'Dark' : 'Light'} theme: ${exact} was moved to ${hex}, because text on it, or the button against the page, was too faint. The exact brand color stays in --brand for the logo.`); return [hex, good(hex)] }
      }
      return dark ? ['#fafafa', '#0d0d0f'] : ['#18181b', '#ffffff']
    }
    if (mono) [t.accent, t['on-accent']] = dark ? [grey(0.95), '#0d0d0f'] : [b.L < 0.35 ? brand : grey(0.21), '#ffffff']
    else [t.accent, t['on-accent']] = solid(b, 'accent', brand)
    const a = lch(t.accent)
    const step = t['on-accent'] === '#ffffff' ? -1 : 1 // away from the text, so contrast only grows
    t['accent-hover'] = hexOf(Math.min(0.99, a.L + step * 0.035), a.C, a.H)
    t['accent-press'] = hexOf(Math.min(0.995, a.L + step * 0.07), a.C, a.H)
    t['accent-subtle'] = mono ? t['bg-hover'] : dark ? hexOf(0.28, Math.min(0.06, b.C * 0.4), b.H) : hexOf(0.955, Math.min(0.03, b.C * 0.18), b.H)
    t['accent-text'] = mono ? t.text : reach({ L: dark ? 0.74 : Math.min(b.L, 0.6), C: b.C, H: b.H }, [...backs, t['accent-subtle']], 4.5, dirn)
    t.focus = t['accent-text']
    for (const [name, H, C] of [['success', 152, 0.14], ['warning', 72, 0.13], ['danger', 26, 0.18], ['info', 245, 0.13]]) {
      const [s, on] = solid({ L: name === 'warning' ? 0.78 : dark ? 0.62 : 0.54, C, H }, name)
      t[name] = s; t[`on-${name}`] = on
      t[`${name}-subtle`] = dark ? hexOf(0.28, 0.045, H) : hexOf(0.96, 0.03, H)
      t[`${name}-text`] = reach({ L: dark ? 0.76 : 0.52, C, H }, [t['bg-page'], t['bg-surface'], t['bg-subtle'], t['bg-hover'], t[`${name}-subtle`]], 4.5, dirn)
    }
    // Chart colors: each new one is the candidate furthest from those already chosen, also as seen with red-green color blindness.
    const see = (hex) => {
      const [r, g, bl] = hexToRgb(hex).map(lin)
      const m = ([x, y, z]) => labOf([x, y, z].map((v) => gam(clamp(v))))
      return [m([r, g, bl]), m([0.367322 * r + 0.860646 * g - 0.227968 * bl, 0.280085 * r + 0.672501 * g + 0.047413 * bl, -0.01182 * r + 0.04294 * g + 0.968881 * bl]), m([0.152286 * r + 1.052583 * g - 0.204868 * bl, 0.114503 * r + 0.786281 * g + 0.099216 * bl, -0.003882 * r - 0.048116 * g + 1.051998 * bl])]
    }
    const far = (p, q) => { const x = see(p), y = see(q); return Math.min(...x.map((u, i) => Math.hypot(u[0] - y[i][0], u[1] - y[i][1], u[2] - y[i][2]))) }
    // Marks: the dots, rings, bars and thin lines of a status. Text colors look dull there, so these are as strong as
    // the screen allows, and chosen together so that they stay apart for color-blind people too.
    const grounds = [t['bg-page'], t['bg-surface'], t['bg-subtle'], t['bg-hover']]
    const marks = (hues) => hues.flatMap((H) => (dark ? [0.62, 0.66, 0.7, 0.74, 0.78, 0.82] : [0.46, 0.5, 0.54, 0.58, 0.62, 0.66]).map((L) => hexOf(L, dark ? 0.17 : 0.2, H))).filter((x) => grounds.every((g) => contrast(x, g) >= 3) && lch(x).C >= STRONG)
    let best = { score: -1 }
    for (const s of marks([145, 152, 160, 168])) for (const w of marks([50, 57, 64, 72, 80])) for (const d of marks([18, 24, 28])) {
      const apart = Math.min(far(s, w), far(w, d), far(s, d))
      const score = Math.min(apart, 0.14) + 0.25 * Math.min(lch(s).C, lch(w).C, lch(d).C)
      if (score > best.score) best = { score, apart, s, w, d }
    }
    t['success-mark'] = best.s; t['warning-mark'] = best.w; t['danger-mark'] = best.d
    t['info-mark'] = marks([245, 255])[0]
    if (best.apart < 0.08) notes.push(`${dark ? 'Dark' : 'Light'} theme: success, warning and danger look alike to some color-blind people (distance ${best.apart.toFixed(2)}). Give each its own shape or word.`)
    const pool = []
    for (const L of dark ? [0.6, 0.68, 0.76, 0.84] : [0.42, 0.5, 0.58, 0.65]) for (let H = 0; H < 360; H += 15) { const x = hexOf(L, 0.13, H); if (contrast(x, t['bg-surface']) >= 3) pool.push(x) }
    const chart = [mono ? hexOf(dark ? 0.7 : 0.52, 0.13, 255) : contrast(t.accent, t['bg-surface']) >= 3 ? t.accent : t['accent-text']]
    while (chart.length < 5) chart.push(pool.reduce((best, x) => { const d = Math.min(...chart.map((c) => far(c, x))); return d > best.d ? { x, d } : best }, { d: -1 }).x)
    chart.forEach((c, i) => (t[`chart-${i + 1}`] = c))
    t['chart-quiet'] = reach({ L: dark ? 0.45 : 0.7, C: tint[0] * 2, H: tint[1] }, [t['bg-surface']], 2, dirn)
    return t
  }

  const light = theme(false), dark = theme(true)
  if (lightOnly) notes.splice(0, notes.length, ...notes.filter((n) => !n.startsWith('Dark theme')))
  const pairs = (t) => {
    const p = []
    const add = (f, g, min) => p.push({ text: f, on: g, min, got: contrast(t[f], t[g]) })
    for (const g of ['bg-page', 'bg-surface', 'bg-raised', 'bg-subtle', 'bg-hover']) { add('text', g, 7); add('text-secondary', g, 4.5); add('text-muted', g, 4.5); add('accent-text', g, 4.5) }
    for (const g of ['accent', 'accent-hover', 'accent-press']) add('on-accent', g, 4.5)
    add('accent-text', 'accent-subtle', 4.5); add('text', 'accent-subtle', 4.5)
    add('border-control', 'bg-surface', 3); add('focus', 'bg-page', 3); add('focus', 'bg-surface', 3)
    for (const n of ['success', 'warning', 'danger', 'info']) { add(`on-${n}`, n, 4.5); add(`${n}-text`, `${n}-subtle`, 4.5); add(`${n}-text`, 'bg-surface', 4.5); add(`${n}-text`, 'bg-hover', 4.5); for (const g of ['bg-page', 'bg-surface', 'bg-subtle', 'bg-hover']) add(`${n}-mark`, g, 3) }
    for (let i = 1; i <= 5; i++) add(`chart-${i}`, 'bg-surface', 3)
    return p
  }
  const results = lightOnly ? { light: pairs(light) } : { light: pairs(light), dark: pairs(dark) }
  const bad = Object.entries(results).flatMap(([k, l]) => l.filter((x) => x.got < x.min).map((x) => ({ theme: k, ...x })))

  if (mono) notes.push('The main color is black, white or grey, so buttons are near-black (near-white in the dark theme) and links rely on an underline. Color is left for status and charts.')
  else {
    for (const [n, H] of [['danger (red)', 26], ['success (green)', 152], ['warning (amber)', 72]]) if (hueGap(b.H, H) < 40) notes.push(`The accent sits close to ${n}. Status must always carry an icon or a word as well, and the accent must never mean "${n.split(' ')[0]}".`)
    if (contrast(light.accent, '#ffffff') < 3) notes.push('This accent is pale on white. Filled buttons work because their text is dark, but give them a border or a subtle ground, and never use it for thin lines or text: that is what --accent-text is for.')
  }

  mkdirSync(dir, { recursive: true })
  const vars = (t) => Object.entries(t).map(([k, v]) => `  --${k}: ${v};`).join('\n')
  const css = `/* Built by palette.mjs from ${brand}. Every pair was measured; see tokens.json. */\n:root {\n  color-scheme: light;\n  --brand: ${brand};\n${vars(light)}\n}\n${lightOnly ? '' : `\n.dark,\n[data-theme="dark"] {\n  color-scheme: dark;\n${vars(dark)}\n}\n`}`
  writeFileSync(join(dir, 'tokens.css'), css)
  writeFileSync(join(dir, 'tokens.json'), JSON.stringify({ brand, light, ...(lightOnly ? {} : { dark }), contrast: Object.fromEntries(Object.entries(results).map(([k, l]) => [k, l.map((x) => ({ ...x, got: Number(x.got.toFixed(2)) }))])), notes }, null, 1))
  writeFileSync(join(dir, 'preview.html'), preview(css, light, lightOnly ? null : dark, notes))
  const low = (l) => l.filter((x) => x.min === 4.5).reduce((a, x) => (x.got < a.got ? x : a))
  console.log(`Built from ${brand} (${hueName(b)}).`)
  for (const [k, l] of Object.entries(results)) { const w = low(l); console.log(`  ${k}: ${l.length - bad.filter((x) => x.theme === k).length} of ${l.length} pairs pass. Tightest text pair: ${w.text} on ${w.on}, ${w.got.toFixed(2)}:1`) }
  for (const n of notes) console.log(`  Note: ${n}`)
  console.log(`Wrote tokens.css, tokens.json and preview.html to ${dir}`)
  if (bad.length) { for (const x of bad) console.log(`  FAIL ${x.theme}: ${x.text} on ${x.on} is ${x.got.toFixed(2)}, needs ${x.min}`); process.exit(2) }
}

function preview(css, light, dark, notes) {
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
  const names = ['accent', 'accent-subtle', 'accent-text', 'bg-page', 'bg-subtle', 'border', 'text-muted', 'text', 'success-mark', 'warning-mark', 'danger-mark']
  const pane = (cls, t, title) => `<section class="pane ${cls}"><h2>${title}</h2>
<div class="app"><nav><b>App name</b><a class="on">Overview</a><a>Contacts</a><a>Messages</a><a>Settings</a></nav>
<div class="main"><div class="row between"><h3>Overview</h3><div class="row"><button class="plain">Export</button><button class="main-btn">Add contact</button></div></div>
<label>Search<input placeholder="Name or company"></label>
<div class="chart">${[38, 52, 44, 61, 57, 72, 90].map((v, i) => `<i style="height:${v}%;background:var(--${i === 6 ? 'chart-1' : 'chart-quiet'})"></i>`).join('')}</div>
<table><tr><th>Contact</th><th>Status</th><th class="n">Value</th></tr>
<tr><td>Example contact A</td><td><span class="tag success">Replied</span></td><td class="n">1,240</td></tr>
<tr class="sel"><td>Example contact B</td><td><span class="tag warning">Waiting</span></td><td class="n">860</td></tr>
<tr><td>Example contact C</td><td><span class="tag danger">Bounced</span></td><td class="n">95</td></tr></table>
<div class="marks">${[['success', 82], ['warning', 55], ['danger', 24]].map(([n, v]) => `<div><svg viewBox="0 0 36 36" width="40" height="40" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="none" stroke="var(--border)" stroke-width="3"/><circle cx="18" cy="18" r="15" fill="none" stroke="var(--${n}-mark)" stroke-width="3" stroke-dasharray="${v * 0.942} 95" transform="rotate(-90 18 18)"/></svg><span>${v}%<i style="background:var(--${n}-mark)"></i></span></div>`).join('')}</div>
<p class="note"><b aria-hidden="true">!</b>A problem is written in the text color. Only its sign is red.</p>
<p class="muted">Muted text looks like this. <a class="link">A link looks like this</a>.</p></div></div>
<div class="sw">${names.map((n) => `<div><i style="background:${t[n]}"></i><span>${n}<br>${t[n]}</span></div>`).join('')}</div></section>`
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Color preview</title><style>
${css}
*{box-sizing:border-box}body{margin:0;font:14px/1.5 system-ui,sans-serif;background:#8a8a8a}.wrap{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr))}
.pane{background:var(--bg-page);color:var(--text);padding:24px}h2{font-size:14px;font-weight:500;color:var(--text-secondary);margin:0 0 12px}h3{font-size:20px;line-height:1.2;font-weight:600;margin:0}
.app{display:grid;grid-template-columns:132px minmax(0,1fr);border:1px solid var(--border);border-radius:12px;overflow:hidden;background:var(--bg-surface)}nav{background:var(--bg-subtle);padding:16px 8px;display:grid;gap:2px;align-content:start}nav b{padding:0 8px 12px}nav a{padding:6px 8px;border-radius:6px;color:var(--text-secondary)}nav .on{background:var(--accent-subtle);color:var(--accent-text);font-weight:500}
.main{padding:20px;display:grid;gap:16px}.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.between{justify-content:space-between}button{font:inherit;font-weight:500;padding:7px 12px;border-radius:8px;border:1px solid transparent}.main-btn{background:var(--accent);color:var(--on-accent)}.main-btn:hover{background:var(--accent-hover)}.main-btn:active{background:var(--accent-press)}.plain{background:var(--bg-surface);color:var(--text);border-color:var(--border-control)}.plain:hover{background:var(--bg-hover)}:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
label{display:grid;gap:4px;font-weight:500}input{font:inherit;padding:7px 10px;border-radius:8px;border:1px solid var(--border-control);background:var(--bg-surface);color:var(--text)}input::placeholder{color:var(--text-muted)}
.chart{height:96px;display:flex;gap:6px;align-items:end}.chart i{flex:1;border-radius:4px 4px 0 0}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:8px;border-bottom:1px solid var(--border)}th{font-weight:500;color:var(--text-muted)}.n{text-align:right;font-variant-numeric:tabular-nums}.sel{background:var(--accent-subtle)}
.tag{display:inline-flex;align-items:center;gap:6px;padding:2px 9px;border-radius:99px;border:1px solid var(--border);font-weight:500}.tag::before{content:"";width:7px;height:7px;border-radius:50%}${['success', 'warning', 'danger'].map((n) => `.${n}::before{background:var(--${n}-mark)}`).join('')}.note{margin:0;padding:10px 12px;border-radius:8px;background:var(--bg-subtle)}.marks{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.marks div{display:flex;gap:10px;align-items:center;font-weight:500}.marks span{flex:1}.marks i{display:block;height:2px;margin-top:4px}.note b{color:var(--danger-mark);margin-right:6px}.muted{color:var(--text-muted);margin:0}.link{color:var(--accent-text);text-decoration:underline}
.sw{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:12px;margin-top:20px}.sw div{display:flex;gap:8px;align-items:center;font-size:12px;line-height:1.35}.sw i{width:32px;height:32px;border-radius:8px;border:1px solid var(--border);flex:none}.notes{padding:20px 24px;background:#fff;color:#222;margin:0}
</style><div class="wrap">${pane('', light, 'Light')}${dark ? pane('dark', dark, 'Dark') : ''}</div>${notes.length ? `<ul class="notes">${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</html>`
}
