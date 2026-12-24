#!/usr/bin/env node
// Reads a screen recording frame by frame and writes down how its interface moves.
//
//   node motion.mjs study  <video> <out folder>                       everything below, plus report.md
//   node motion.mjs frames <video> <out folder> --from 3.2 --to 3.9   every single frame between two times
//
// "study" writes:
//   report.md      each movement: when, how long, where on screen, what kind of curve
//   overview-*.jpg the whole recording at a glance, 6 frames to a sheet
//   screen-*.png   each settled screen at full size, for reading layout, type and color
//   move-*.png     each movement as a strip of close-up frames
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { ffmpeg, need } from './lib.mjs'

const [mode, videoArg, outArg, ...rest] = process.argv.slice(2)
if (!['study', 'frames'].includes(mode) || !videoArg || !outArg) {
  console.error('Usage: node motion.mjs study <video> <out folder>\n       node motion.mjs frames <video> <out folder> --from <seconds> --to <seconds>')
  process.exit(1)
}
const video = need(videoArg)
const out = resolve(outArg)
mkdirSync(out, { recursive: true })
const opt = (n) => { const i = rest.indexOf(n); return i < 0 ? null : Number(rest[i + 1]) }

async function probe() {
  const { err } = await ffmpeg(['-i', video])
  const v = err.match(/Video:.*?(\d{2,5})x(\d{2,5}).*/)
  if (!v) { console.error(`ERROR: no video in ${basename(video)}`); process.exit(1) }
  const d = err.match(/Duration: (\d+):(\d+):([\d.]+)/)
  let [w, h] = [Number(v[1]), Number(v[2])]
  if (/rotation of -?(90|270)/.test(err)) [w, h] = [h, w]
  const rate = Number(v[0].match(/([\d.]+) fps/)?.[1] ?? v[0].match(/([\d.]+) tbr/)?.[1] ?? 30)
  return { w, h, fps: Math.min(60, Math.max(5, Math.round(rate))), sourceFps: rate, dur: d ? d[1] * 3600 + d[2] * 60 + Number(d[3]) : 0 }
}

const info = await probe()
const { w, h, fps } = info
const sec = (f) => (f / fps).toFixed(2)
const quiet = ['-v', 'error', '-y']

if (mode === 'frames') {
  const from = opt('--from'), to = opt('--to')
  if (!(from >= 0) || !(to > from)) { console.error('ERROR: give --from and --to in seconds, for example --from 3.2 --to 3.9'); process.exit(1) }
  if (to - from > 5) { console.error('ERROR: at most 5 seconds at a time, so the frames stay readable'); process.exit(1) }
  const r = await ffmpeg([...quiet, '-ss', String(from), '-i', video, '-t', String(to - from), '-vf', `fps=${fps},scale='min(640,iw)':-2,tile=3x4:padding=6:color=0x808080`, join(out, 'frames-%02d.png')])
  if (r.code) { console.error(r.err.trim()); process.exit(1) }
  console.log(`Every frame from ${from}s to ${to}s is in ${out} (frames-*.png, 12 to a sheet, left to right, ${(1000 / fps).toFixed(1)} ms apart).`)
  process.exit(0)
}

// ---- study: read small grey frames and compare each with the one before ----
const LIMIT = 600 // seconds
const gw = w >= h ? 256 : Math.max(16, Math.round((256 * w) / h / 2) * 2)
const gh = w >= h ? Math.max(16, Math.round((256 * h) / w / 2) * 2) : 256
const px = gw * gh
const NOISE = 7            // grey levels; below this is compression noise
const MOVING = 0.0006      // share of the screen that must change for a frame to count as moving
const LAG = Math.max(2, Math.round(fps * 0.07)) // compare this many frames apart, so slow starts are seen too

const moves = []
const settled = []         // still stretches: { from, to }
let n = 0, cur = null, stillFrom = 0, tail = Buffer.alloc(0)
const ring = []            // the last LAG frames

function onFrame(f) {
  const i = n++
  ring.push(f)
  if (ring.length <= LAG) return
  const old = ring.shift()
  let hit = 0, x0 = gw, x1 = -1, y0 = gh, y1 = -1
  for (let p = 0; p < px; p++) {
    const d = f[p] - old[p]
    if (d > NOISE || d < -NOISE) {
      hit++
      const x = p % gw, y = (p / gw) | 0
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
    }
  }
  const share = hit / px
  if (share > MOVING) {
    if (!cur) cur = { start: i - LAG, box: [x0, y0, x1, y1], frames: [old, ...ring] }
    else if (cur.frames.length < fps * 6) cur.frames.push(f)
    cur.end = i
    const b = cur.box
    cur.box = [Math.min(b[0], x0), Math.min(b[1], y0), Math.max(b[2], x1), Math.max(b[3], y1)]
  } else if (cur) close()
}

// Average grey difference inside the box that moved.
const apart = (m, p, q) => { let s = 0; for (let y = m.box[1]; y <= m.box[3]; y++) for (let x = m.box[0]; x <= m.box[2]; x++) s += Math.abs(p[y * gw + x] - q[y * gw + x]); return s / ((m.box[2] - m.box[0] + 1) * (m.box[3] - m.box[1] + 1)) }

// Trim the still frames that comparing LAG frames apart adds on both sides.
function close() {
  const m = cur
  cur = null
  if (m.end - m.start + 1 <= m.frames.length) {
    const a = m.frames[0], z = m.frames[m.end - m.start]
    const least = Math.max(0.35, 0.012 * apart(m, a, z))
    let s = 0, e = m.end - m.start
    while (s < e - 1 && apart(m, m.frames[s + 1], a) < least) s++
    while (e > s + 1 && apart(m, m.frames[e - 1], z) < least) e--
    m.frames = m.frames.slice(s, e + 1)
    m.end = m.start + e
    m.start += s
  }
  settled.push({ from: stillFrom, to: m.start, frame: m.frames[0] })
  stillFrom = m.end
  moves.push(m)
}

const read = await ffmpeg(['-v', 'error', '-t', String(LIMIT), '-i', video, '-vf', `fps=${fps},scale=${gw}:${gh}:flags=area,format=gray`, '-f', 'rawvideo', '-'], (d) => {
  tail = tail.length ? Buffer.concat([tail, d]) : d
  while (tail.length >= px) { onFrame(Buffer.from(tail.subarray(0, px))); tail = tail.subarray(px) }
})
if (n < 2) { console.error(`ERROR: could not read frames. ${read.err.trim()}`); process.exit(1) }
if (cur) close()
else settled.push({ from: stillFrom, to: n - 1, frame: ring.at(-1) })

// ---- curve: how much of the change is done at each frame ----
const bez = (a, b, c, d) => (t) => {
  if (t <= 0) return 0
  if (t >= 1) return 1
  let lo = 0, hi = 1, u = t
  for (let k = 0; k < 24; k++) { const x = 3 * u * (1 - u) ** 2 * a + 3 * u * u * (1 - u) * c + u ** 3; if (x < t) lo = u; else hi = u; u = (lo + hi) / 2 }
  return 3 * u * (1 - u) ** 2 * b + 3 * u * u * (1 - u) * d + u ** 3
}
const CURVES = [
  ['constant speed', 'linear', (t) => Math.min(1, Math.max(0, t))],
  ['starts fast, settles gently', 'cubic-bezier(0.33, 1, 0.68, 1)', bez(0.33, 1, 0.68, 1)],
  ['starts very fast, long soft landing', 'cubic-bezier(0.16, 1, 0.3, 1)', bez(0.16, 1, 0.3, 1)],
  ['slow start and slow end', 'cubic-bezier(0.65, 0, 0.35, 1)', bez(0.65, 0, 0.35, 1)],
  ['slow start, abrupt end', 'cubic-bezier(0.32, 0, 0.67, 0)', bez(0.32, 0, 0.67, 0)],
]
function curveOf(m) {
  const N = m.end - m.start
  if (N < 4 || m.frames.length <= N) return null // too short, or longer than was kept
  const a = m.frames[0], z = m.frames[N]
  const dist = (p, q) => { let s = 0; for (let y = m.box[1]; y <= m.box[3]; y++) for (let x = m.box[0]; x <= m.box[2]; x++) { const d = Math.abs(p[y * gw + x] - q[y * gw + x]); if (d > 2) s += d } return s }
  const total = dist(a, z)
  // Something that came and went leaves no difference between the first and last frame.
  const travelled = m.frames.slice(1, N + 1).reduce((s, f, i) => s + dist(f, m.frames[i]), 0)
  if (!total || travelled > total * 2.2) return { shape: null }
  const prog = m.frames.slice(0, N + 1).map((f) => (dist(f, a) / total + 1 - dist(f, z) / total) / 2)
  let best = null
  for (const [say, css, fn] of CURVES) {
    // The first and last frames of a soft curve change too little to see, so the true length can be longer.
    for (let len = N; len <= N * 1.7 + 1; len += 0.5) for (let off = 0; off <= Math.min(3, len - N); off += 0.5) {
      const e = Math.sqrt(prog.reduce((s, p, i) => s + (p - fn((i + off) / len)) ** 2, 0) / prog.length)
      if (!best || e < best.e - 0.0005) best = { say, css, e, ms: Math.round((len / fps) * 1000) }
    }
  }
  return { shape: best.e < 0.05 ? best : null, prog, how: howOf(m, a, prog) }
}
// Does the change cover its whole area at once (a fade), or spread from one side (a slide or a wipe)?
function howOf(m, a, prog) {
  const f = m.frames[Math.max(1, prog.findIndex((p) => p > 0.25))]
  const [bx0, by0, bx1, by1] = m.box
  let x0 = Infinity, x1 = -1, y0 = Infinity, y1 = -1
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) if (Math.abs(f[y * gw + x] - a[y * gw + x]) > NOISE) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  if (x1 < 0) return ''
  const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1, fw = (x1 - x0 + 1) / bw, fh = (y1 - y0 + 1) / bh
  if (fw > 0.88 && fh > 0.88) return 'all at once, like a fade'
  if (fw < fh) return x0 - bx0 < bx1 - x1 ? 'spreads from the left edge' : 'spreads from the right edge'
  return y0 - by0 < by1 - y1 ? 'spreads from the top edge' : 'spreads from the bottom edge'
}

const big = w / gw
const boxPx = (b) => { const x = Math.floor(b[0] * big), y = Math.floor(b[1] * big); return { x, y, w: Math.min(w - x, Math.ceil((b[2] - b[0] + 1) * big)), h: Math.min(h - y, Math.ceil((b[3] - b[1] + 1) * big)) } }
const where = (b) => {
  const cx = (b.x + b.w / 2) / w, cy = (b.y + b.h / 2) / h
  if (b.w > w * 0.85 && b.h > h * 0.7) return 'whole screen'
  const v = cy < 0.36 ? 'top' : cy > 0.64 ? 'bottom' : 'middle', s = cx < 0.36 ? 'left' : cx > 0.64 ? 'right' : 'center'
  return v === 'middle' && s === 'center' ? 'center' : `${v} ${s}`
}
const rows = moves.map((m) => {
  const N = m.end - m.start
  const box = boxPx(m.box)
  const area = (box.w * box.h) / (w * h)
  const c = curveOf(m)
  const instant = N <= 2
  return { from: m.start, to: m.end, seen: Math.round((N / fps) * 1000), box, area, instant, long: N > fps * 1.2, c, score: (instant ? 0.2 : 1) * Math.sqrt(area) }
})

// ---- pictures ----
rmSync(join(out, 'report.md'), { force: true })
const MAXO = 36
const every = Math.max(1, Math.ceil(info.dur || n / fps) / MAXO)
await ffmpeg([...quiet, '-t', String(LIMIT), '-i', video, '-vf', `fps=1/${every.toFixed(3)},scale='min(760,iw)':-2,tile=2x3:padding=8:color=0x808080`, '-q:v', '3', join(out, 'overview-%02d.jpg')])

// A settled screen is worth a full-size still when it lasts a moment and follows a real change.
const stills = settled.filter((s, i) => (s.to - s.from) / fps >= 0.3 && (i === 0 || moves.some((m) => m.end === s.from && (boxPx(m.box).w * boxPx(m.box).h) / (w * h) > 0.04)))
  // The same screen often comes back. Keep it once.
  .filter((s, i, all) => !all.slice(0, i).some((o) => { let c = 0; for (let p = 0; p < px; p++) if (Math.abs(o.frame[p] - s.frame[p]) > NOISE) c++; return c / px < 0.004 }))
  .slice(0, 12)
for (const [i, s] of stills.entries()) {
  s.at = Math.min(s.to - 1, s.from + Math.round(fps * 0.25)) / fps
  s.file = `screen-${String(i + 1).padStart(2, '0')}.png`
  await ffmpeg([...quiet, '-ss', s.at.toFixed(3), '-i', video, '-frames:v', '1', join(out, s.file)])
}

const shown = rows.filter((r) => !r.instant && !r.long).sort((a, b) => b.score - a.score).slice(0, 14).sort((a, b) => a.from - b.from)
for (const [i, r] of shown.entries()) {
  const pad = Math.round(Math.max(24, 0.12 * Math.max(r.box.w, r.box.h)))
  const x = Math.max(0, r.box.x - pad), y = Math.max(0, r.box.y - pad)
  const cw = Math.min(w - x, r.box.w + 2 * pad), ch = Math.min(h - y, r.box.h + 2 * pad)
  const N = r.to - r.from + 1, k = Math.min(9, N), step = (N - 1) / (k - 1 || 1)
  const pick = [...new Set(Array.from({ length: k }, (_, j) => Math.round(j * step)))]
  r.strip = `move-${String(i + 1).padStart(2, '0')}.png`
  r.times = pick.map((p) => `${Math.round((p / fps) * 1000)}`)
  const cols = cw > ch * 2.2 ? 2 : ch > cw * 1.2 ? 5 : 3
  await ffmpeg([...quiet, '-ss', (r.from / fps).toFixed(4), '-i', video, '-t', ((N + 1) / fps).toFixed(4), '-vf', `fps=${fps},select='${pick.map((p) => `eq(n\\,${p})`).join('+')}',crop=${cw}:${ch}:${x}:${y},scale=${Math.round(1500 / cols)}:-2,tile=${cols}x${Math.ceil(pick.length / cols)}:padding=6:color=0x808080`, '-frames:v', '1', join(out, r.strip)])
}

// ---- report ----
const L = []
L.push(`# How ${basename(video)} moves`, '')
L.push(`${w} x ${h}, ${info.dur.toFixed(1)} seconds, read at ${fps} frames a second (one frame = ${(1000 / fps).toFixed(1)} ms).`)
if (info.sourceFps < 25) L.push('', `**Low frame rate.** At ${info.sourceFps} fps a 200 ms animation is only ${Math.round(info.sourceFps * 0.2)} frames, so lengths and curves here are rough. A 60 fps recording reads far better.`)
if (info.dur > LIMIT) L.push('', `Only the first ${LIMIT / 60} minutes were read.`)
L.push('', '## Movements', '')
if (!shown.length) L.push('No clear animation was found. The recording may only show instant changes or scrolling.')
else {
  L.push('| # | At | Length | Where | Size on screen | How | Curve that fits | Close-up |', '|---|---|---|---|---|---|---|---|')
  for (const [i, r] of shown.entries()) {
    const s = r.c?.shape
    L.push(`| ${i + 1} | ${sec(r.from)}s | ${s && s.ms > r.seen * 1.08 ? `${r.seen} ms seen, about ${s.ms} ms in full` : `${r.seen} ms`} | ${where(r.box)} | ${r.box.w} x ${r.box.h} | ${r.c?.how || 'see close-up'} | ${s ? `${s.say}: \`${s.css}\`` : r.c && r.c.prog ? 'no simple curve; look at the frames' : 'comes and goes, or several things at once'} | ${r.strip}, frames at ${r.times.join(', ')} ms |`)
  }
  L.push('', 'Lengths are counted from frames and are usually good to a frame or two; soft slow-starting curves can read up to 15% short. Curves are the closest of five common shapes, worked out from how much of the picture has changed: reliable for one thing fading or sliding, a guess when several things move at once. Look at the close-up before you copy a value.')
}
const inst = rows.filter((r) => r.instant && r.area > 0.01), long = rows.filter((r) => r.long)
if (inst.length) L.push('', '## Changes with no animation', '', ...inst.slice(0, 20).map((r) => `- ${sec(r.from)}s, ${where(r.box)}, ${r.box.w} x ${r.box.h}`), '', 'These matter too: a good interface leaves most things instant.')
if (long.length) L.push('', '## Long stretches of movement', '', ...long.slice(0, 12).map((r) => `- ${sec(r.from)}s to ${sec(r.to)}s, ${where(r.box)}: scrolling, dragging, video or several animations in a row. Use \`motion.mjs frames\` on a short part of it.`))
L.push('', '## Settled screens', '', ...(stills.length ? stills.map((s) => `- ${s.file} at ${s.at.toFixed(2)}s`) : ['None held still long enough. Use the overview sheets.']))
L.push('', `Overview sheets: overview-*.jpg, one frame every ${every.toFixed(1)} s, left to right, top to bottom.`, '')
writeFileSync(join(out, 'report.md'), L.join('\n'))
writeFileSync(join(out, 'moves.json'), JSON.stringify(rows.map((r) => ({ at: Number(sec(r.from)), seen_ms: r.seen, fitted_ms: r.c?.shape?.ms ?? null, curve: r.c?.shape?.css ?? null, box: r.box, instant: r.instant, long: r.long })), null, 1))
console.log(`${shown.length} movements, ${stills.length} settled screens. Read ${join(out, 'report.md')}`)
