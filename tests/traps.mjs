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
  // Sorting by the second column has always crashed, the menu asks a page that fails, and two buttons would change data.
  '/table': page(`<a href="/linked">Next page</a><a href="/logout">Leave</a><button id="v" aria-haspopup="menu">View</button><div id="menu" role="menu" hidden><button role="menuitem">Old ones</button></div><button id="d">Delete all</button><button id="s">Start</button><table><thead><tr><th><button id="n">Name</button></th><th><button id="w">Worth</button></th></tr></thead><tbody><tr><td>A row that is long enough</td><td>1</td></tr></tbody></table><script>v.onclick=()=>menu.hidden=!menu.hidden;menu.onclick=()=>fetch("/broken");w.onclick=()=>{throw new Error("cannot sort")};d.onclick=s.onclick=()=>fetch("/start",{method:"POST"}).then((r)=>r.json())</script>`),
  '/linked': page('<select id="s" aria-label="Show"><option>All</option><option>Mine</option></select><p>Enough words to be a page</p><a href="/noisy">Payments</a><a href="/items/1/destroy">Bin it</a><a href="/items/2">Delete</a><script>s.onchange=()=>{throw new Error("cannot show "+s.value)}</script>'),
  '/noisy': page('<p>This page reports each visit</p><script>fetch("/visit",{method:"POST"}).catch(()=>{});setTimeout(()=>{throw new Error("broken from the start")},50)</script>'),
  '/long': page(`<p style="white-space:nowrap">${'one long line '.repeat(20)}</p>`),
  '/wide': page('<div class="wrap"><nav class="tabs" style="width:700px;height:20px">Many tabs</nav></div>'),
  '/script-move': page('<button id="b">Open</button><div id="d" style="width:100px;height:100px;background:#06c"></div><script>b.onclick=()=>{let i=0;const go=()=>{d.style.marginLeft=(i+=6)+"px";if(i<300)requestAnimationFrame(go)};go()}</script>'),
  '/busy': page('<button id="b">Open</button><div id="d" style="width:100px;height:100px;background:#06c;position:relative;left:0"></div><script>b.onclick=()=>{d.animate([{left:0},{left:"300px"}],600);setTimeout(()=>{const t=performance.now();while(performance.now()-t<250);},150)}</script>'),
}

export function startTraps() {
  const wrote = []
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x')
    if (req.method !== 'GET') { wrote.push(`${req.method} ${pathname}`); res.end('{}'); return }
    if (/^\/(logout|items)/.test(pathname)) wrote.push(`GET ${pathname}`)
    res.writeHead(pathname === '/broken' ? 500 : PAGES[pathname] ? 200 : 404, { 'content-type': 'text/html' })
    res.end(PAGES[pathname] || 'no')
  })
  server.on('upgrade', (req, socket) => {
    const key = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
    socket.on('error', () => {}).write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${key}\r\n\r\n`)
  })
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done({ base: `http://localhost:${server.address().port}`, wrote, stop: () => new Promise((r) => { server.closeAllConnections(); server.close(r); setTimeout(r, 500).unref() }) })))
}
