const $ = (s) => document.querySelector(s)
const main = $('#main'), panel = $('#panel')
const api = async (path, method = 'GET', body) => {
  const res = await fetch('/api/' + path, { method, body: body && JSON.stringify(body) })
  if (!res.ok) throw new Error('Something went wrong')
  return res.json()
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const pill = (s) => `<span class="pill ${s.toLowerCase().replace(' ', '-')}">${esc(s)}</span>`
let contacts = [], filter = 'All', query = ''

async function home() {
  const [people, boxes, sent] = await Promise.all([api('contacts'), api('mailboxes'), api('sent')])
  const count = (s) => people.filter((c) => c.status === s).length
  main.innerHTML = `<h1>Welcome back, Demo! 👋</h1>
    <div class="grid four">
      <div class="card"><p class="label">TOTAL CONTACTS</p><p class="big">${people.length}</p></div>
      <div class="card"><p class="label">REPLIED</p><p class="big">${count('Replied')}</p></div>
      <div class="card"><p class="label">BOUNCED</p><p class="big">${count('Bounced')}</p></div>
      <div class="card"><p class="label">SENT</p><p class="big">${sent.length}</p></div>
    </div>
    <div class="card"><h2>Needs attention</h2>${boxes.filter((b) => b.problem).map((b) => `<div class="alert">${esc(b.address)}: ${esc(b.problem)}</div>`).join('') || '<p>Nothing here</p>'}</div>`
}

async function contactsPage() {
  contacts = await api('contacts')
  main.innerHTML = `<h1>Contacts</h1>
    <div class="bar">
      <input id="search" placeholder="Search..." >
      <button id="filter" class="plain">Status: ${filter}</button>
      <button id="export" class="plain icon"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 1v9m0 0L5 7m3 3 3-3M2 14h12" stroke="currentColor" fill="none"/></svg></button>
      <div class="menu" id="menu" hidden>${['All', 'Replied', 'Waiting', 'Bounced', 'New'].map((s) => `<button data-status="${s}">${s}</button>`).join('')}</div>
    </div>
    <div class="card"><table><thead><tr><th>Name</th><th>City</th><th>Status</th><th>Value</th><th></th></tr></thead><tbody id="rows"></tbody></table></div>`
  $('#search').addEventListener('input', (e) => { query = e.target.value; rows() })
  $('#filter').addEventListener('click', () => { $('#menu').hidden = !$('#menu').hidden })
  $('#export').addEventListener('click', exportCsv)
  $('#menu').addEventListener('click', (e) => { filter = e.target.dataset.status; $('#menu').hidden = true; $('#filter').textContent = 'Status: ' + filter; rows() })
  rows()
}
function visible() {
  return contacts.filter((c) => (filter === 'All' || c.status === filter) && c.name.toLowerCase().includes(query.toLowerCase()))
}
function rows() {
  $('#rows').innerHTML = visible().map((c) => `<tr data-id="${c.id}"><td><a href="#" class="open">${esc(c.name)}</a></td><td>${esc(c.city)}</td><td>${pill(c.status)}</td><td>$${c.value}</td><td><button class="danger remove">Delete</button></td></tr>`).join('') || '<tr><td colspan="5">No data</td></tr>'
  $('#rows').querySelectorAll('.open').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); openContact(a.closest('tr').dataset.id) }))
  $('#rows').querySelectorAll('.remove').forEach((b) => b.addEventListener('click', () => removeContact(b.closest('tr').dataset.id)))
}
function exportCsv() {
  const csv = ['name,city,status,value', ...visible().map((c) => [c.name, c.city, c.status, c.value].join(','))].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = 'contacts.csv'
  a.click()
}
async function removeContact(id) {
  await api('contacts/' + id, 'DELETE')
  contactsPage()
}
function openContact(id) {
  const c = contacts.find((x) => x.id === Number(id))
  panel.innerHTML = `<button class="plain" id="close">✕</button><h2>${esc(c.name)}</h2>${pill(c.status)}<p>${esc(c.city)}</p><p>Value: $${c.value}</p><p>${esc(c.note || 'No notes')}</p>
    <label for="message">Message</label><textarea id="message" name="message" rows="5"></textarea><button class="primary" id="send">Send</button>`
  panel.hidden = false
  requestAnimationFrame(() => panel.classList.add('open'))
  $('#close').addEventListener('click', closePanel)
  $('#send').addEventListener('click', () => sendMessage(c.id))
}
function closePanel() { panel.classList.remove('open'); panel.hidden = true }
async function sendMessage(contactId) {
  await api('send', 'POST', { contactId, text: $('#message').value })
  closePanel()
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) closePanel() })

async function mailboxes() {
  const boxes = await api('mailboxes')
  main.innerHTML = `<h1>Mailboxes</h1><div class="grid two start">${boxes.map((b) => `<div class="card">
    <h2>${esc(b.address)}</h2>${pill(b.state)}
    ${b.problem ? `<div class="alert">${esc(b.problem)}</div><button class="primary reconnect" data-id="${b.id}">Reconnect</button>` : ''}
    <p class="muted">Sent today: ${b.sentToday} of ${b.limit}</p>
    ${b.campaigns.map((c) => `<div class="card small">${esc(c)}<p class="muted">Campaign that uses this mailbox</p></div>`).join('')}</div>`).join('')}</div>`
  main.querySelectorAll('.reconnect').forEach((b) => b.addEventListener('click', async () => { await api(`mailboxes/${b.dataset.id}/reconnect`, 'POST'); mailboxes() }))
}

function settings() {
  main.innerHTML = `<h1>Settings</h1><div class="card"><form id="settings-form">
    <label for="sender">Sender name</label><input id="sender" name="sender">
    <label for="signature">Signature</label><textarea id="signature" name="signature" rows="4"></textarea>
    <label for="daily">Emails per day</label><input id="daily" name="daily" type="number" min="1" max="200">
    <label class="check"><input type="checkbox" id="tracking" name="tracking"> Track opens</label>
    <button class="primary">Save</button><p id="saved"></p></form></div>`
  const form = $('#settings-form'), old = JSON.parse(localStorage.getItem('settings') || '{}')
  for (const [k, v] of Object.entries(old)) form.elements[k].type === 'checkbox' ? (form.elements[k].checked = v) : (form.elements[k].value = v)
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const f = form.elements
    localStorage.setItem('settings', JSON.stringify({ sender: f.sender.value, signature: f.signature.value, daily: f.daily.value, tracking: f.tracking.checked }))
    $('#saved').textContent = 'Saved!'
  })
}

const PAGES = { '/': home, '/contacts': contactsPage, '/mailboxes': mailboxes, '/settings': settings }
async function show() {
  closePanel()
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === location.pathname))
  try { await (PAGES[location.pathname] || home)() } catch (err) { main.innerHTML = `<h1>${esc(err.message)}</h1>` }
}
$('#nav').addEventListener('click', (e) => {
  const a = e.target.closest('a')
  if (!a) return
  e.preventDefault()
  history.pushState({}, '', a.href)
  show()
})
addEventListener('popstate', show)
show()
