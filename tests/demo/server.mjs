// A small made-up sales app with a deliberately poor interface. The tests look at it, and you can try the skill on it.
//   node tests/demo/server.mjs [port]      then open http://localhost:4567 (test sign-in: demo@example.com / demo)
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const site = join(dirname(fileURLToPath(import.meta.url)), 'site')
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' }
const NAMES = ['Harbor Dental', 'Northline Studio', 'Oak and Pine', 'Bluebird Travel', 'Kestrel Fitness', 'Marlow Interiors', 'Fernway Clinic', 'Summit Roofing', 'Copper Kettle Cafe', 'Lantern Books', 'Tideway Physio and Sports Rehabilitation Centre', 'Juniper Legal']
const STATUS = ['Replied', 'Waiting', 'Bounced', 'New']
const fresh = () => ({
  contacts: NAMES.map((name, i) => ({ id: i + 1, name, city: ['Leeds', 'Bristol', 'York'][i % 3], status: STATUS[i % 4], value: 320 + ((i * 737) % 2900), note: i % 3 ? '' : 'Asked for prices last week' })),
  mailboxes: [
    { id: 1, address: 'sales@example.com', state: 'Connected', sentToday: 32, limit: 50, campaigns: ['Dentists in Leeds', 'Cafes', 'Studios'], problem: '' },
    { id: 2, address: 'hello@example.com', state: 'Needs attention', sentToday: 0, limit: 50, campaigns: [], problem: 'The mail provider asks for a new sign-in. Open the provider, sign in again, then press Reconnect.' },
    { id: 3, address: 'team@example.com', state: 'Connected', sentToday: 11, limit: 30, campaigns: ['Clinics'], problem: '' },
  ],
  sent: [],
})

export function start(port = 4567, folder = site) {
  let data = fresh()
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x')
    const json = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
    const signedIn = /(^|; )demo=1/.test(req.headers.cookie || '')
    let body = ''
    req.on('data', (d) => (body += d))
    req.on('end', () => {
      if (pathname === '/api/login' && req.method === 'POST') {
        const { email, password } = JSON.parse(body || '{}')
        if (email !== 'demo@example.com' || password !== 'demo') return json(401, { error: 'Wrong email or password' })
        res.setHeader('set-cookie', 'demo=1; Path=/; HttpOnly; SameSite=Lax')
        return json(200, { ok: true })
      }
      if (pathname.startsWith('/api/') && !signedIn) return json(401, { error: 'Sign in first' })
      if (pathname === '/api/contacts') return json(200, data.contacts)
      if (pathname === '/api/mailboxes') return json(200, data.mailboxes)
      if (pathname === '/api/sent') return json(200, data.sent)
      if (pathname === '/api/send' && req.method === 'POST') { data.sent.push(JSON.parse(body)); return json(200, { ok: true }) }
      const del = pathname.match(/^\/api\/contacts\/(\d+)$/)
      if (del && req.method === 'DELETE') { data.contacts = data.contacts.filter((c) => c.id !== Number(del[1])); return json(200, { ok: true }) }
      const fix = pathname.match(/^\/api\/mailboxes\/(\d+)\/reconnect$/)
      if (fix && req.method === 'POST') { Object.assign(data.mailboxes.find((m) => m.id === Number(fix[1])) || {}, { state: 'Connected', problem: '' }); return json(200, { ok: true }) }
      if (pathname.startsWith('/api/')) return json(404, { error: 'Not found' })
      if (!extname(pathname) && pathname !== '/login' && !signedIn) { res.writeHead(302, { location: '/login' }); return res.end() }
      const file = normalize(join(folder, extname(pathname) ? pathname : pathname === '/login' ? 'login.html' : 'index.html'))
      try {
        if (!file.startsWith(normalize(folder))) throw new Error('outside')
        const out = readFileSync(file)
        res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' })
        res.end(out)
      } catch { res.writeHead(404); res.end('Not found') }
    })
  })
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done({ base: `http://localhost:${server.address().port}`, data: () => data, stop: () => new Promise((r) => { server.closeAllConnections(); server.close(r) }) })))
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const s = await start(Number(process.argv[2]) || 4567)
  console.log(`Demo app: ${s.base}  (demo@example.com / demo)`)
}
