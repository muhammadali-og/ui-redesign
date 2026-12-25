const $ = (s) => document.querySelector(s), R = Rondel, main = $('#main')
let filter = 'All', query = '', sort = ''
const pill = (s) => `<span class="pill ${s.split(' ')[0]}">${s}</span>`
const count = (s) => R.bikes.filter((b) => b.status === s).length
function home() {
  const stat = (i, l, n) => `<div class="card stat"><i>${i}</i><div><small>${l}</small><b>${n}</b></div></div>`
  main.innerHTML = `<h1>Welcome back! 👋</h1><div class="grid four">${stat('🚴', 'RIDING NOW', R.riding)}${stat('✅', 'READY', count('Ready'))}${stat('🔧', 'IN REPAIR', count('In repair'))}${stat('📍', 'STATIONS', R.stations.length)}</div>
  <div class="grid two"><div class="card"><h3>Rides today</h3><div class="bars">${R.rides.map((r) => `<i style="height:${r / 2}%"></i>`).join('')}</div></div>
  <div class="card"><h3>Needs attention</h3>${R.stations.filter(R.need).map((s) => `<div class="alert">${s.name} is ${R.need(s).toLowerCase()}!</div>`).join('') || '<p class="muted">All good 🎉</p>'}</div></div>`
}
function stations() {
  main.innerHTML = `<h1>Stations</h1><div class="grid three">${R.stations.map((s) => `<div class="card"><h3>${s.name}</h3>${pill(R.need(s) || 'Active')}<p class="muted">${s.area}</p><p>🚲 ${s.bikes} bikes / ${s.docks} docks</p>${R.need(s) ? `<button data-van="${s.id}">Rebalance</button>` : ''}</div>`).join('')}</div>`
}
const shown = () => R.bikes.filter((b) => (filter === 'All' || b.status === filter) && (b.id + b.station).toLowerCase().includes(query.toLowerCase())).sort((a, b) => (sort ? (typeof a[sort] === 'number' || typeof b[sort] === 'number' ? (a[sort] ?? 999) - (b[sort] ?? 999) : a[sort].localeCompare(b[sort])) : 0))
function bikes() {
  main.innerHTML = `<h1>Bikes</h1><div class="bar"><input id="q" placeholder="Search..." value="${query}"><select id="f">${['All', 'Ready', 'Reported', 'In repair', 'Missing'].map((s) => `<option${s === filter ? ' selected' : ''}>${s}</option>`).join('')}</select><button class="light" id="export">⬇️</button></div>
  <div class="card"><table><thead><tr><th data-sort="id">ID</th><th data-sort="type">Type</th><th data-sort="status">Status</th><th data-sort="station">Station</th><th data-sort="battery">Battery</th><th data-sort="rides">Rides</th><th>Actions</th></tr></thead><tbody id="rows"></tbody></table></div>`
  rows()
}
const rows = () => ($('#rows').innerHTML = shown().map((b) => `<tr><td>${b.id}</td><td>${b.type}</td><td>${pill(b.status)}</td><td>${b.station}</td><td>${b.battery === null ? '-' : b.battery + '%'}</td><td>${b.rides}</td><td><button class="light" data-open="${b.id}">View</button><button class="red" data-retire="${b.id}">Delete</button></td></tr>`).join(''))
function open(id) {
  const b = R.bike(id)
  $('#overlay').hidden = false
  $('#modal').innerHTML = `<h3>Bike ${b.id}</h3>${pill(b.status)}<p>${b.station}</p><p>Last ride: ${b.last}</p>${b.problem ? `<div class="alert">${b.problem}</div>` : ''}${b.notes.map((n) => `<p>📝 ${n}</p>`).join('')}
  <p><textarea id="note" rows="3" style="width:100%" placeholder="Add a note..."></textarea></p><button data-note="${id}">Save note</button> ${b.status === 'Reported' ? `<button data-repair="${id}">Start repair</button>` : ''}${b.status === 'In repair' ? `<button data-ready="${id}">Finish repair</button>` : ''} <button class="light" id="close">Close</button>`
}
const show = () => { const h = location.hash || '#/'; document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.hash === h)); $('#overlay').hidden = true; ({ '#/stations': stations, '#/bikes': bikes }[h] || home)() }
document.addEventListener('click', (e) => {
  const d = e.target.dataset
  if (d.van) { R.sendVan(d.van); show() }
  if (d.open) open(d.open)
  if (d.retire) { R.retire(d.retire); rows() }
  if (d.sort) { sort = d.sort; rows() }
  if (d.note) { R.addNote(d.note, $('#note').value); open(d.note) }
  if (d.repair) { R.startRepair(d.repair); show() }
  if (d.ready) { R.finishRepair(d.ready); show() }
  if (e.target.id === 'export') R.exportCsv(shown())
  if (e.target.id === 'close') $('#overlay').hidden = true
})
document.addEventListener('input', (e) => { if (e.target.id === 'q') { query = e.target.value; rows() } if (e.target.id === 'f') { filter = e.target.value; rows() } })
addEventListener('hashchange', show)
show()
