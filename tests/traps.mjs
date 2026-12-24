// Small pages that once fooled look.mjs, or could. Used by the tests.
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'

const page = (body) => `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Trap</title><style>body{margin:0;font:16px sans-serif}</style><h1>Trap</h1>${body}`
const PAGES = {
  '/login': page('<form><input id="pw" type="password" aria-label="Password"><button>Sign in</button></form><p id="e"></p><script>document.forms[0].onsubmit=(e)=>{e.preventDefault();if(pw.value==="right")document.forms[0].remove();else history.pushState(0,"","/login?error=1")}</script>'),
  '/form': page('<form method="post" action="/delete"><button>Delete everything</button></form>'),
  '/hash': page('<script>if(location.hash==="#/contacts")location.hash="#/login"</script>'),
  '/calls': page('<button id="q">Search</button><button id="m">Change</button><button id="n">Below</button><script>const go=(u,b)=>fetch(u,{method:"POST",body:b});q.onclick=()=>go("/graphql","query { a }");m.onclick=()=>go("/graphql","mutation { b }");n.onclick=()=>go("/graphql/12","")</script>'),
  '/live': page('<script>new WebSocket(`ws://${location.host}/socket`)</script>'),
  '/scroller': page('<main style="height:100vh;overflow:auto"><div style="width:900px;height:20px">wide</div></main>'),
  '/keys': page('<iframe srcdoc="<button>a</button><button>b</button>" title="Frame"></iframe><x-y></x-y><button id="last" style="outline:none">Last</button><script>customElements.define("x-y",class extends HTMLElement{connectedCallback(){this.attachShadow({mode:"open"}).innerHTML="<button>one</button><button>two</button>"}})</script>'),
  '/late': page('<button id="b">Open</button><div id="d" style="width:100px;height:100px;background:#06c;transform:translateX(0)"></div><script>b.onclick=()=>setTimeout(()=>d.animate([{transform:"translateX(0)"},{transform:"translateX(300px)"}],400),600)</script>'),
  '/busy': page('<button id="b">Open</button><div id="d" style="width:100px;height:100px;background:#06c;position:relative;left:0"></div><script>b.onclick=()=>{d.animate([{left:0},{left:"300px"}],600);setTimeout(()=>{const t=performance.now();while(performance.now()-t<250);},150)}</script>'),
}

export function startTraps() {
  const wrote = []
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x')
    if (req.method !== 'GET') { wrote.push(`${req.method} ${pathname}`); res.end('{}'); return }
    res.writeHead(PAGES[pathname] ? 200 : 404, { 'content-type': 'text/html' })
    res.end(PAGES[pathname] || 'no')
  })
  server.on('upgrade', (req, socket) => {
    const key = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
    socket.on('error', () => {}).write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${key}\r\n\r\n`)
  })
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done({ base: `http://localhost:${server.address().port}`, wrote, stop: () => new Promise((r) => { server.closeAllConnections(); server.close(r); setTimeout(r, 500).unref() }) })))
}
