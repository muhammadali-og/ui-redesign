#!/usr/bin/env node
// Counts what a project's interface code uses, and lists what the interface can do, so a redesign can prove
// it became more consistent and lost nothing.
//
//   node inventory.mjs <project or src folder> --save before.json
//   node inventory.mjs <project or src folder> --compare before.json     exit code 2 when something is gone
//
// It reads text only and knows the usual ways to write things. It cannot see a button that is still in the code but
// no longer works, or an unusual way to call the server: click those. It says so when it found nothing of a kind.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'

const [root, ...rest] = process.argv.slice(2)
if (!root || root.startsWith('-')) { console.error('Usage: node inventory.mjs <folder> [--save file.json | --compare file.json]'); process.exit(1) }
const base = resolve(root)
const opt = (n) => { const i = rest.indexOf(n); return i < 0 ? null : rest[i + 1] }
const SKIP = /^(\..+|node_modules|graphify-out|dist|build|out|coverage|vendor|Pods|ios|android|ui-references|__tests__|__snapshots__)$/
const CODE = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.vue', '.svelte', '.astro', '.html', '.htm', '.ejs', '.erb', '.php', '.hbs', '.jinja', '.swift', '.kt', '.dart'])
const STYLE = new Set(['.css', '.scss', '.sass', '.less', '.pcss'])
const files = [], notRead = []
;(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    let s; try { s = statSync(p) } catch { continue }
    if (s.isDirectory()) { if (!SKIP.test(name)) walk(p); else if (/^(build|out|dist|vendor|ios|android)$/.test(name)) notRead.push(relative(base, p).replace(/\\/g, '/')) } else if (s.size < 600000 && !/\.(min|test|spec|stories|d)\.[a-z]+$/.test(name) && (CODE.has(extname(name)) || STYLE.has(extname(name)))) files.push(p)
  }
})(base)
if (!files.length) { console.error(`ERROR: no interface code found in ${base}`); process.exit(1) }

const tally = () => new Map()
const add = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n)
const look = { colors: tally(), fontSizes: tally(), fonts: tally(), radii: tally(), shadows: tally(), durations: tally(), spacing: tally() }
const flags = { 'transition: all': 0, 'emoji in interface code': 0, 'gradient text': 0, 'looping pulse or bounce': 0, 'focus outline removed': 0, 'negative or huge z-index': 0 }
const has = { focusVisible: false, reducedMotion: false, tokens: 0 }
const can = { routes: tally(), calls: tally(), uses: tally(), handlers: tally(), fields: tally(), links: tally(), labels: tally(), opens: tally() }

const code = []          // cleaned text of every file, for the second pass
const loaded = []        // fonts the project really loads
const each = (text, re, fn) => { for (const m of text.matchAll(re)) fn(m) }
const VERSION = 3
// The value of an attribute that starts at i: "...", '...' or {...}.
function value(text, i) {
  const open = text[i]
  if (open !== '{') { const e = text.indexOf(open, i + 1); return e < 0 ? '' : text.slice(i + 1, e) }
  for (let d = 0, j = i; j < Math.min(text.length, i + 4000); j++) { if (text[j] === '{') d++; else if (text[j] === '}' && !--d) return text.slice(i + 1, j) }
  return ''
}
const PLAIN = /^(if|for|while|switch|catch|function|return|async|await|void|typeof|new|String|Number|Boolean|(e|ev|event|evt|\$event|console|Math|JSON|Object|Array|Date|window|document)\..*|.*\.(map|filter|find|forEach|some|every|includes|join|split|trim|slice|toString|preventDefault|stopPropagation|focus|blur))$/
// Every function that an event calls, not only the first: closing a menu often comes before the real action.
function called(v) {
  const names = [...v.matchAll(/(?<![\w$.])([A-Za-z_$][\w$.]*)\s*\(/g)].map((m) => m[1]).filter((n) => !PLAIN.test(n))
  return names.length ? names : (v.replace(/^\s*(async\s*)?(\([^)]*\)|\w+)\s*=>\s*/, '').match(/[A-Za-z_$][\w$.]*/g) || []).filter((n) => !PLAIN.test(n)).slice(0, 1)
}
// A function that talks to a server: fetch, axios, or the project's own helper when it is given a path.
const TYPE = '(?:<[^()]{0,200}>)?\\(\\s*'
const SERVER = `(?:\\b(?:fetch|axios(?:\\.\\w+)?|api(?:\\.\\w+)?|request|\\$fetch|http\\.\\w+|useSWR|ky\\.\\w+)${TYPE}["'\`](?:\\$\\{[^}]*\\})?|\\b[\\w$]*(?:[Ff]etch|[Rr]equest|[Aa]pi|[Hh]ttp|[Cc]lient)[\\w$]*(?:\\.\\w+)?${TYPE}["'\`](?=/|https?:|\\$\\{)(?:\\$\\{[^}]*\\})?)`
const PATHISH = /^[/\w:.\-[\]*$(){}?=&]+$/

for (const f of files) {
  const raw = readFileSync(f, 'utf8')
  if (/\.(m?js|css)$/.test(f) && raw.length > 2000 && raw.length / raw.split('\n').length > 400) { notRead.push(relative(base, f).replace(/\\/g, '/')); continue } // packed by a tool
  const text = raw.replace(/(^|[\s{};,()>])\/\*[\s\S]*?\*\//g, '$1').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '')
  code.push({ f, text })
  each(text, /@font-face\s*\{[^}]*font-family\s*:\s*["']?([^;"'}]+)/gi, (m) => loaded.push(m[1].trim().toLowerCase()))
  each(text, /fonts\.googleapis\.com[^"')\s]*|@fontsource[\w/-]*|next\/font[\s\S]{0,300}|expo-google-fonts\/[\w-]+|fonts\.bunny\.net[^"')\s]*|fontshare[^"')\s]*/gi, (m) => loaded.push(m[0].toLowerCase()))
  const token = (m) => /--[\w-]+\s*:\s*$/.test(text.slice(Math.max(0, m.index - 60), m.index))
  // look
  each(text, /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b(?!["']?\s*\))|(?:rgba?|hsla?|oklch)\([^)]*\)/gi, (m) => { if (m[0].includes('var(') || /[&]$/.test(text[m.index - 1] || '')) return; if (token(m)) has.tokens++; else add(look.colors, m[0].toLowerCase().replace(/\s+/g, '')) })
  each(text, /\b(?:bg|text|border|from|to|via|ring|fill|stroke)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g, (m) => add(look.colors, m[0].replace(/^(bg|text|border|from|to|via|ring|fill|stroke)-/, '')))
  each(text, /font-?size["']?\s*[:=]\s*["'{]*\s*([\d.]+(?:px|rem|em|pt)?)/gi, (m) => add(look.fontSizes, m[1]))
  each(text, /\btext-(xs|sm|base|lg|[2-9]?xl|\[[\d.]+(?:px|rem)\])(?![\w-])/g, (m) => add(look.fontSizes, m[1]))
  each(text, /font-?family["']?\s*[:=]\s*["'{]*([^;"'}\n]+)/gi, (m) => { if (!/var\(|inherit/.test(m[1])) add(look.fonts, m[1].split(',')[0].trim()) })
  each(text, /border-?radius["']?\s*[:=]\s*["'{]*\s*([\d.]+(?:px|rem|em|%)?)/gi, (m) => add(look.radii, m[1]))
  each(text, /\brounded(?:-[trbl]{1,2})?-(none|sm|md|lg|[2-4]?xl|full|\[[^\]]+\])/g, (m) => add(look.radii, m[1]))
  each(text, /box-?shadow["']?\s*:\s*["']?([^;"'\n}]+)/gi, (m) => { if (!/var\(|none/.test(m[1])) add(look.shadows, m[1].trim()) })
  each(text, /\bshadow-(sm|md|lg|xl|2xl|\[[^\]]+\])/g, (m) => add(look.shadows, m[1]))
  each(text, /(?:transition|animation)(?:-duration)?["']?\s*:\s*["']?([^;"'}\n]+)/gi, (m) => each(m[1], /(?<![\w.-])([\d.]+m?s)\b/g, (d) => add(look.durations, d[1])))
  each(text, /\bduration-(\d+|\[[^\]]+\])/g, (m) => add(look.durations, m[1]))
  each(text, /(?:^|[\s;{"'])(?:padding|margin|gap|row-gap|column-gap)(?:-?(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?["']?\s*:\s*["']?([^;"'}\n]+)/gi, (m) => each(m[1], /(?<![\w.-])(\d+(?:\.\d+)?)px/g, (d) => { if (d[1] !== '0') add(look.spacing, d[1] + 'px') }))
  each(text, /\b(?:p|m|gap|space)[trblxyse]?-\[(\d+px)\]/g, (m) => add(look.spacing, m[1]))
  each(text, /transition(?:-property)?["']?\s*:\s*["']?all\b|\btransition-all\b/g, () => flags['transition: all']++)
  if (CODE.has(extname(f))) each(text, /\p{Extended_Pictographic}/gu, (m) => { if (!/[©®™↔↕]/.test(m[0])) flags['emoji in interface code']++ })
  each(text, /background-clip["']?\s*:\s*["']?text|\bbg-clip-text\b/g, () => flags['gradient text']++)
  each(text, /\banimate-(?:pulse|bounce|ping)\b|animation[^;\n]*infinite/g, () => flags['looping pulse or bounce']++)
  each(text, /outline\s*:\s*(?:none|0)\b|\boutline-none\b/g, () => flags['focus outline removed']++)
  each(text, /z-?index["']?\s*:\s*["']?(-?\d+)|\bz-\[(\d+)\]/gi, (m) => { const n = Number(m[1] ?? m[2]); if (n < -1 || n > 1000) flags['negative or huge z-index']++ })
  if (/focus-visible/.test(text)) has.focusVisible = true
  if (/prefers-reduced-motion|motion-reduce|useReducedMotion|reduceMotion|disableAnimations/.test(text)) has.reducedMotion = true
  // what it can do
  if (CODE.has(extname(f))) {
    each(text, /<Route\b[^>]*\bpath=["'{]+([^"'}]+)/g, (m) => add(can.routes, m[1]))
    each(text, /\bpath:\s*["'`]([^"'`]*)["'`]/g, (m) => PATHISH.test(m[1]) && add(can.routes, m[1]))
    each(text, /[{,]\s*["'](\/[\w/:.-]*)["']\s*:|\bpath(?:name)?\s*===?\s*["'`](\/[\w/:.-]*)["'`]/g, (m) => add(can.routes, m[1] || m[2]))
    const rel = relative(base, f).replace(/\\/g, '/')
    if (/(^|\/)(app|pages|routes)\//.test(rel) && /(page|index|route|\+page|_layout|\[[^\]]+\]|[\w-]+)\.(jsx?|tsx?|vue|svelte|astro)$/.test(rel) && !/(^|\/)(components|lib|utils|hooks)\//.test(rel)) add(can.routes, 'file ' + rel)
    each(text, new RegExp(`(${SERVER})([^"'\`$]+)`, 'g'), (m) => {
      let path = m[2], first = ''
      if (/^(GET|POST|PUT|PATCH|DELETE)$/i.test(path)) { first = path; path = text.slice(m.index + m[0].length, m.index + m[0].length + 200).match(/^["'`]\s*,\s*["'`]([^"'`$]+)/)?.[1] || '' } // request('DELETE', '/x')
      if (!PATHISH.test(path)) return
      const how = first || m[1].match(/\.(post|put|patch|delete|del)\b/i)?.[1] || text.slice(m.index, m.index + 200).match(/^[^)]*(?:\bmethod:\s*|,\s*)["'`](GET|POST|PUT|PATCH|DELETE)["'`]/i)?.[1] || ''
      add(can.calls, `${how.toUpperCase()} ${path}`.trim())
    })
    each(text, /\b(?:supabase|db|client)\s*\.from\(["'`]([^"'`]+)/g, (m) => add(can.calls, 'table ' + m[1]))
    // React onX={}, Svelte on:x={}, Vue and Alpine @x="" and v-on:x="", Angular (x)="", plain onx=""
    each(text, /(?<![\w$])(?:on[A-Z]\w+|on:\w+|@[a-z][\w.:-]*|v-on:[\w.:-]+|\([a-z][\w.]*\)|on(?:click|submit|change|input|key\w+))=(?=["'{])/g, (m) => called(value(text, m.index + m[0].length)).forEach((n) => add(can.handlers, n)))
    each(text, /addEventListener\(\s*["'](\w+)["']\s*,\s*(?!async\b|function\b)([A-Za-z_$][\w$.]*)?/g, (m) => add(can.handlers, `${m[1]} ${m[2] || '(inline)'}`))
    each(text, /<(?:input|select|textarea|(?:[A-Z]\w*)?(?:Input|Select|Textarea|Checkbox|Switch|Field|Controller|Picker|RadioGroup))\b(?:=>|[^>])*?\b(?:name|id)=["'{]+([\w.\-[\]]+)/g, (m) => add(can.fields, m[1]))
    each(text, /\bregister\(\s*["'`]([\w.[\]]+)|\bformControlName=["']([\w.]+)|\bv-model(?:\.\w+)*=["']([\w.]+)|\bbind:(?:value|checked)=\{([\w.]+)|\[\(ngModel\)\]=["']([\w.]+)/g, (m) => add(can.fields, m[1] || m[2] || m[3] || m[4] || m[5]))
    each(text, /<((?:[A-Z]\w*)?(?:Dialog|Modal|Drawer|Sheet|Popover|Menu|Combobox|Select|Tooltip|Accordion|Collapsible|Tabs)|dialog|details)\b(?!\.)|\brole=["'](dialog|alertdialog|menu|listbox|tablist)["']|\b(toast)(?:\.\w+)?\(/g, (m) => add(can.opens, m[3] ? 'toast messages' : `${m[1] || m[2]} in ${rel}`))
    each(text, /<\w+\b[^>]*\bid=["']([\w-]+)["'][^>]*\s(?:hidden|popover)\b/g, (m) => add(can.opens, `#${m[1]} in ${rel}`))
    each(text, /\b(?:href|to)=["']([^"'#]+)["']/g, (m) => !/\.(css|ico|png|svg|woff2?)$/.test(m[1]) && add(can.links, m[1]))
    each(text, /<(?:button|Button)\b(?:=>|[^>])*>([^<{]{2,40})</g, (m) => { const t = m[1].replace(/[^\p{L}\p{N} ]/gu, '').trim().toLowerCase(); if (t) add(can.labels, t) })
  }
}

// Functions that reach the server, and which files use them. A call that is replaced by a stub shows up here.
const NET = new RegExp(`\\b(?:fetch|axios(?:\\.\\w+)?|\\$fetch|ky\\.\\w+|http\\.\\w+)\\s*\\(|\\.from\\(["'\`]|\\.rpc\\(|${SERVER}`)
for (const { f, text } of code) {
  if (!CODE.has(extname(f)) || !NET.test(text)) continue
  each(text, /export\s+(?:const|let|async\s+function|function)\s+([A-Za-z_$][\w$]*)/g, ([, name]) => {
    if (/^[A-Z]/.test(name)) return // a component, not a data function
    for (const o of code) {
      if (o.f === f || !CODE.has(extname(o.f))) continue
      const body = o.text.replace(/import\s[^;]*?from\s*["'][^"']+["']/g, '')
      const used = new Set([...body.matchAll(new RegExp(`(?<![\\w$.])${name.replace(/\$/g, '\\$')}(?:\\.\\w+)?(?![\\w$])`, 'g'))].map((m) => m[0])) // also api.deleteContact
      for (const u of used) add(can.uses, `${u} used in ${relative(base, o.f).replace(/\\/g, '/')}`)
    }
  })
}
const generic = /^(system-ui|-apple-system|blinkmacsystemfont|ui-[\w-]+|sans-serif|serif|monospace|segoe ui|arial|helvetica|helvetica neue|roboto mono|georgia|times new roman|times|courier new|courier|verdana|tahoma|menlo|consolas|monaco)$/i
const all = code.map((c) => c.text).join('\n')
each(all, /--[\w-]*font[\w-]*\s*:\s*["']?([^;,"'}\n]+)/gi, (m) => { if (!/var\(|[\d.]+(px|rem|em)|^\d+$/.test(m[1])) add(look.fonts, m[1].trim()) })
const unloaded = [...look.fonts.keys()].filter((n) => !generic.test(n) && !loaded.some((l) => l.includes(n.toLowerCase()) || l.replace(/[+_-]/g, ' ').includes(n.toLowerCase())))

const top = (m, n = 8) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} (${v})`).join(', ')
const pack = (o) => Object.fromEntries(Object.entries(o).map(([k, m]) => [k, Object.fromEntries(m)]))
const now = { version: VERSION, files: files.length, look: pack(look), flags, has, can: pack(can) }

const NAMES = { colors: 'different colors written in code', fontSizes: 'different text sizes', fonts: 'fonts', radii: 'corner sizes', shadows: 'shadows', durations: 'animation lengths', spacing: 'spacing values in px' }
const CAN = { routes: 'screens', calls: 'data calls', uses: 'places that use a data call', handlers: 'actions', fields: 'form fields', links: 'links', labels: 'button labels', opens: 'parts that open or switch' }
const saved = opt('--compare')
const MAIN = ['routes', 'calls', 'handlers', 'fields']
const size = (c, k) => Object.keys(c[k] ?? {}).length
const none = (c) => MAIN.filter((k) => !size(c, k) && !(k === 'calls' && size(c, 'uses'))).map((k) => CAN[k])
if (notRead.length) console.log(`Not read, because a tool usually makes them: ${notRead.slice(0, 12).join(', ')}. If people wrote one of them, give that folder to this script too.\n`)
if (!saved) {
  console.log(`${files.length} files read in ${base}\n\nHow it looks now`)
  for (const [k, m] of Object.entries(look)) console.log(`  ${String(m.size).padStart(4)} ${NAMES[k]}${m.size ? `: ${top(m)}` : ''}`)
  console.log(`  ${String(has.tokens).padStart(4)} colors already defined as tokens`)
  for (const [k, n] of Object.entries(flags)) if (n) console.log(`  ${String(n).padStart(4)} x ${k}`)
  if (unloaded.length) console.log(`       fonts named, but not loaded anywhere in this folder: ${unloaded.join(', ')}. If nothing else loads them, most people see a fallback`)
  if (!has.focusVisible) console.log('       no :focus-visible style found')
  if (!has.reducedMotion) console.log('       no reduced-motion support found')
  console.log('\nWhat it can do (this must survive the redesign)')
  for (const [k, m] of Object.entries(can)) console.log(`  ${String(m.size).padStart(4)} ${CAN[k]}${m.size ? `: ${top(m, 12)}` : ''}`)
  if (can.opens.size) console.log(`\nParts that open or switch. Each one belongs on the coverage list, because these are what a redesign forgets:\n${[...can.opens.keys()].sort().map((k) => `  - ${k}`).join('\n')}`)
  if (none(now.can).length) console.log(`\nNOTHING FOUND of: ${none(now.can).join(', ')}. If the app has some, this script does not know how they are written here, and cannot protect them. Write your own list of them in BRIEF.md now.`)
  if (opt('--save')) { writeFileSync(opt('--save'), JSON.stringify(now, null, 1)); console.log(`\nSaved to ${opt('--save')}`) }
} else {
  const old = JSON.parse(readFileSync(saved, 'utf8'))
  if (old.version !== VERSION) { console.error('ERROR: that file was saved by another version of this script. Save it again from the old code, then compare.'); process.exit(1) }
  console.log('Loose values written straight into the code, before and after (0 is the goal; values in tokens are not counted)')
  for (const k of Object.keys(look)) console.log(`  ${NAMES[k].padEnd(34)} ${String(Object.keys(old.look[k]).length).padStart(4)} -> ${look[k].size}`)
  for (const k of Object.keys(flags)) if (old.flags[k] || flags[k]) console.log(`  ${k.padEnd(34)} ${String(old.flags[k]).padStart(4)} -> ${flags[k]}`)
  console.log(`  ${'focus style / reduced motion'.padEnd(34)} ${old.has.focusVisible ? 'yes' : 'no'}/${old.has.reducedMotion ? 'yes' : 'no'} -> ${has.focusVisible ? 'yes' : 'no'}/${has.reducedMotion ? 'yes' : 'no'}`)
  console.log(`  ${'colors defined as tokens'.padEnd(34)} ${String(old.has.tokens).padStart(4)} -> ${has.tokens}`)
  if (unloaded.length) console.log(`  Fonts named, but not loaded anywhere in this folder: ${unloaded.join(', ')}`)
  let gone = 0
  const still = (name) => new RegExp(`(?<![\\w$])${name.replace(/[$.]/g, '\\$&')}(?![\\w$])`).test(all)
  const moved = []
  console.log('\nGone since the start')
  for (const k of ['routes', 'calls', 'uses', 'handlers', 'fields', 'links', 'labels', 'opens']) {
    let lost = Object.keys(old.can[k] ?? {}).filter((x) => !can[k].has(x))
    if (k === 'handlers') { moved.push(...lost.filter((x) => still(x.split(' ').pop()))); lost = lost.filter((x) => !moved.includes(x)) }
    if (k === 'uses') { // used from another file now: fine, but say so
      const names = new Set([...can.uses.keys()].map((x) => x.split(' ')[0]))
      moved.push(...lost.filter((x) => names.has(x.split(' ')[0])))
      lost = lost.filter((x) => !names.has(x.split(' ')[0]))
    }
    if (lost.length) { if (!['labels', 'links', 'opens'].includes(k)) gone += lost.length; console.log(`  ${CAN[k]}: ${lost.slice(0, 30).join(', ')}`) }
  }
  if (moved.length) console.log(`  Moved, so check by hand that each still does its job: ${moved.slice(0, 30).join(', ')}`)
  console.log(gone ? `\nMissing from the code: ${gone}. Each one must be found under a new name, put back, or agreed with the user.` : '  No screens, data calls, actions or form fields. (Renamed labels, links and parts that open, if any, are listed above.)')
  const blind = none(old.can)
  if (blind.length) console.log(`\nThis proves nothing about: ${blind.join(', ')}. None were found at the start. Go through your own list by hand.`)
  process.exit(gone || blind.length === MAIN.length ? 2 : 0)
}
