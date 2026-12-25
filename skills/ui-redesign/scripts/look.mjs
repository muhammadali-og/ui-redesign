#!/usr/bin/env node
// Looks at the running web app: pictures of every screen, measured problems, and how smoothly it moves.
//
//   node look.mjs login <pages.json>                 sign in once; the sign-in is kept beside pages.json
//   node look.mjs shots <pages.json> <out folder>    a picture of every page, plus one sheet with all of them
//   node look.mjs check <pages.json>                 contrast, names, keyboard, overflow, errors, generic looks
//   node look.mjs feel  <pages.json> <out folder>    each move: what animates, how long, dropped frames, a slow-motion strip
//   node look.mjs tasks <pages.json> --save before-tasks.json      does the main tasks and writes down what the app sent,
//   node look.mjs tasks <pages.json> --compare before-tasks.json   downloaded and stored; later: is it still the same?
//   node look.mjs sweep <pages.json> --save before-sweep.json      follows the links and presses every tab, sort, filter,
//   node look.mjs sweep <pages.json> --compare before-sweep.json   menu and export; lists errors, old and new apart
//   node look.mjs seen  <COVERAGE.md> <folder with pictures>       which rows have no picture, which pictures no row
//   node look.mjs pair  <before folder> <after folder> <out.jpg>    the same screens side by side
//
//   --widths 1440,390   --themes light,dark   --only home,contacts   --full (whole page, not just the first screen)
//   --reduced (feel: with reduced motion)     shots also takes one .html file in place of pages.json
//
// pages.json is described in references/looking.md. Requests that write data (POST, PUT, PATCH, DELETE) are blocked
// unless the file says "writes": true. NOT blocked: links that change something with a plain GET, live connections
// (WebSocket), and the sign-in steps of "login". So still use test data.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { freemem } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { die, fromKit, need, openBrowser } from './lib.mjs'

const [mode, ...argv] = process.argv.slice(2)
const NEEDS_VALUE = ['--widths', '--themes', '--only', '--save', '--compare']
const plain = argv.filter((a, i) => !a.startsWith('--') && !NEEDS_VALUE.includes(argv[i - 1]))
const list = (n, d) => { const i = argv.indexOf(n); return i < 0 ? d : (argv[i + 1] || '').split(',').map((s) => s.trim()).filter(Boolean) }
const opt = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1] || die(`${n} needs a file name`) }
for (const a of argv) if (a.startsWith('--') && ![...NEEDS_VALUE, '--full', '--reduced'].includes(a)) die(`unknown option ${a}`)

const MODES = { login, shots, check, feel, tasks, sweep, seen, pair }
if (!MODES[mode]) { console.error('Usage: node look.mjs login|shots|check|feel|tasks|sweep <pages.json> [out folder] | seen <COVERAGE.md> <pictures> | pair <before> <after> <out.jpg>'); process.exit(1) }

const WIDTHS = list('--widths', mode === 'shots' ? ['1440', '390'] : ['1440']).map(Number)
const THEMES = list('--themes', ['light'])
const ONLY = list('--only', null)
if (WIDTHS.some((w) => !(w >= 200))) die('--widths takes numbers, for example 1440,390')
if (['feel', 'tasks', 'sweep'].includes(mode) && WIDTHS.length > 1) die(`${mode} takes one width`)
if (THEMES.some((t) => !['light', 'dark'].includes(t))) die('--themes takes light, dark or both')
const heightFor = (w) => (w < 500 ? 844 : w < 1000 ? 1024 : w <= 1366 ? 768 : w <= 1500 ? 900 : 1080)

let file, conf, state
if (mode === 'shots' && /\.html?$/i.test(plain[0] || '')) {
  file = need(plain[0]); state = ''
  conf = { base: 'file://', pages: { [basename(file).replace(/\.html?$/i, '')]: pathToFileURL(file).href } }
} else if (!['pair', 'seen'].includes(mode)) {
  file = need(plain[0])
  try { conf = JSON.parse(readFileSync(file, 'utf8')) } catch (e) { die(`${basename(file)} is not valid JSON: ${e.message}`) }
  if (!/^https?:\/\//.test(conf.base || '')) die('pages.json needs "base", for example "http://localhost:3000"')
  state = join(dirname(file), 'signin.json')
}
const pick = (o, what) => {
  const all = Object.entries(o || {})
  const got = ONLY ? all.filter(([k]) => ONLY.includes(k)) : all
  if (!got.length) die(`nothing to do: "${what}" in pages.json is empty${ONLY ? ' or has none of the names after --only' : ''}`)
  return got.map(([name, v]) => ({ name, ...(typeof v === 'string' ? { path: v } : v) }))
}

const steps = (x) => [].concat(x ?? []) // one step may be written without a list
const address = (path) => new URL(/^[a-z]+:\/\//i.test(path) ? path : conf.base.replace(/\/+$/, '') + '/' + path.replace(/^\/+/, ''))
const writes = () => conf.writes === true && mode !== 'sweep' // a sweep presses things nobody chose
// "allow" is for a POST that only reads. The path must be the same, and a GraphQL change is never let through.
const onlyReads = (r) => r.method() === 'POST' && steps(conf.allow).includes(new URL(r.url()).pathname) && !/\bmutation\b|persistedQuery/.test(r.postData() || '')

const blocked = new Set(), live = new Set()
async function context(browser, { width, theme = 'light', reducedMotion = 'no-preference', page = {} }) {
  const c = await browser.newContext({
    storageState: existsSync(state) && !page.signedOut ? state : undefined, viewport: { width, height: heightFor(width) }, colorScheme: theme,
    reducedMotion, isMobile: width < 500, hasTouch: width < 500,
    serviceWorkers: writes() ? 'allow' : 'block', // a service worker sends requests that cannot be stopped here
    bypassCSP: mode === 'check', // or a strict page refuses the style that the keyboard check needs
  })
  // Apps that keep the theme in localStorage: "dark": { "theme": "dark" } in pages.json.
  if (conf[theme]) await c.addInitScript((o) => { for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v) }, conf[theme])
  if (!writes()) await c.route('**/*', (route) => {
    const r = route.request()
    if (['GET', 'HEAD', 'OPTIONS'].includes(r.method()) || onlyReads(r)) return route.fallback()
    blocked.add(`${r.method()} ${new URL(r.url()).pathname}`)
    // A classic form is a page load. "aborted" leaves the page as it is; the other one shows the browser's error page.
    return route.abort(r.isNavigationRequest() ? 'aborted' : 'blockedbyclient')
  })
  // "fake": answers for this page only, to see it empty, broken, slow or overfull.
  for (const [path, f] of Object.entries(page.fake || {})) await c.route((u) => u.pathname === path, async (route) => {
    if (f.delay) await new Promise((r) => setTimeout(r, f.delay))
    const answer = f.status || f.body !== undefined ? route.fulfill({ status: f.status || 200, contentType: 'application/json', body: JSON.stringify(f.body ?? { error: 'Test error' }) }) : route.fallback()
    await answer.catch(() => {}) // the page may be closed by now
  })
  return c
}
function sayBlocked() {
  if (blocked.size) console.log(`\nBlocked because it could change data: ${[...blocked].join(', ')}\n"Failed to fetch" errors on those pages are left out, because the blocking causes them. If one of these only reads (a search) or renews the sign-in, add its exact path to "allow".${mode === 'sweep' ? '' : ' With throwaway data, set "writes": true.'}`)
  if (live.size && !writes()) console.log(`\nNOT blocked, because it is a live connection: ${[...live].join(', ')}\nIf the app sends its actions this way, a click here really does what it says. Use test data only.`)
}

// A step is a selector to click, or {"type": [selector, text]}, {"press": "Escape"}, {"hover": selector}, {"wait": ms}.
async function step(p, s) {
  if (typeof s === 'string') return p.locator(s).first().click({ timeout: 6000 }).catch((e) => {
    const why = /intercepts pointer events/.test(e.message) ? 'something else covers it' : /outside of the viewport/.test(e.message) ? 'it is off the screen' : /waiting for locator/.test(e.message) && !/resolved to/.test(e.message) ? 'it is not on the page' : e.message.split('\n')[0]
    throw new Error(`cannot press ${s}: ${why}`)
  })
  if (s.type) {
    const [sel, text] = s.type
    const value = text.startsWith('$') ? process.env[text.slice(1)] ?? die(`${text} is not set in the environment`) : text
    return p.locator(sel).first().fill(value, { timeout: 6000 })
  }
  if (s.press) return p.keyboard.press(s.press)
  if (s.hover) return p.locator(s.hover).first().hover({ timeout: 6000 })
  if (s.wait) return p.waitForTimeout(s.wait)
  throw new Error(`unknown step ${JSON.stringify(s)}`)
}

// Waits for data, fonts and entrance animations, but never long: live apps are never quiet.
async function settle(p) {
  await p.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {})
  await p.evaluate(() => Promise.race([
    Promise.all([document.fonts.ready, ...document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))]),
    new Promise((r) => setTimeout(r, 2500)),
  ])).catch(() => {})
  await p.waitForTimeout(150)
}

// Opens a page and returns what went wrong on the way.
async function visit(c, page, path = page.path) {
  const p = await c.newPage()
  const wrong = []
  let stopped = false
  const add = (t) => { if (!/ERR_BLOCKED_BY_CLIENT/.test(t) && !wrong.includes(t)) wrong.push(t) }
  p.on('requestfailed', (r) => { if (/BLOCKED_BY_CLIENT/.test(r.failure()?.errorText)) stopped = true })
  p.on('websocket', (w) => { const u = new URL(w.url()); if (!/hmr|sockjs-node|livereload/i.test(u.href) && !(u.pathname.endsWith('/') && u.searchParams.has('token'))) live.add(u.host + u.pathname) })
  p.on('pageerror', (e) => add(`script error: ${e.message.split('\n')[0].slice(0, 160)}`))
  p.on('console', (m) => m.type() === 'error' && add(`console: ${m.text().split('\n')[0].slice(0, 160)}`))
  const url = address(path)
  const res = await p.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 30000 })
  if (res && res.status() >= 400) add(`the server answered ${res.status()}`)
  await settle(p)
  const at = (u) => u.pathname.replace(/\/$/, '') + (/^#!?\//.test(url.hash) ? u.hash.split('?')[0] : '')
  const now = new URL(p.url())
  if (at(now) !== at(url)) add(`ended up on ${at(now) || '/'} instead of ${at(url) || '/'}${existsSync(state) ? ' (if that is the sign-in page, run "look.mjs login" again)' : ' (not signed in? run "look.mjs login")'}`)
  const expected = [...steps(page.expect).map(String), ...Object.values(page.fake || {}).filter((f) => f.status >= 400).map((f) => `status of ${f.status}`)]
  return { p, wrong: () => wrong.filter((t) => !(stopped && /failed to fetch|network ?error|load failed/i.test(t)) && !expected.some((x) => t.includes(x))) }
}
// How far the page scrolls sideways, and the main area inside it, because many apps scroll there instead.
const tooWide = (p) => p.evaluate(() => {
  const page = document.documentElement.scrollWidth - document.documentElement.clientWidth
  const main = [...document.querySelectorAll('body *')].filter((e) => e.clientWidth > innerWidth * 0.6 && e.clientHeight > innerHeight * 0.6 && /auto|scroll/.test(getComputedStyle(e).overflowX)).map((e) => e.scrollWidth - e.clientWidth)
  // The innermost thing that sticks out, unless a box around it cuts it off or scrolls.
  let out = null
  if (page > 0) for (const e of document.querySelectorAll('body *')) {
    if (e.getBoundingClientRect().right <= document.documentElement.clientWidth + 1 || (out && !out.contains(e))) continue
    let n = e.parentElement
    while (n && n !== document.body && getComputedStyle(n).overflowX === 'visible') n = n.parentElement
    if (!n || n === document.body) out = e
  }
  const name = out && `${out.tagName.toLowerCase()}${out.id ? `#${out.id}` : out.classList[0] ? `.${out.classList[0]}` : ''}${out.innerText?.trim() ? ` "${out.innerText.trim().split('\n')[0].slice(0, 30)}"` : ''}`
  return { page, main: Math.max(0, ...main), out: name ? `, because of ${name}` : '' }
})
const SIDEWAYS = 'too wide inside its main area, which scrolls sideways: fine for a board or a wide table, wrong for the rest'

// Runs jobs a few at a time, or one by one when memory is short.
async function lanes(jobs, work) {
  const queue = [...jobs]
  await Promise.all(Array.from({ length: freemem() > 3e9 ? 3 : 1 }, async () => { for (let j; (j = queue.shift()); ) await work(j) }))
}

// ---- login ----
async function login() {
  const auto = conf.login?.steps
  const browser = await openBrowser({ headless: !!auto })
  const c = await browser.newContext(auto ? {} : { viewport: null })
  const p = await c.newPage()
  const save = async () => writeFileSync(state, JSON.stringify(await c.storageState({ indexedDB: true })), { mode: 0o600 })
  await p.goto(address(conf.login?.path || '/').href)
  if (auto) {
    await settle(p) // a form pressed before its script is ready sends the password in the address
    const from = p.url()
    for (const s of auto) await step(p, s)
    // Signed in means that the last field (the password) is gone. A new address alone can also be "/login?error=1".
    const field = auto.findLast((s) => s.type)?.type[0]
    await (field ? p.locator(field).first().waitFor({ state: 'hidden', timeout: 15000 }) : p.waitForURL((u) => u.href !== from, { timeout: 15000 })).catch(() => {})
    await settle(p)
    if (field ? await p.locator(field).first().isVisible() : p.url() === from) die('the sign-in page is still there after the steps, so nothing was saved')
    await save()
    await browser.close()
  } else {
    console.log('A browser window is open. Sign in there, wait for the first screen, then close the window.')
    let open = true
    browser.on('disconnected', () => (open = false))
    c.on('page', () => {})
    while (open && c.pages().length) { await save().catch(() => {}); await new Promise((r) => setTimeout(r, 1000)) }
    if (open) await browser.close()
  }
  console.log(`Sign-in saved to ${state}. Treat it like a password: keep it out of git, and delete it when the redesign is done.`)
}

// ---- shots ----
async function shots() {
  const out = resolve(plain[1] || die('give a folder for the pictures'))
  mkdirSync(out, { recursive: true })
  const pages = pick(conf.pages, 'pages')
  const browser = await openBrowser()
  const problems = [], made = []
  await lanes(THEMES.flatMap((theme) => WIDTHS.flatMap((width) => pages.map((page) => ({ theme, width, page })))), async ({ theme, width, page }) => {
    const c = await context(browser, { width, theme, page })
    const name = `${page.name}-${width}-${theme}`
    try {
      const { p, wrong } = await visit(c, page)
      for (const s of steps(page.click)) { await step(p, s); await settle(p) }
      const over = await tooWide(p), full = argv.includes('--full') || !!page.full
      if (over.page > 0) problems.push(`${name}: ${over.page}px too wide, so the page scrolls sideways${over.out}`)
      else if (over.main > 1) problems.push(`${name}: ${over.main}px ${SIDEWAYS}`)
      if (full) { // apps that scroll inside a box: make the window tall enough for it
        const rest = await p.evaluate(() => Math.max(0, ...[...document.querySelectorAll('body *')].filter((e) => e.clientHeight > innerHeight * 0.6 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.scrollHeight - e.clientHeight)))
        if (rest) await p.setViewportSize({ width, height: Math.min(8000, heightFor(width) + rest) })
      }
      await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' }).catch(() => {})
      await p.screenshot({ path: join(out, `${name}.png`), fullPage: full })
      made.push({ name, theme, width })
      problems.push(...wrong().map((w) => `${name}: ${w}`))
    } catch (e) { problems.push(`${name}: NO PICTURE, ${e.message.split('\n')[0]}`) }
    await c.close()
  })
  for (const theme of THEMES) for (const width of WIDTHS) {
    const some = pages.map((x) => `${x.name}-${width}-${theme}`).filter((n) => made.some((m) => m.name === n))
    if (some.length > 1) await sheet(browser, out, `${ONLY ? 'some' : 'sheet'}-${width}-${theme}.jpg`, some.map((n) => ({ label: n, src: `${n}.png` })), width < 500 ? 5 : 3, width < 500 ? 300 : 620)
  }
  await browser.close()
  console.log(`${made.length} of ${THEMES.length * WIDTHS.length * pages.length} pictures in ${out}`)
  console.log(problems.length ? `\nProblems:\n  ${problems.sort().join('\n  ')}` : 'No page errors and nothing too wide.')
  sayBlocked()
  if (made.length < THEMES.length * WIDTHS.length * pages.length) process.exitCode = 2
}

// Several pictures on one sheet, drawn by the browser itself.
async function sheet(browser, folder, name, items, cols, cell) {
  const esc = (s) => s.replace(/[&<>"]/g, (x) => `&#${x.charCodeAt(0)};`)
  const html = join(folder, `.${name}.html`)
  writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:12px;background:#777;font:14px system-ui;color:#fff;display:grid;grid-template-columns:repeat(${cols},${cell}px);gap:12px;width:max-content;align-items:start}img{width:100%;display:block;margin-top:4px}</style>${items.map((i) => `<div>${esc(i.label)}<img src="${esc(i.src)}"></div>`).join('')}`)
  const p = await browser.newPage({ viewport: { width: cols * (cell + 12) + 12, height: 600 } })
  await p.goto(pathToFileURL(html).href, { waitUntil: 'load' })
  await p.screenshot({ path: join(folder, name), type: 'jpeg', quality: 82, fullPage: true })
  await p.close()
  rmSync(html)
}

// ---- pair ----
async function pair() {
  if (!plain[2]) die('usage: look.mjs pair <before folder> <after folder> <out.jpg>')
  const [before, after, out] = [need(plain[0]), need(plain[1]), resolve(plain[2])]
  const pics = (d) => readdirSync(d).filter((f) => f.endsWith('.png'))
  const both = pics(before).filter((f) => pics(after).includes(f) && (!ONLY || ONLY.some((o) => f.startsWith(o))))
  if (!both.length) die('the two folders have no pictures with the same name')
  const browser = await openBrowser()
  mkdirSync(dirname(out), { recursive: true })
  await sheet(browser, dirname(out), basename(out), both.flatMap((f) => [{ label: `Before: ${f}`, src: pathToFileURL(join(before, f)).href }, { label: 'After', src: pathToFileURL(join(after, f)).href }]), 2, 900)
  await browser.close()
  console.log(`${both.length} screens side by side in ${out}`)
}

// ---- check ----
async function check() {
  const axe = fromKit('axe-core').source
  const pages = pick(conf.pages, 'pages')
  const browser = await openBrowser()
  const fix = new Map(), look = new Map(), sizes = new Map(), spots = new Map()
  const note = (m, what, where) => m.set(what, (m.get(what) || new Set()).add(where))
  let done = 0
  const total = pages.length * THEMES.length
  await lanes(THEMES.flatMap((theme) => pages.map((page) => ({ theme, page }))), async ({ theme, page }) => {
    const where = `${page.name}${THEMES.length > 1 ? ` (${theme})` : ''}`
    const c = await context(browser, { width: WIDTHS[0], theme, reducedMotion: 'reduce', page })
    try {
      const { p, wrong } = await visit(c, page)
      for (const s of steps(page.click)) { await step(p, s); await settle(p) }
      await p.evaluate(axe)
      const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], rules: { 'target-size': { enabled: true } }, resultTypes: ['violations', 'incomplete'] }))
      for (const v of r.violations) for (const n of v.nodes) {
        const d = n.any[0]?.data, faint = v.id === 'color-contrast' && d
        const what = faint ? `text too faint: ${d.fgColor} on ${d.bgColor} is ${d.contrastRatio}:1 and needs ${d.expectedContrastRatio}` : v.help
        note(fix, what, where)
        spots.set(what, [...(spots.get(what) || []), n.target.join(' ')])
      }
      const unsure = r.incomplete.find((v) => v.id === 'color-contrast')?.nodes.length
      if (unsure) note(look, `${unsure} texts lie over a picture, a gradient or see-through layers, so contrast could not be measured: check them by eye`, where)
      const seen = await p.evaluate(signs)
      for (const [k, v] of Object.entries(seen.sizes)) sizes.set(k, (sizes.get(k) || 0) + v)
      seen.found.forEach((f) => note(look, f, where))
      if (theme === THEMES[0]) {
        const { bad, all } = await keyboard(p)
        for (const w of bad) note(fix, w, where)
        if (!all) note(look, `more than ${TABS} controls: only the first ${TABS} were tried with the keyboard`, where)
      }
      let last = null
      for (const w of [...new Set([...WIDTHS, 390, 320])].sort((a, b) => b - a)) {
        await p.setViewportSize({ width: w, height: heightFor(w) })
        await p.waitForTimeout(300)
        const over = await tooWide(p)
        if (over.page > 0 && over.out !== last) note(fix, `${over.page}px too wide at ${w}px, so the page scrolls sideways${over.out}`, where)
        else if (over.main > 1 && last !== 'main') { note(look, `at ${w}px it is ${over.main}px ${SIDEWAYS}`, where); last = 'main'; continue }
        if (over.page > 0) last = over.out
        if (w > 390 && w !== WIDTHS[0]) (await p.evaluate(signs)).found.filter((f) => /cut off|text field/.test(f)).forEach((f) => note(look, `at ${w}px: ${f}`, where))
      }
      wrong().forEach((w) => note(fix, w, where))
      done++
    } catch (e) { note(fix, `NOT CHECKED: ${e.message.split('\n')[0]}`, where) }
    await c.close()
  })
  await browser.close()
  const print = (title, m) => { if (m.size) console.log(`\n${title}\n${[...m].map(([k, v]) => `  - ${k}\n      on ${[...v].join(', ')}${spots.has(k) ? `; ${spots.get(k).length} places, such as ${[...new Set(spots.get(k))].slice(0, 2).join(' and ')}` : ''}`).join('\n')}`) }
  console.log(`${done} of ${total} pages checked at ${WIDTHS[0]}px, and for things that stick out at ${[...new Set([...WIDTHS, 390, 320])].join(', ')}px.`)
  print('To fix', fix)
  print('To look at (signs of a generic look; a reason can make each of them right)', look)
  const s = [...sizes].sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))
  console.log(`\nText sizes on screen: ${s.map(([k, n]) => `${k} (${n})`).join(', ')}${s.length > 8 ? '. More than 8 is too many.' : ''}`)
  if (!fix.size) console.log('\nNothing measured is wrong. That does not prove the app is easy to use or good to look at.')
  sayBlocked()
  process.exitCode = fix.size ? 2 : 0
}

// Tabs through the page: can you always see where you are?
const TABS = 80
async function keyboard(p) {
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' }).catch(() => {})
  await p.evaluate(() => { document.activeElement?.blur?.() })
  const bad = new Set()
  let ends = 0, all = false
  for (let i = 0; i < TABS; i++) {
    await p.keyboard.press('Tab')
    const r = await p.evaluate(() => {
      let e = document.activeElement
      while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement
      if (!e || e === document.body) return 'end'
      if (e.matches('iframe,nextjs-portal') || e.closest('[aria-hidden=true]') || e.getRootNode().host?.matches('nextjs-portal')) return 'skip' // another page, a developer tool, a focus guard
      if (window.__seen?.has(e)) return 'again'
      ;(window.__seen ??= new Set()).add(e)
      // A ring can be on the control, on a sibling drawn for it, or on the box around it.
      const root = e.getRootNode()
      const near = [e, e.nextElementSibling, e.parentElement, e.parentElement?.parentElement, root.host].filter(Boolean)
      const read = () => near.flatMap((n) => [null, '::before', '::after'].map((x) => { const s = getComputedStyle(n, x); return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor, s.color, s.textDecorationLine].join() })).join('|')
      const b = e.getBoundingClientRect(), on = read()
      const spots = [[0.5, 0.5], [0.05, 0.1], [0.95, 0.1], [0.05, 0.9], [0.95, 0.9]].map(([x, y]) => root.elementFromPoint(b.left + b.width * x, b.top + b.height * y))
      e.blur()
      const off = read()
      const name = `${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') || e.innerText || e.name || e.id || '').trim().slice(0, 30)}"`
      return { name, same: on === off, hidden: b.width > 1 && spots.every((s) => s && !e.contains(s) && !s.contains(e)) }
    })
    if (r === 'skip') continue
    // The first end may come early, because a click or autofocus put the start in the middle of the page.
    if (r === 'again' || (r === 'end' && ends++)) { all = true; break }
    if (r === 'end') continue
    if (r.same) bad.add(`no visible keyboard focus on ${r.name}`)
    if (r.hidden) bad.add(`${r.name} has the keyboard focus while something covers it`)
  }
  return { bad, all }
}

// Runs in the page. Finds what makes an app screen look machine-made or unfinished.
function signs() {
  const found = [], sizes = {}
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const rgb = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#0000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
  const hue = ([r, g, b]) => { const M = Math.max(r, g, b), d = M - Math.min(r, g, b); return { d, h: d ? (60 * (M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 360) % 360 : 0 } }
  const shown = (e) => e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false && e.getBoundingClientRect().width > 0
  const all = [...document.body.querySelectorAll('*')].filter((e) => !e.closest('svg') && shown(e))
  const css = new Map(all.map((e) => [e, getComputedStyle(e)]))
  const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim()
  const line = (s, side) => parseFloat(s[`border${side}Width`]) > 0 && rgb(s[`border${side}Color`])[3] > 0.03
  const shadow = (s) => s.boxShadow !== 'none' && s.boxShadow.split(/,(?![^(]*\))/).some((x) => !/rgba\(0, 0, 0, 0\)|transparent/.test(x)) // Tailwind writes "no shadow" as see-through ones
  const boxed = (e) => { const s = css.get(e), r = e.getBoundingClientRect(); return r.width >= 160 && r.height >= 80 && parseFloat(s.borderTopLeftRadius) >= 6 && ((line(s, 'Top') && line(s, 'Bottom')) || shadow(s)) }
  const tints = {}, sentences = [], stripes = [], holes = [], cut = [], tight = []
  let nested = 0, icons = 0
  for (const e of all) {
    const s = css.get(e), text = own(e), r = e.getBoundingClientRect()
    if (text) sizes[s.fontSize] = (sizes[s.fontSize] || 0) + 1
    if (/\d/.test(text) && text.length < 24 && s.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) cut.push(text)
    if (e.matches('textarea,input:is(:not([type]),[type=text],[type=search],[type=email],[type=password],[type=url],[type=tel]):not([maxlength="1"])') && r.width > 4 && r.width < 70) tight.push(Math.round(r.width))
    const ink = hue(rgb(s.color)), back = rgb(s.backgroundColor)
    // A small rounded tag with a pale ground and text of the same color.
    if (e.innerText?.trim() && r.height <= 34 && r.width <= 220 && parseFloat(s.borderTopLeftRadius) >= 4 && back[3] > 0 && !e.closest('button,a,input,select,[role=button],[role=tab]')) {
      const b = hue(back)
      if (b.d > 6 && ink.d > 50 && Math.abs(((b.h - ink.h + 540) % 360) - 180) < 40) (tints[Math.round(ink.h / 40)] ??= []).push(e.innerText.trim().slice(0, 20))
    }
    if (text.length >= 45 && ink.d > 90 && !e.closest('a,button')) sentences.push(text.slice(0, 50))
    for (const side of ['Left', 'Top']) if (parseFloat(s[`border${side}Width`]) >= 3 && parseFloat(s.borderRightWidth) <= 1 && parseFloat(s.borderBottomWidth) <= 1 && hue(rgb(s[`border${side}Color`])).d > 60 && r.width > 120 && r.height > 30) stripes.push((e.innerText || '').trim().slice(0, 40))
    if (boxed(e)) { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) if (css.has(n) && boxed(n)) { nested++; break } }
    if (e.matches('button,a[href],[role=button]') && !e.innerText?.trim() && e.querySelector('svg,img,i')) icons++
    // Cards next to each other that end at different heights leave holes.
    const kids = [...e.children].filter((k) => css.has(k) && boxed(k))
    if (kids.length > 1) {
      const rows = {}
      for (const k of kids) { const q = k.getBoundingClientRect(); (rows[Math.round(q.top / 8)] ??= []).push(q.height) }
      for (const hs of Object.values(rows)) if (hs.length > 1 && Math.max(...hs) - Math.min(...hs) > 24) holes.push(Math.round(Math.max(...hs) - Math.min(...hs)))
    }
  }
  if (cut.length) found.push(`${cut.length} figures are cut off, such as "${cut[0]}"`)
  if (tight.length) found.push(`a text field is only ${Math.min(...tight)}px wide`)
  const hues = Object.values(tints)
  if (hues.length > 1) found.push(`pale tags with text in the same color, in ${hues.length} colors (${hues.map((t) => `"${t[0]}"`).join(', ')}): the component library default. Calmer: text color, a hairline, and one small colored dot`)
  if (sentences.length) found.push(`whole sentences in color: "${sentences[0]}": keep words in the text color and color only the sign`)
  if (stripes.length) found.push(`a colored stripe on the edge of a box: "${stripes[0]}"`)
  if (holes.length) found.push(`cards side by side with different heights, up to ${Math.max(...holes)}px apart: rows with shared columns leave no holes`)
  if (nested > 2) found.push(`${nested} boxes inside boxes: one frame is enough, use space or a line inside`)
  if (icons) found.push(`${icons} buttons or links that are only an icon: would a new user know what each one does?`)
  if (document.querySelectorAll('h1').length !== 1) found.push(`${document.querySelectorAll('h1').length} main headings (h1); one per screen is right`)
  return { found, sizes }
}

// ---- feel ----
const LAYOUT = /^(width|height|(min|max)-?(width|height)|top|left|right|bottom|inset|margin|padding|border-?\w*-?width|font-?size|line-?height|gap|grid|flex|all$)/i
async function feel() {
  const out = resolve(plain[1] || die('give a folder for the strips'))
  mkdirSync(out, { recursive: true })
  const moves = pick(conf.moves, 'moves')
  const browser = await openBrowser()
  const reduced = argv.includes('--reduced')
  const lines = [], warn = []
  for (const m of moves) {
    const c = await context(browser, { width: WIDTHS[0], theme: THEMES[0], reducedMotion: reduced ? 'reduce' : undefined, page: m })
    try {
      const open = async () => { const { p } = await visit(c, m); for (const s of steps(m.first)) { await step(p, s); await settle(p) } return p }
      const runs = []
      // Some moves work only once on the same data (reconnect, delete the last one): keep what was measured.
      for (let i = 0; i < 3; i++) try { const p = await open(); runs.push(await timed(c, p, m)); await p.close() } catch (e) { if (!runs.length) throw e; break }
      const mid = runs.sort((a, b) => a.missed - b.missed)[runs.length >> 1]
      const anims = runs.map((r) => r.anims).sort((a, b) => b.length - a.length)[0]
      const ms = Math.max(0, ...anims.map((a) => a.end)), late = Math.max(0, ...anims.map((a) => a.at))
      const drew = await open().then((p) => strip(browser, c, p, m, ms + late, out)).then(() => true, () => false)
      const heavy = [...new Set(anims.flatMap((a) => a.props).filter((x) => LAYOUT.test(x)))]
      lines.push(`  ${m.name}\n      ${mid.reloaded ? 'the browser loaded a new page, so the animations on it could not be read: look at the strip' : anims.length ? `${ms} ms in all; ${[...new Set(anims.map((a) => `${a.props.join('+') || a.name} ${a.dur} ms`))].slice(0, 6).join(', ')}` : mid.drawn > 6 ? `no CSS animation, but ${mid.drawn} frames were drawn: moved by script, or by loading` : 'NOTHING MOVES: right for typing and filtering, wrong if a panel, menu or page should come from somewhere'}${anims.length || mid.drawn > 6 ? `\n      first change after ${mid.wait} ms${mid.begins > 100 ? `, the animation itself after ${mid.begins} ms` : ''}, longest pause ${mid.pause} ms, about ${mid.missed}% of frames missed${mid.busy ? `, page busy for up to ${mid.busy} ms at a time` : ''}` : ''}${runs.length < 3 ? `\n      measured ${runs.length} time(s) only, because it could not be repeated on this data` : ''}\n      ${drew ? `${m.name}.jpg` : 'no strip: the move could not be repeated'}`)
      const still = [...new Set(anims.flatMap((a) => a.props).filter((x) => !/opacity|color|fill|stroke|shadow/i.test(x)))]
      if (reduced && !anims.length && !mid.reloaded && mid.drawn > 12) warn.push(`${m.name}: ${mid.drawn} frames were drawn with reduced motion. Something still moves, a script or an endless animation such as a spinner: look at the strip`)
      if (reduced && still.length) warn.push(`${m.name}: still moves with reduced motion (${still.join(', ')})`)
      if (heavy.length) warn.push(`${m.name}: animates ${heavy.join(', ')}, which makes the browser lay out the page for every frame. Use transform and opacity.`)
      if (mid.pause > 100) warn.push(`${m.name}: stands still for ${mid.pause} ms in the middle. The page is working on something else at that moment.`)
      if (Math.max(mid.wait, mid.begins) > 100) warn.push(`${m.name}: takes ${Math.max(mid.wait, mid.begins)} ms before it starts to move. People feel that.`)
    } catch (e) { warn.push(`${m.name}: NOT MEASURED, ${e.message.split('\n')[0]}`) }
    await c.close()
  }
  await browser.close()
  console.log(`How it moves (${WIDTHS[0]}px, middle of 3 runs${reduced ? ', reduced motion' : ''})\n${lines.join('\n')}`)
  if (warn.length) console.log(`\nLook into\n  - ${warn.join('\n  - ')}`)
  console.log(`\nStrips are in ${out}: the move at a quarter of its speed, left to right. Movement made by a script is not slowed down.\nCompare numbers only on the same computer, and on a production build: a development server stutters for reasons no user ever sees.`)
  sayBlocked()
  if (warn.some((w) => w.includes('NOT MEASURED'))) process.exitCode = 2
}

// Frames as the browser really showed them, from its own trace.
async function timed(c, p, m) {
  await p.evaluate(() => {
    const got = (window.__moves = new Map())
    let start
    for (const t of ['pointerover', 'pointerdown', 'keydown', 'input']) addEventListener(t, (e) => { start ??= e.timeStamp }, { capture: true })
    const look = () => document.getAnimations().forEach((a) => {
      const t = a.effect?.getTiming()
      if (!t || t.iterations === Infinity || got.has(a)) return
      const props = a.transitionProperty ? [a.transitionProperty] : [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)))].filter((k) => !['offset', 'computedOffset', 'easing', 'composite'].includes(k))
      const v = { name: a.animationName || a.transitionProperty || 'script', props, dur: Math.round(+t.duration || 0), delay: t.delay || 0, end: Math.round((t.delay || 0) + (+t.duration || 0) * t.iterations), at: Math.max(0, Math.round((a.startTime ?? performance.now()) - (start ?? performance.now()))) }
      got.set(a, v)
      a.finished.catch(() => { v.end = Math.min(v.end, Math.round(performance.now() - start) - v.at) }) // cancelled half way
    })
    look()
    got.forEach((v) => (v.old = true))
    setInterval(look, 30)
  })
  const cdp = await c.newCDPSession(p)
  const ev = []
  cdp.on('Tracing.dataCollected', (e) => ev.push(...e.value))
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'devtools.timeline.frame'] } })
  const failed = await step(p, m.do).then(() => null, (e) => e)
  if (!failed) await p.waitForTimeout(1300)
  const read = () => p.evaluate(() => window.__moves && [...window.__moves.values()].filter((v) => !v.old && v.end > Math.max(0, v.delay))).catch(() => undefined)
  let seen = failed ? [{}] : await read()
  if (seen && !seen.length) { await p.waitForTimeout(1500); seen = await read() } // it may wait for data
  const anims = seen || [], reloaded = !seen
  const end = new Promise((r) => cdp.once('Tracing.tracingComplete', r))
  await cdp.send('Tracing.end')
  await end
  if (failed) throw failed
  const first = ev.filter((e) => e.name === 'EventDispatch' && /^(pointerdown|mousedown|keydown|click|pointerover|mouseover|input)$/.test(e.args?.data?.type)).sort((x, y) => x.ts - y.ts)[0]
  if (!first) throw new Error('the browser did not record the start of this move')
  const from = first.ts / 1000
  const frames = ev.filter((e) => e.name === 'DrawFrame').map((e) => e.ts / 1000 - from).filter((t) => t >= 0).sort((x, y) => x - y)
  const r = { anims, reloaded, ...smooth(frames, anims) }
  r.busy = Math.round(Math.max(0, ...ev.filter((e) => e.name === 'RunTask' && e.pid === first.pid && e.tid === first.tid && e.dur > 50000 && e.ts / 1000 >= from && e.ts / 1000 <= from + r.till).map((e) => e.dur / 1000)))
  return r
}

// Counts frames only while something is animated, so that waiting for data is not taken for a stutter, or for smoothness.
function smooth(frames, anims) {
  const spans = []
  for (const [a, b] of anims.filter((x) => x.dur).map((x) => [x.at + Math.max(0, x.delay), x.at + x.end]).sort((x, y) => x[0] - y[0])) {
    const last = spans.at(-1)
    if (last && a <= last[1] + 20) last[1] = Math.max(last[1], b); else spans.push([a, b])
  }
  const till = spans.length ? spans.at(-1)[1] + 50 : 1300
  const r = { till, wait: Math.round(frames[0] ?? 0), begins: Math.round(spans[0]?.[0] ?? 0), drawn: frames.filter((t) => t <= till).length, pause: 0, missed: 0 }
  let due = 0, came = 0
  for (const [a, b] of spans.length ? spans : [[frames[0] ?? 0, frames.filter((t) => t <= till).at(-1) ?? 0]]) {
    const inside = frames.filter((t) => t >= a - 17 && t <= b + 17)
    const marks = [a, ...inside, b]
    r.pause = Math.max(r.pause, ...marks.slice(1).map((t, i) => Math.round(t - marks[i])))
    due += Math.floor((b - a) / 16.7); came += inside.length
  }
  r.missed = due > 0 ? Math.max(0, Math.round(100 - (came / due) * 100)) : 0
  return r
}

async function strip(browser, c, p, m, ms, out) {
  const SLOW = 4, SHOTS = 8
  const cdp = await c.newCDPSession(p)
  await cdp.send('Animation.enable')
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / SLOW })
  const frames = []
  cdp.on('Page.screencastFrame', (e) => { frames.push([e.metadata.timestamp * 1000, e.data]); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}) })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 75, maxWidth: 1000, maxHeight: 1000 })
  await p.waitForTimeout(150)
  const t0 = Date.now(), long = Math.min(1500, Math.max(300, ms + 80)) * SLOW
  await step(p, m.do)
  await p.waitForTimeout(long)
  await cdp.send('Page.stopScreencast')
  const at = Array.from({ length: SHOTS }, (_, i) => (i / (SHOTS - 1)) * long)
  const items = at.map((t) => ({ label: `${Math.round(t / SLOW)} ms`, src: `data:image/jpeg;base64,${(frames.findLast((f) => f[0] <= t0 + t) || frames[0])?.[1] || ''}` }))
  await sheet(browser, out, `${m.name}.jpg`, items, WIDTHS[0] < 500 ? 8 : 4, WIDTHS[0] < 500 ? 220 : 480)
}

// ---- tasks ----
// Does the main tasks and notes what leaves the app, not how it looks. A blocked request is noted as well.
async function tasks() {
  const [save, compare] = [opt('--save'), opt('--compare')]
  if (!save === !compare) die('give --save <file> before the redesign, or --compare <file> after it')
  const old = compare && JSON.parse(readFileSync(need(compare), 'utf8'))
  const todo = pick(conf.tasks, 'tasks')
  const browser = await openBrowser()
  // Times and random ids differ on every run.
  const clean = (s) => s.replace(/\d{4}-\d\d-\d\d([T ][\d:.]+(Z|[+-]\d\d:\d\d)?)?/g, '<time>').replace(/\b1[6-9]\d{8}(\d{3})?\b/g, '<time>').replace(/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/gi, '<id>').replace(/----WebKitFormBoundary\w+/g, '<boundary>')
  const got = {}, failed = []
  for (const t of todo) {
    const c = await context(browser, { width: WIDTHS[0], theme: THEMES[0], page: t })
    const did = [], files = []
    let open = false
    c.on('request', (r) => {
      const u = new URL(r.url()), at = (u.origin === new URL(conf.base).origin ? '' : u.host) + u.pathname + u.search
      if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method())) did.push(clean(`${r.method()} ${at} ${r.postData() || ''}`.trim()))
      else if (open && ['fetch', 'xhr'].includes(r.resourceType())) did.push(clean(`GET ${at}`))
    })
    try {
      const { p } = await visit(c, t)
      p.on('download', (d) => files.push(d))
      const kept = () => p.evaluate(() => Object.fromEntries(Object.entries(localStorage)))
      const before = await kept()
      open = true
      for (const s of steps(t.do)) { await step(p, s); await settle(p) }
      for (const d of files) did.push(clean(`file ${d.suggestedFilename()} ${createHash('sha1').update(clean(readFileSync(await d.path(), 'utf8'))).digest('hex').slice(0, 10)}`))
      const after = await kept()
      for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) if (before[k] !== after[k]) did.push(clean(`stores ${k} = ${after[k] ?? '(removed)'}`))
      const u = new URL(p.url())
      did.push(`ends on ${u.pathname}${u.search}${u.hash}`)
      got[t.name] = did
    } catch (e) { failed.push(`${t.name}: NOT DONE, ${e.message.split('\n')[0]}`) }
    await c.close()
  }
  await browser.close()
  let different = 0
  if (save) {
    writeFileSync(save, JSON.stringify(got, null, 1))
    for (const [k, v] of Object.entries(got)) console.log(`  ${k}\n${v.map((x) => `      ${x.slice(0, 160)}`).join('\n')}`)
    console.log(`\n${Object.keys(got).length} of ${todo.length} tasks saved to ${save}`)
  } else {
    const minus = (a, b) => { const rest = [...b]; return a.filter((x) => { const i = rest.indexOf(x); if (i < 0) return true; rest.splice(i, 1) }) }
    for (const [k, was] of Object.entries(old)) {
      if (ONLY && !ONLY.includes(k)) continue
      if (!got[k]) { if (!failed.some((f) => f.startsWith(`${k}:`))) failed.push(`${k}: NOT DONE, it is not in pages.json any more`); continue }
      const gone = minus(was, got[k]), extra = minus(got[k], was)
      const bad = gone.length || extra.some((x) => !x.startsWith('GET '))
      if (bad) different++
      console.log(`  ${bad ? 'DIFFERENT' : 'same     '} ${k}${gone.map((x) => `\n      before: ${x.slice(0, 200)}`).join('')}${extra.map((x) => `\n      now:    ${x.slice(0, 200)}`).join('')}`)
    }
  }
  if (failed.length) console.log(`\n${failed.join('\n')}`)
  sayBlocked()
  process.exitCode = different || failed.length ? 2 : 0
}

// ---- sweep ----
// Presses what a person would press while looking around, to find what is broken before and after. Requests that write are
// always blocked here, and what sounds like leaving, sending or deleting is not pressed at all.
const GONE = 'log[ _-]?out|sign[ _-]?out|delete|destroy|remove|unsubscribe|disconnect|revoke|cancel (plan|subscription)'
const NOLINK = new RegExp(`\\b(${GONE})\\b`, 'i'), NEVER = new RegExp(`\\b(${GONE}|send|pay|buy|order now|publish|invite|reset)\\b`, 'i')
async function sweep() {
  const [save, compare] = [opt('--save'), opt('--compare')]
  const old = compare && JSON.parse(readFileSync(need(compare), 'utf8'))
  const PAGES = 60, EACH = 40, root = new URL(conf.base).pathname.replace(/\/$/, '')
  const inApp = (u) => (u.startsWith(root) ? u.slice(root.length) : u) || '/'
  const shape = (u) => { const [, path, hash = ''] = u.match(/^([^?#]*)(?:\?[^#]*)?(#!?\/[^?]*)?/); return ((path.replace(/\/$/, '') || '/') + hash).replace(/\/(\d+|[\da-f-]{16,})(?=\/|$)/gi, '/:id') }
  const known = new Set(), errors = new Map(), skipped = new Set(), long = new Set()
  let queue = pick(conf.pages, 'pages').filter((x) => !x.fake && !x.signedOut).map((x) => ({ path: x.path, expect: x.expect, listed: true })), pages = 0, pressed = 0
  const browser = await openBrowser()
  const one = async (page) => {
    const here = shape(page.path), c = await context(browser, { width: WIDTHS[0], theme: THEMES[0] })
    let doing = 'opening', open = 0, stopped = false, heard = new Set()
    const note = (t) => { const k = `${here} ${t}`.replace(/\d+/g, 'N'); if (!errors.has(k)) errors.set(k, `${here}, ${doing}: ${t}`) }
    c.on('request', () => open++)
    c.on('requestfinished', () => open--)
    c.on('requestfailed', (r) => { open--; if (blocked.has(`${r.method()} ${new URL(r.url()).pathname}`)) stopped = true })
    const failed = []
    c.on('response', (r) => { const u = new URL(r.url()); if (r.status() >= 400 && u.origin === new URL(conf.base).origin && !steps(page.expect).some((x) => String(r.status()).includes(x))) failed.push(`the server answered ${r.status()} to ${r.request().method()} ${shape(u.pathname)}`) })
    const quiet = async (p) => { await p.waitForTimeout(150); for (let i = 0; i < 25 && open > 0; i++) await p.waitForTimeout(100) }
    try {
      const { p, wrong } = await visit(c, page)
      const listen = () => {
        const now = [...wrong().filter((w) => !/Failed to load resource/.test(w) && (page.listed || !/^ended up on/.test(w)) && !/^the server answered \d+$/.test(w)), ...failed.splice(0)].filter((w) => !heard.has(w))
        now.forEach((w) => { heard.add(w); note(w + (stopped ? ' (a request was blocked just then, which may be the reason)' : '')) })
        return now.length > 0
      }
      listen()
      p.on('dialog', (d) => d.dismiss().catch(() => {}))
      c.on('page', (tab) => tab.close().catch(() => {}))
      const links = await p.evaluate(() => [...document.querySelectorAll('a[href]')].filter((a) => a.origin === location.origin && !a.hasAttribute('download') && !a.closest('tbody tr:not(:first-child)')).map((a) => [a.pathname + a.search + (/^#!?\//.test(a.hash) ? a.hash : ''), (a.ariaLabel || a.innerText || a.title).trim().slice(0, 40)]))
      for (const [l, name] of links) NOLINK.test(`${l} ${name}`) ? skipped.add(name || l) : queue.push({ path: inApp(l) })
      const home = p.url(), tried = []
      for (let i = 0; ; i++) {
        // Looked up again each time, because a press can redraw the page or open a menu with new things in it.
        const next = await p.evaluate(({ tried, live }) => {
          document.querySelectorAll('[data-sweep]').forEach((e) => e.removeAttribute('data-sweep'))
          const calm = '[role=tab],th,[role=columnheader],th button,summary,select,[aria-haspopup],[aria-expanded]'
          for (const e of document.querySelectorAll(live ? calm : `${calm},[role^=menuitem],[role=option],button,[role=button],a[download]`)) {
            const r = e.getBoundingClientRect()
            if (!r.width || !r.height || e.disabled || (e.form && e.type === 'submit') || e.closest('tbody tr:not(:first-child)')) continue
            if (e.matches('th,[role=columnheader]') && (e.querySelector('button') || (!e.ariaSort && getComputedStyle(e).cursor !== 'pointer'))) continue
            const name = String(e.ariaLabel || e.innerText || e.title || e.id || e.name || 'no name').trim().split('\n')[0].slice(0, 40), key = `${e.tagName} ${name.replace(/\d+/g, 'N')}`
            if (tried.includes(key)) continue
            e.setAttribute('data-sweep', '')
            return { key, name, says: `${name} ${e.innerText} ${e.title} ${e.getAttribute('href') || ''}`, values: e.tagName === 'SELECT' ? [...e.options].filter((o) => !o.disabled).slice(0, 5).map((o) => o.value) : null }
          }
        }, { tried, live: live.size > 0 })
        if (!next) break
        if (i >= EACH) { long.add(here); break }
        tried.push(next.key)
        if (NEVER.test(next.says)) { skipped.add(next.name); continue }
        doing = `pressing "${next.name}"`; stopped = false
        const it = p.locator('[data-sweep]')
        const press = () => next.values ? next.values.reduce((q, v) => q.then(async () => { await it.selectOption(v, { timeout: 1500 }); await quiet(p) }), Promise.resolve()) : it.click({ timeout: 1500 })
        try { await press().catch(async () => { await p.keyboard.press('Escape'); await press() }); pressed++ } catch { skipped.add(next.name); continue }
        await quiet(p)
        const broke = listen()
        const blank = !stopped && await p.evaluate(() => document.body.innerText.trim().length < 15 && !document.querySelector('canvas,video,iframe,img,svg')).catch(() => false)
        if (blank) note('the page went blank')
        const u = new URL(p.url()), to = inApp(u.pathname + u.search + u.hash)
        const left = u.origin !== new URL(home).origin || shape(to) !== shape(inApp(home.slice(new URL(home).origin.length)))
        if (left && u.origin === new URL(home).origin && !NOLINK.test(to)) queue.push({ path: to })
        if (broke || blank || left || stopped) { await p.goto(home, { waitUntil: 'domcontentloaded' }); await settle(p); wrong().forEach((w) => heard.add(w)); failed.length = 0 }
      }
    } catch (e) { note(`NOT FINISHED, ${e.message.split('\n')[0]}`) }
    await c.close()
  }
  while (queue.length && pages < PAGES) {
    const now = []
    for (const x of queue.splice(0)) {
      const key = x.listed ? x.path : shape(x.path)
      if (known.has(key) || known.has(shape(x.path)) && !x.listed) continue
      known.add(key).add(shape(x.path)); now.push(x)
    }
    queue = now.splice(PAGES - pages)
    pages += now.length
    await lanes(now, one)
  }
  await browser.close()
  console.log(`${pages} pages opened, ${pressed} things pressed.`)
  if (queue.length) console.log(`NOT opened, more than ${PAGES} pages: ${queue.map((q) => q.path).join(', ')}`)
  if (long.size) console.log(`Only the first ${EACH} controls were pressed on: ${[...long].join(', ')}`)
  if (skipped.size) console.log(`Not pressed, so try them by hand on test data: ${[...skipped].slice(0, 40).join(', ')}`)
  const all = [...errors], fresh = old ? all.filter(([k]) => !(k in old)) : all
  const print = (title, l) => l.length && console.log(`\n${title}\n${l.map(([, v]) => `  - ${v}`).join('\n')}`)
  print(old ? 'NEW, was not there before the redesign' : 'Errors', fresh)
  if (old) { print('Old, was already there', all.filter(([k]) => k in old)); print('Gone since then', Object.entries(old).filter(([k]) => !errors.has(k))) }
  if (!all.length) console.log('No errors.')
  if (save) writeFileSync(save, JSON.stringify(Object.fromEntries(errors), null, 1))
  sayBlocked()
  if (fresh.length) process.exitCode = 2
}

// ---- seen ----
async function seen() {
  const md = readFileSync(need(plain[0]), 'utf8'), pics = readdirSync(need(plain[1])).filter((f) => /\.(png|jpe?g|webp)$/.test(f) && !/^(sheet|some)-/.test(f))
  // Only tables with a column "Seen": small projects keep the roadmap in the same file.
  const rows = md.split(/\r?\n(?![ \t]*\|)/).map((t) => t.split('\n').filter((l) => /^\s*\|/.test(l) && !/^[\s|:-]+$/.test(l))).filter((t) => /\|\s*Seen\s*\|/i.test(t[0])).flatMap((t) => t.slice(1))
  if (!rows.length) die(`no table with a column "Seen" in ${basename(plain[0])}`)
  const named = new Set(), bad = []
  for (const r of rows) {
    const got = [...r.matchAll(/[\w.-]+\.(?:png|jpe?g|webp)/g)].map((m) => m[0])
    got.forEach((g) => named.add(g))
    const gone = got.filter((g) => !pics.includes(g))
    if (!got.length || gone.length) bad.push(`${r.split('|')[1].trim()}: ${got.length ? `${gone.join(', ')} does not exist` : 'no picture'}`)
  }
  console.log(`${rows.length - bad.length} of ${rows.length} rows have their picture.`)
  if (bad.length) console.log(`  - ${bad.join('\n  - ')}`)
  const spare = pics.filter((f) => !named.has(f))
  if (spare.length) console.log(`Pictures that belong to no row: ${spare.join(', ')}`)
  process.exitCode = bad.length ? 2 : 0
}

await MODES[mode]()
