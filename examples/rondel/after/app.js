const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], R = Rondel, main = $('#main')
const calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 900px)')
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt()};`)
const bikesWord = (n) => `${n} ${n === 1 ? 'bike' : 'bikes'}`
const say = (text) => { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => t.classList.remove('on'), 2600) }
const slide = (box) => { const on = $('.on', box), i = $('.ind', box); if (on) { i.style.setProperty('--x', on.offsetLeft + 'px'); i.style.setProperty('--w', on.offsetWidth + 'px') } }
const need = () => R.stations.filter(R.need).sort((a, b) => a.bikes / a.docks - b.bikes / b.docks)

/* ---- Streets: every line joins two stations, so the van can only drive where there is a street ---- */
const EDGES = [[10, 5], [10, 11], [10, 1], [11, 3], [11, 12], [3, 1], [3, 12], [1, 2], [1, 7], [5, 1], [5, 2], [2, 4], [2, 6], [4, 6], [4, 8], [6, 7], [6, 8], [7, 12], [7, 9], [8, 9]]
const bend = (a, b) => { const [p, q] = [Math.min(a, b), Math.max(a, b)].map(R.station), k = (p.id + q.id) % 2 ? 0.13 : -0.1; return [(p.x + q.x) / 2 - (q.y - p.y) * k, (p.y + q.y) / 2 + (q.x - p.x) * k].map(Math.round) }
const line = (ids) => `M${R.station(ids[0]).x} ${R.station(ids[0]).y}` + ids.slice(1).map((id, i) => `Q${bend(ids[i], id).join(' ')} ${R.station(id).x} ${R.station(id).y}`).join('')
function way(from, to) { // the shortest way over the streets
  const best = { [from]: [0, [from]] }, todo = [from]
  while (todo.length) {
    const at = todo.shift()
    for (const e of EDGES) if (e.includes(at)) {
      const n = e[0] === at ? e[1] : e[0], a = R.station(at), b = R.station(n), far = best[at][0] + Math.hypot(a.x - b.x, a.y - b.y)
      if (!best[n] || far < best[n][0]) { best[n] = [far, [...best[at][1], n]]; todo.push(n) }
    }
  }
  return best[to][1]
}
const stop = (s, i) => `<g class="stop ${R.need(s)}" data-stop="${s.id}" style="--sx:${s.x}px;--sy:${s.y}px;--i:${i}"><g class="pop"><circle class="halo" r="27"/><circle class="face" r="27"/><circle class="track" r="21" pathLength="100"/><circle class="fill" r="21" pathLength="100" style="--p:${(s.bikes / s.docks) * 100}"/><text y="6">${s.bikes}</text><text class="name" y="46">${s.name}</text></g></g>`
function view() { // fits all stations into the part of the map that no card covers
  const w = document.documentElement.clientWidth, small = phone.matches, h = small ? 330 : Math.max(720, innerHeight - 72)
  const s = small ? Math.min((w - 20) / 830, 0.58) : Math.min((w - 540) / 715, (h - 400) / 325, 1.1)
  const [x, y] = small ? [502 - w / 2 / s, 260 - 165 / s] : [145 - (480 + Math.max(0, w - 540 - 715 * s) / 2) / s, 95 - 110 / s]
  return [x, y, w / s, h / s].map(Math.round).join(' ')
}
function map() {
  const lanes = ['M-380 60 L980 -30', 'M-380 250 L960 40', 'M-380 520 Q200 380 560 560', 'M-60 -80 L60 720', 'M230 -80 L250 720', 'M405 -80 L390 720', 'M560 -80 L590 300', 'M-220 -80 L-160 720', 'M760 440 L1100 420', 'M930 -80 L960 720', 'M780 -80 L800 720', 'M640 520 L1100 560', 'M-380 400 L420 340']
  return `<svg class="map" viewBox="${view()}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Map of the stations. The same information is in the lists on this page.">
  <path class="park" d="M560 -10q90-40 150 30t10 90q-60 50-120 20t-40-140Z"/><path class="park" d="M40 120q60-60 120-30t60 100q-40 70-120 60T40 120Z"/><path class="park" d="M880 440q80-20 110 40t-60 110q-90 20-100-50t50-100Z"/><path class="park" d="M-260 420q90-30 140 20t-10 120q-100 40-150-20t20-120Z"/>
  ${[[-300, 80, 90, 60], [-120, 120, 80, 90], [280, 160, 70, 45], [430, 300, 90, 50], [250, 420, 90, 60], [840, 30, 90, 70], [890, 240, 60, 60], [-60, 300, 80, 50], [440, 40, 80, 60], [660, 560, 90, 60]].map(([x, y, w, h]) => `<rect class="block" x="${x}" y="${y}" width="${w}" height="${h}" rx="12"/>`).join('')}
  ${lanes.map((d) => `<path class="lane" d="${d}"/>`).join('')}<path class="water" d="M745 -110 C770 60 800 170 770 265 S650 390 570 470 S500 640 480 800"/>
  ${EDGES.map((e) => `<path class="street" d="${line(e)}"/>`).join('')}
  ${EDGES.slice(0, 16).map((e, i) => `<circle class="rider" r="4" style="offset-path:path('${line(i % 2 ? e : [e[1], e[0]])}');--t:${7 + (i % 5) * 1.6}s;--d:${-i * 1.3}s"/>`).join('')}
  <g id="trip"></g>${R.stations.map(stop).join('')}<g id="van"></g></svg>`
}
function drawStop(s) {
  const g = $(`[data-stop="${s.id}"]`)
  if (!g) return
  g.setAttribute('class', `stop ${R.need(s)}`)
  $('.fill', g).style.setProperty('--p', (s.bikes / s.docks) * 100); $('text', g).textContent = s.bikes
}
async function drive(t) {
  const d = line(way(t.from.id, t.to.id)), van = $('#van'), time = calm.matches ? 1 : 1500 + way(t.from.id, t.to.id).length * 450
  $('#trip').innerHTML = `<path class="route" d="${d}" pathLength="100"/>`
  van.innerHTML = `<g class="van" style="offset-path:path('${d}');offset-rotate:0deg"><g transform="scale(${phone.matches ? 1.9 : 1.15}) translate(0 -8)"><rect x="-24" y="-14" width="33" height="24" rx="5"/><path d="M9 -8h9l8 9v9H9Z"/><path class="glass" d="M12.5 -4.5h4l4.5 5.5h-8.5Z"/><circle class="glass" cx="-13" cy="11" r="5"/><circle class="glass" cx="15" cy="11" r="5"/><text x="-7.5" y="3">${t.n}</text></g></g>`
  const run = { duration: time, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'both' }
  $('.route').animate([{ strokeDasharray: '0 100' }, { strokeDasharray: '100 0' }], run)
  await $('.van').animate([{ offsetDistance: '0%' }, { offsetDistance: '100%' }], run).finished
  for (const e of [$('.route'), $('.van')]) e?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'both' })
}

/* ---- Today ---- */
const mini = (s) => `<svg class="mini ${R.need(s)}" viewBox="0 0 34 34" aria-hidden="true"><circle class="t" cx="17" cy="17" r="13" pathLength="100"/><circle class="f" cx="17" cy="17" r="13" pathLength="100" stroke-dasharray="${(s.bikes / s.docks) * 100 || 0.01} 100"/></svg>`
const reason = (t, id) => (t.to.id === Number(id) ? `Bring <b>${bikesWord(t.n)}</b> from <b>${t.from.name}</b>${R.need(t.from) ? `, which is ${isWhat(t.from)}` : ''}.` : `Take <b>${bikesWord(t.n)}</b> to <b>${t.to.name}</b>${R.need(t.to) ? `, which is ${isWhat(t.to)}` : ''}.`)
const isWhat = (s) => (R.need(s) === 'Empty' ? (s.bikes ? 'almost empty' : 'empty') : s.bikes === s.docks ? 'full' : 'almost full')
function side() {
  const [first, ...rest] = need(), ring = '<svg class="ring" viewBox="0 0 230 230" aria-hidden="true"><circle cx="115" cy="115" r="98"/></svg>'
  $$('.stop').forEach((g) => g.classList.toggle('next', g.dataset.stop === String(first?.id)))
  return first
    ? `<section class="hero rise">${ring}<small>Next for the van</small><h1>${first.name} is ${isWhat(first)}</h1><p>${reason(R.trip(first.id), first.id)}</p><button class="btn sun" data-van="${first.id}">Send the van</button></section>
      ${rest.length ? `<section class="card others rise" style="--i:2"><ul>${rest.map((s) => `<li>${mini(s)}<div><b>${s.name}</b><span>${isWhat(s)[0].toUpperCase() + isWhat(s).slice(1)}, ${s.bikes} of ${s.docks}</span></div><button class="btn small" data-van="${s.id}" aria-label="Send the van to ${s.name}">Send</button></li>`).join('')}</ul></section>` : ''}`
    : `<section class="hero rise">${ring}<small>Next for the van</small><h1>Every station has bikes and free docks</h1><p>Nothing to move right now.</p><a class="btn sun" href="#/bikes">See the bikes to repair</a></section>`
}
function today() {
  const now = R.rides.length - 1, sum = (l) => l.reduce((a, b) => a + b, 0), done = sum(R.rides), usual = sum(R.usual.slice(0, now + 1)), diff = Math.round((done / usual - 1) * 100), top = 215
  main.innerHTML = `<div class="today">${map()}<div class="side"></div><section class="card rides rise" style="--i:3"><header><h2 id="sum">${done.toLocaleString('en')}</h2><p class="quiet">rides today, ${Math.abs(diff)}% ${diff < 0 ? 'fewer' : 'more'} than usual by now</p><p class="key"><span><i></i>Today</span><span><i class="u"></i>Usual</span></p></header>
  <div class="chart">${R.usual.map((u, h) => `<div class="${h === now ? 'now' : ''}" style="--i:${h}">${h <= now ? `<i style="--h:${(R.rides[h] / top) * 100}"></i>` : ''}<em style="--h:${(u / top) * 100}"></em><span>${h}:00, ${h <= now ? `${R.rides[h]} rides, ` : ''}usually ${u}</span></div>`).join('')}</div><div class="hours" aria-hidden="true">${R.usual.map((_, h) => `<span>${h % 4 ? '' : h}</span>`).join('')}</div></section></div>`
  $('.side').innerHTML = side()
  count($('#sum'), done)
}
function count(el, to) {
  if (calm.matches) return
  const from = performance.now()
  const step = (t) => { const p = Math.min(1, (t - from) / 900); el.textContent = Math.round(to * (1 - (1 - p) ** 4)).toLocaleString('en'); if (p < 1 && el.isConnected) requestAnimationFrame(step) }
  requestAnimationFrame(step)
}
async function van(id) {
  const t = R.sendVan(id)
  if (!t) return
  if ($('.today')) {
    $$('[data-van]').forEach((b) => (b.disabled = true)); $('.hero .btn').textContent = 'On the way'
    drawStop(t.from)
    await drive(t)
    if (!$('.today')) return
    drawStop(t.to); $('.side').innerHTML = side()
  } else { [t.from, t.to].forEach(drawRow); total() }
  say(`${bikesWord(t.n)} moved from ${t.from.name} to ${t.to.name}`)
}

/* ---- Stations: one box per dock, filled when a bike is in it ---- */
const act = (s) => (R.need(s) ? `<span class="flag ${R.need(s)}">${isWhat(s)[0].toUpperCase() + isWhat(s).slice(1)}</span><button class="btn small main" data-van="${s.id}" aria-label="Send the van to ${s.name}">Send the van</button>` : `${s.bikes} of ${s.docks}`)
const row = (s) => `<article class="stn ${R.need(s)}" data-row="${s.id}"><h3>${s.name}</h3><div class="act">${act(s)}</div><div class="docks" role="img" aria-label="${s.bikes} of ${s.docks} docks have a bike">${Array.from({ length: s.docks }, (_, i) => `<i class="${i < s.bikes ? 'in' : ''}"></i>`).join('')}</div></article>`
function drawRow(s) {
  const el = $(`[data-row="${s.id}"]`), boxes = $$('.docks i', el), was = boxes.filter((b) => b.classList.contains('in')).length
  el.className = `stn ${R.need(s)}`; $('.act', el).innerHTML = act(s); $('.docks', el).setAttribute('aria-label', `${s.bikes} of ${s.docks} docks have a bike`)
  boxes.forEach((b, i) => { b.style.setProperty('--n', Math.max(0, s.bikes > was ? i - was : was - 1 - i)); b.classList.toggle('in', i < s.bikes) })
}
function total() {
  const n = need().length, sum = (k) => R.stations.reduce((t, s) => t + s[k], 0)
  $('.sum').innerHTML = `<h2>${n ? `${n} of ${R.stations.length} stations need the van` : 'No station needs the van'}</h2><p>${sum('bikes')} bikes stand in ${sum('docks')} docks.</p><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="48" pathLength="100"/><circle class="f" cx="60" cy="60" r="48" pathLength="100" style="--p:${100 - (n / R.stations.length) * 100}"/></svg>`
}
function stations() {
  const areas = [...new Set(R.stations.map((s) => s.area))].map((a) => [a, R.stations.filter((s) => s.area === a)])
  main.innerHTML = `<div class="page"><header class="head"><h1>Stations</h1></header><div class="areas">${areas.map(([a, list], i) => `<section class="card area rise" style="--i:${i}"><h2>${a}</h2>${list.map(row).join('')}</section>`).join('')}<section class="hero sum rise" style="--i:5"></section></div></div>`
  total()
}

/* ---- Bikes ---- */
let filter = 'All', query = '', sort = '', open = '', asking = false
const shown = () => R.bikes.filter((b) => (filter === 'All' || b.status === filter) && (b.id + b.station).toLowerCase().includes(query.toLowerCase())).sort((a, b) => (sort ? (typeof a[sort] === 'number' || typeof b[sort] === 'number' ? (a[sort] ?? 999) - (b[sort] ?? 999) : a[sort].localeCompare(b[sort])) : (a.status === 'Ready') - (b.status === 'Ready')))
const NEXT = { Reported: ['repair', 'Start repair'], 'In repair': ['ready', 'Repair done'] }
const doIt = (b, cls) => (NEXT[b.status] ? `<button class="btn ${cls}" data-${NEXT[b.status][0]}="${b.id}">${NEXT[b.status][1]}</button>` : '')
const AT = { brake: [353, 139], chain: [172, 206], tyre: [58, 152], light: [356, 92], saddle: [190, 72] }
function drawing(b) {
  const hurt = (p) => (b.part === p ? ' hurt' : ''), at = AT[b.part]
  const wheel = (x, cls) => `<g class="wheel"><circle class="tyre${cls}" cx="${x}" cy="206" r="70"/>${Array.from({ length: 12 }, (_, i) => `<path class="spoke" d="M${x} 206 l${(64 * Math.cos((i * Math.PI) / 6)).toFixed(1)} ${(64 * Math.sin((i * Math.PI) / 6)).toFixed(1)}"/>`).join('')}<circle class="solid" cx="${x}" cy="206" r="8"/></g>`
  return `<div class="draw"><svg class="bike" viewBox="0 0 480 300" role="img" aria-label="${b.problem ? `Drawing of the bike. ${b.problem}` : 'Drawing of the bike'}"><path class="ground" d="M-40 281H520"/><g class="drive">${wheel(108, hurt('tyre'))}${wheel(376, '')}
  <path class="thin${hurt('chain')}" d="M108 194 L228 190 M108 218 L228 224"/><circle class="thin${hurt('chain')}" cx="228" cy="207" r="17"/><path class="thin" d="M228 207 l20 26 m-9 0 h18"/>
  <path class="fr" d="M108 206 L228 207 L196 100 M108 206 L202 120 M330 70 L376 206 M206 134 Q282 170 344 112"/>
  ${b.battery === null ? '<path class="fr" d="M228 207 L346 118"/>' : `<path class="cell" d="M236 200 L334 124"/><path class="juice" d="M236 200 L334 124" pathLength="100" style="--b:${b.battery}"/>`}
  <path class="fr" d="M330 70 Q322 46 300 44 L282 49"/><path class="solid${hurt('saddle')}" d="M160 74 Q190 66 224 76 Q226 84 210 85 L186 90 Q162 92 160 74Z"/><path class="solid${hurt('light')}" d="M341 82 h22 q9 9 0 19 h-16Z"/><path class="fr${hurt('brake')}" d="M340 141 l25 -8"/><path class="thin" d="M330 131 Q372 114 418 138"/><path class="thin" d="M66 132 Q108 112 152 136"/></g>
  ${at ? `<circle class="aim" cx="${at[0]}" cy="${at[1]}" r="27"/><path class="lead" pathLength="100" d="${at[0] > 300 ? `M${at[0] + 27} ${at[1]} H456 V-14` : `M${at[0] - 27} ${at[1]} H24 V-14`}"/>` : ''}</svg>${b.problem ? `<p class="tag ${at[0] > 300 ? 'far' : ''}">${esc(b.problem)}</p>` : ''}</div>`
}
function panel() {
  const b = R.bike(open), box = $('.panel')
  if (!b) { box.innerHTML = '<p class="none">Pick a bike to see it here.</p>'; return }
  box.innerHTML = `<div class="stage"><header><div><h2>${b.id}</h2><p class="sub">${esc(b.station)}</p></div><span class="flag ${b.status === 'Ready' ? '' : b.status}" ${b.status === 'Ready' ? 'style="--c:var(--success-mark)"' : ''}>${b.status}</span></header>${drawing(b)}</div>
  <dl class="facts" style="margin:0"><div><dt>Battery</dt><dd>${b.battery === null ? 'None' : b.battery + '%'}</dd></div><div><dt>Rides</dt><dd>${b.rides}</dd></div><div><dt>Last ride</dt><dd>${b.last}</dd></div></dl>
  ${b.notes.length ? `<ul class="notes">${b.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}<div class="do">${asking ? `<span class="ask">Take ${b.id} out of service?</span><button class="btn bad" data-retire="${b.id}">Retire it</button><button class="btn" data-keep>Keep it</button>` : `${doIt(b, 'main')}<button class="btn plain" data-ask>Retire bike</button>`}</div>
  <form class="note" data-id="${b.id}"><input id="note" placeholder="Add a note for the workshop" aria-label="Note" required><button class="btn">Save note</button></form>`
}
function rows() {
  const list = shown()
  $('#rows').innerHTML = list.map((b) => `<tr data-open="${b.id}" class="${b.id === open ? 'on' : ''}"><td><button class="open"><b>${b.id}</b><small>${b.type}</small></button></td><td><b style="font-weight:500">${esc(b.station)}</b><small>${b.last}</small></td><td>${b.battery === null ? '' : `<span class="batt ${b.battery < 25 ? 'low' : ''}" style="--b:${b.battery}"><i></i></span>${b.battery}%`}</td><td class="num r">${b.rides}</td><td class="state-c">${b.status === 'Ready' ? '' : `<div class="state"><span class="flag ${b.status}">${b.problem || b.status}</span>${doIt(b, 'small')}</div>`}</td></tr>`).join('') || '<tr><td colspan="5" class="none">No bike matches. Try another word or tab.</td></tr>'
  $$('.tabs button').forEach((t) => { t.classList.toggle('on', t.dataset.tab === filter); t.setAttribute('aria-pressed', t.dataset.tab === filter); $('small', t).textContent = t.dataset.tab === 'All' ? R.bikes.length : R.bikes.filter((b) => b.status === t.dataset.tab).length })
  $$('th button').forEach((t) => t.classList.toggle('on', t.dataset.sort === sort))
  slide($('.tabs'))
}
function bikes() {
  const by = (k, l) => `<button data-sort="${k}">${l}</button>`
  open ||= shown()[0]?.id
  main.innerHTML = `<div class="page"><header class="head"><h1>Bikes</h1><label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input id="q" type="search" placeholder="Bike or station" aria-label="Search bikes" value="${esc(query)}"></label><button class="btn" id="export">Export list</button></header>
  <div class="bikes"><section class="card list rise"><div class="tabs"><i class="ind"></i>${['All', 'Reported', 'In repair', 'Missing', 'Ready'].map((s) => `<button data-tab="${s}">${s}<small></small></button>`).join('')}</div><div class="scroll"><table><thead><tr><th>${by('id', 'Bike')}${by('type', 'Type')}</th><th>${by('station', 'Where')}</th><th>${by('battery', 'Battery')}</th><th class="num">${by('rides', 'Rides')}</th><th>${by('status', 'What it needs')}</th></tr></thead><tbody id="rows"></tbody></table></div></section><aside class="card panel rise" style="--i:2" aria-label="Bike"></aside></div></div>`
  rows(); panel()
}

const numbers = () => { const n = (s) => R.bikes.filter((b) => b.status === s).length; $('#riding').innerHTML = `<b>${R.riding}</b> riding, <b>${n('Ready')}</b> ready, <b>${n('In repair')}</b> in repair` }
function show() {
  numbers()
  const h = location.hash || '#/'
  $$('#nav a').forEach((a) => { a.classList.toggle('on', a.hash === h); a.hash === h ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current') })
  slide($('#nav')); scrollTo(0, 0); ({ '#/stations': stations, '#/bikes': bikes }[h] || today)()
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button, tr[data-open]'), d = b?.dataset
  if (!b) return
  const changed = (text) => { asking = false; rows(); panel(); numbers(); say(text) }
  if (d.van) van(d.van)
  else if (d.repair) { open = d.repair; R.startRepair(open); changed(`${open} is in the workshop`) }
  else if (d.ready) { open = d.ready; R.finishRepair(open); changed(`${open} is ready to ride`) }
  else if (d.retire) { R.retire(d.retire); open = shown()[0]?.id; changed(`${d.retire} is out of service`) }
  else if ('ask' in d || 'keep' in d) { asking = 'ask' in d; panel() }
  else if (d.tab) { filter = d.tab; rows() }
  else if (d.sort) { sort = sort === d.sort ? '' : d.sort; rows() }
  else if (b.id === 'export') { const n = shown(); R.exportCsv(n); say(`${bikesWord(n.length)} saved to bikes.csv`) }
  else if (b.id === 'theme') theme(b)
  else if (e.target.closest('[data-open]')) { open = e.target.closest('[data-open]').dataset.open; asking = false; $$('#rows tr').forEach((r) => r.classList.toggle('on', r.dataset.open === open)); panel(); if (innerWidth <= 1180) $('.panel').scrollIntoView({ block: 'center' }) }
})
function theme(b) {
  const r = b.getBoundingClientRect(), root = document.documentElement, dark = root.dataset.theme !== 'dark'
  const swap = () => { root.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('rondel-theme', root.dataset.theme) }
  root.style.setProperty('--cx', `${r.x + r.width / 2}px`); root.style.setProperty('--cy', `${r.y + r.height / 2}px`)
  document.startViewTransition && !calm.matches ? document.startViewTransition(swap) : swap()
}
document.addEventListener('submit', (e) => { e.preventDefault(); R.addNote(e.target.dataset.id, $('#note').value.trim()); panel(); say('Note saved') })
document.addEventListener('input', (e) => { if (e.target.id === 'q') { query = e.target.value; rows() } })
addEventListener('hashchange', show); phone.addEventListener('change', show); addEventListener('resize', () => { $$('#nav, .tabs').forEach(slide); $('.map')?.setAttribute('viewBox', view()) })
document.fonts.ready.then(() => slide($('#nav')))
show()
