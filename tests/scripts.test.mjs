// node --test tests/          needs the kit: node skills/ui-redesign/scripts/install.mjs --only core,video
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { ffmpeg } from '../skills/ui-redesign/scripts/lib.mjs'
import { start } from './demo/server.mjs'
import { startTraps } from './traps.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const skill = join(here, '..', 'skills', 'ui-redesign')
const tmp = mkdtempSync(join(tmpdir(), 'uir-'))
after(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }))
const run = (script, ...args) => new Promise((done) => {
  const p = spawn(process.execPath, [join(skill, 'scripts', script), ...args])
  let out = ''
  p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d))
  p.on('close', (code) => done({ code, out }))
})

describe('the skill folder', () => {
  const md = readFileSync(join(skill, 'SKILL.md'), 'utf8').replace(/\r/g, '')
  test('the head of SKILL.md keeps to the Agent Skills limits', () => {
    const head = Object.fromEntries([...md.match(/^---\n([\s\S]*?)\n---/)[1].matchAll(/^([\w-]+): ?(.*)$/gm)].map((m) => [m[1], m[2]]))
    assert.equal(head.name, 'ui-redesign')
    assert.ok(head.description.length <= 1024 && !/[<>]/.test(head.description))
    assert.ok(head.compatibility.length <= 500)
    assert.deepEqual(Object.keys(head).filter((k) => !['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'].includes(k)), [])
    assert.ok(md.split('\n').length < 500)
  })
  test('every file that is linked or named exists', () => {
    for (const f of ['SKILL.md', ...readdirSync(join(skill, 'references')).map((x) => `references/${x}`)]) {
      const text = readFileSync(join(skill, f), 'utf8')
      for (const [, link] of text.matchAll(/\]\(([\w./-]+\.md)\)/g)) assert.ok(existsSync(join(skill, dirname(f), link)), `${f} links to ${link}`)
      for (const [, name] of text.matchAll(/scripts\/([\w-]+\.mjs)/g)) assert.ok(existsSync(join(skill, 'scripts', name)), `${f} names ${name}`)
    }
  })
  test('the plugin files are valid and agree', () => {
    const read = (f) => JSON.parse(readFileSync(join(here, '..', '.claude-plugin', f), 'utf8'))
    assert.equal(read('plugin.json').name, 'ui-redesign')
    assert.deepEqual(read('marketplace.json').plugins.map((p) => [p.name, p.source]), [['ui-redesign', './']])
  })
})

describe('palette.mjs', () => {
  test('every measured pair passes for very different colors', async () => {
    for (const c of ['#5b5bd6', '#6b2d5c', '#ffe600', '#111111', '#00e5a0']) {
      const out = join(tmp, 'color' + c.slice(1))
      const r = await run('palette.mjs', 'build', '--accent', c, '--out', out)
      assert.equal(r.code, 0, `${c}: ${r.out}`)
      const made = JSON.parse(readFileSync(join(out, 'tokens.json'), 'utf8'))
      assert.ok(made.dark.accent)
      assert.ok(made.contrast.light.some((x) => x.text === 'danger-mark'))
      assert.ok(!made.notes.some((n) => /color-blind/.test(n)), made.notes.join())
    }
  })
  test('a logo gives its own color', async () => {
    const svg = join(tmp, 'logo.svg')
    writeFileSync(svg, '<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#0f766e"/><circle r="8" fill="#ffb020"/></svg>')
    assert.match((await run('palette.mjs', 'logo', svg)).out, /Accent to start from: #0f766e/)
  })
})

describe('inventory.mjs', () => {
  test('finds what a redesign lost, and lists the parts that open', async () => {
    const app = join(tmp, 'src'), saved = join(tmp, 'before.json')
    mkdirSync(app)
    const page = (extra) => `export const Page = () => <div><button onClick={save}>Save</button>${extra}<Dialog open={x}/><input name="email"/></div>`
    writeFileSync(join(app, 'page.tsx'), page('<button onClick={archive}>Archive</button>'))
    const first = await run('inventory.mjs', app, '--save', saved)
    assert.match(first.out, /- Dialog in page\.tsx/)
    assert.equal((await run('inventory.mjs', app, '--compare', saved)).code, 0)
    writeFileSync(join(app, 'page.tsx'), page(''))
    const r = await run('inventory.mjs', app, '--compare', saved)
    assert.equal(r.code, 2)
    assert.match(r.out, /actions: archive/)
  })
  test('knows how different frameworks write things, and says when it is blind', async () => {
    const app = join(tmp, 'mixed'), saved = join(tmp, 'mixed.json')
    mkdirSync(join(app, 'public'), { recursive: true })
    writeFileSync(join(app, 'public', 'a.vue'), '<input accept="image/*"><button @click="remove(id)">Delete</button><input v-model="form.email"><b (click)="undo()">x</b><p>/* note */</p>')
    writeFileSync(join(app, 'b.tsx'), "const l = api.get<Contact[]>('/x'); fetch(`${API}/y`, { method: 'DELETE' })\nconst X = () => <a onClick={async () => { setOpen(false); if (ok) await sendInvite(id) }}><input {...register('phone')}/></a>")
    const first = await run('inventory.mjs', app, '--save', saved)
    const { can } = JSON.parse(readFileSync(saved, 'utf8'))
    assert.deepEqual(Object.keys(can.handlers).sort(), ['remove', 'sendInvite', 'setOpen', 'undo'])
    assert.deepEqual(Object.keys(can.calls).sort(), ['/x', 'DELETE /y'])
    assert.deepEqual(Object.keys(can.fields).sort(), ['form.email', 'phone'])
    assert.match(first.out, /NOTHING FOUND of: screens/)
    const empty = join(tmp, 'empty'), none = join(tmp, 'none.json')
    mkdirSync(empty); writeFileSync(join(empty, 'x.swift'), 'Button("Save") { save() }')
    await run('inventory.mjs', empty, '--save', none)
    assert.equal((await run('inventory.mjs', empty, '--compare', none)).code, 2)
  })
})

describe('motion.mjs', () => {
  test('measures a movement in a recording', async () => {
    const video = join(tmp, 'move.mp4'), out = join(tmp, 'move')
    // A box stands still, slides for 400 ms, and stands still again.
    await ffmpeg(['-v', 'error', '-f', 'lavfi', '-i', 'color=white:s=640x360:r=60:d=2', '-f', 'lavfi', '-i', 'color=black:s=120x120:r=60:d=2', '-filter_complex', "[0][1]overlay=x='40+400*clip((t-0.8)/0.4,0,1)':y=120", '-pix_fmt', 'yuv420p', video])
    assert.equal((await run('motion.mjs', 'study', video, out)).code, 0)
    const moves = JSON.parse(readFileSync(join(out, 'moves.json'), 'utf8')).filter((m) => !m.instant)
    assert.equal(moves.length, 1)
    assert.ok(Math.abs(moves[0].seen_ms - 400) <= 50, `measured ${moves[0].seen_ms} ms`)
  })
})

describe('look.mjs on the demo app', () => {
  let app, list
  before(async () => {
    app = await start(0)
    list = join(tmp, 'pages.json')
    const conf = JSON.parse(readFileSync(join(here, 'demo', 'pages.json'), 'utf8'))
    conf.base = app.base
    conf.pages['press-delete'] = { path: '/contacts', click: ['tbody .remove'] }
    writeFileSync(list, JSON.stringify(conf))
    const r = await run('look.mjs', 'login', list)
    assert.equal(r.code, 0, r.out)
  })
  after(() => app.stop())

  test('check finds the mistakes that were put in, and only reads', async () => {
    const r = await run('look.mjs', 'check', list, '--only', 'contacts,mailboxes')
    assert.equal(r.code, 2)
    for (const what of [/2 of 2 pages checked/, /text too faint: #a5a0c8 on #ffffff/, /Buttons must have discernible text/, /no visible keyboard focus on button "Delete"/, /too wide at 390px/, /pale tags/, /whole sentences in color/, /different heights/]) assert.match(r.out, what)
  })
  test('shots takes every picture, and a click that would delete something is blocked', async () => {
    const out = join(tmp, 'shots')
    const r = await run('look.mjs', 'shots', list, out, '--only', 'home,contacts,press-delete', '--widths', '1366,390')
    assert.match(r.out, /5 of 6 pictures/)
    assert.match(r.out, /press-delete-390-light: NO PICTURE, cannot press tbody \.remove: (something else covers it|it is off the screen)/)
    assert.equal(r.code, 2)
    assert.match(r.out, /Blocked because it could change data: DELETE \/api\/contacts\/1/)
    assert.equal(app.data().contacts.length, 12)
    assert.ok(statSync(join(out, 'some-1366-light.jpg')).size > 10000)
    cpSync(out, join(tmp, 'later'), { recursive: true })
    assert.match((await run('look.mjs', 'pair', out, join(tmp, 'later'), join(tmp, 'pair.jpg'))).out, /5 screens side by side/)
  })
  test('faked answers show the empty and the broken page', async () => {
    const out = join(tmp, 'faked')
    const r = await run('look.mjs', 'shots', list, out, '--only', 'contacts-none,contacts-broken', '--widths', '1366')
    assert.match(r.out, /2 of 2 pictures[\s\S]*No page errors/)
    assert.ok(existsSync(join(out, 'some-1366-light.jpg')))
  })
  test('tasks notices when the app no longer sends or saves the same', async () => {
    const saved = join(tmp, 'tasks.json'), site = join(tmp, 'site')
    const first = await run('look.mjs', 'tasks', list, '--save', saved)
    assert.equal(first.code, 0, first.out)
    assert.match(first.out, /POST \/api\/send \{"contactId":1,"text":"Hello"\}/)
    assert.match(first.out, /file contacts\.csv [0-9a-f]{10}/)
    assert.equal(app.data().sent.length, 0)
    // A redesign that forgot the text of the message and the filter of the export.
    cpSync(join(here, 'demo', 'site'), site, { recursive: true })
    const js = readFileSync(join(site, 'app.js'), 'utf8')
    writeFileSync(join(site, 'app.js'), js.replace(", text: $('#message').value", '').replace("'name,city,status,value', ...visible()", "'name,city,status,value', ...contacts"))
    const broken = await start(0, site), other = join(tmp, 'other')
    mkdirSync(other)
    writeFileSync(join(other, 'pages.json'), readFileSync(list, 'utf8').replace(app.base, broken.base))
    writeFileSync(join(other, 'signin.json'), readFileSync(join(tmp, 'signin.json')))
    const r = await run('look.mjs', 'tasks', join(other, 'pages.json'), '--compare', saved)
    await broken.stop()
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /DIFFERENT send-a-message/)
    assert.match(r.out, /DIFFERENT export-replied/)
    assert.match(r.out, /same {6}delete-a-contact/)
  })
  test('feel measures an animation, notices a missing one, and goes on after a failure', async () => {
    const conf = JSON.parse(readFileSync(list, 'utf8'))
    conf.moves = { 'not-there': { path: '/contacts', do: '#nothing' }, ...conf.moves }
    writeFileSync(list, JSON.stringify(conf))
    const r = await run('look.mjs', 'feel', list, join(tmp, 'moves'), '--only', 'not-there,open-contact,open-status-menu')
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /not-there: NOT MEASURED, cannot press #nothing: it is not on the page/)
    assert.match(r.out, /open-contact\n\s+400 ms in all; right 400 ms/)
    assert.match(r.out, /open-status-menu\n\s+NOTHING MOVES/)
    assert.match(r.out, /open-contact: animates right/)
  })
})

describe('look.mjs on pages that could fool it', () => {
  let app
  const ask = async (mode, conf, ...args) => {
    const list = join(mkdtempSync(join(tmp, 'trap-')), 'pages.json')
    writeFileSync(list, JSON.stringify({ base: app.base, ...conf }))
    return run('look.mjs', mode, list, ...args)
  }
  before(async () => { app = await startTraps() })
  after(() => app.stop())

  test('a wrong password is not saved as a sign-in, also when the address changes or stays', async () => {
    const login = (pw) => ({ login: { path: '/login', steps: [{ type: ['#pw', pw] }, 'button'] } })
    const [good, bad] = [await ask('login', login('right')), await ask('login', login('wrong'))]
    assert.equal(good.code, 0, good.out)
    assert.equal(bad.code, 1, bad.out)
    assert.match(bad.out, /nothing was saved/)
  })
  test('only an allowed POST that reads gets through', async () => {
    const r = await ask('shots', { allow: ['/graphql'], pages: { calls: { path: '/calls', click: ['#q', '#m', '#n'] }, form: { path: '/form', click: 'button' }, live: '/live', hash: '/hash#/contacts', scroller: '/scroller' } }, join(tmp, 'trap-shots'), '--widths', '390')
    assert.deepEqual(app.wrote, ['POST /graphql'])
    assert.match(r.out, /5 of 5 pictures/)
    assert.match(r.out, /Blocked.*POST \/graphql\/12/)
    assert.match(r.out, /Blocked.*POST \/delete/)
    assert.match(r.out, /NOT blocked, because it is a live connection: localhost:\d+\/socket/)
    assert.match(r.out, /ended up on \/hash#\/login instead of \/hash#\/contacts/)
    assert.match(r.out, /scroller-390-light: 510px too wide inside its main area/)
  })
  test('the keyboard check goes on after frames and web components', async () => {
    const r = await ask('check', { pages: { keys: '/keys' } })
    assert.match(r.out, /no visible keyboard focus on button "Last"/)
    assert.doesNotMatch(r.out, /focus on button "(one|two)"/)
  })
  test('sweep finds what was always broken, tells it from new errors, and changes nothing', async () => {
    const saved = join(tmp, 'sweep.json')
    app.wrote.length = 0
    const first = await ask('sweep', { writes: true, pages: { table: '/table' } }, '--save', saved)
    assert.equal(first.code, 2, first.out)
    for (const what of [/^3 pages opened/m, /\/noisy, opening: script error: .*broken from the start/, /Not pressed.*Leave.*Bin it/, /\/table, pressing "Worth": script error: .*cannot sort/, /\/table, pressing "Old ones": the server answered 500 to GET \/broken/, /\/linked, pressing "Show": script error: .*cannot show Mine/, /Not pressed.*Delete all/]) assert.match(first.out, what)
    assert.doesNotMatch(first.out, /pressing "(Start|Name|View)"/)
    assert.deepEqual(app.wrote, [])
    assert.equal((await ask('sweep', { pages: { table: '/table' } }, '--compare', saved)).code, 0)
    const known = JSON.parse(readFileSync(saved, 'utf8'))
    writeFileSync(saved, JSON.stringify(Object.fromEntries(Object.entries(known).filter(([k]) => !/cannot sort/.test(k)))))
    const later = await ask('sweep', { pages: { table: '/table' } }, '--compare', saved)
    assert.equal(later.code, 2)
    assert.match(later.out, /NEW, .*\n {2}- [^\n]*cannot sort\n\nOld, /)
  })
  test('check tries the widths it is given and names what sticks out', async () => {
    const r = await ask('check', { pages: { wide: '/wide', long: '/long' } }, '--widths', '1440,600')
    assert.match(r.out, /100px too wide at 600px, so the page scrolls sideways, because of nav\.tabs "Many tabs"/)
    assert.match(r.out, /\d+px too wide at 1440px, so the page scrolls sideways\n\s+on long/)
  })
  test('feel --reduced sees a movement that a script draws', async () => {
    const r = await ask('feel', { moves: { script: { path: '/script-move', do: '#b' } } }, join(tmp, 'reduced'), '--reduced')
    assert.match(r.out, /script: \d+ frames were drawn with reduced motion/)
  })
  test('seen compares the coverage list with the pictures', async () => {
    const md = join(tmp, 'COVERAGE.md'), pics = join(tmp, 'pics')
    mkdirSync(pics)
    for (const f of ['home-1440-light.png', 'extra.png']) writeFileSync(join(pics, f), '')
    writeFileSync(md, '| Step | Done |\n| --- | --- |\n| Frame | yes |\n\n| Place | Now | Seen |\n| --- | --- | --- |\n| Home | faster | home-1440-light.png |\n| Menu | clearer | menu.png |\n| Dialog | clearer | |\n')
    const r = await run('look.mjs', 'seen', md, pics)
    assert.equal(r.code, 2)
    for (const what of [/1 of 3 rows/, /Menu: menu\.png does not exist/, /Dialog: no picture/, /belong to no row: extra\.png/]) assert.match(r.out, what)
  })
  test('feel sees a late start and a page that is busy', async () => {
    const r = await ask('feel', { moves: { late: { path: '/late', do: '#b' }, busy: { path: '/busy', do: '#b' } } }, join(tmp, 'trap-moves'))
    const [, late] = r.out.match(/late: takes (\d+) ms before it starts to move/) || []
    assert.ok(late >= 580, r.out)
    // The page blocks for 250 ms. How much of that shows as a pause depends on the computer; over 100 ms is reported.
    assert.match(r.out, /busy: stands still for \d+ ms/)
    const [, busy] = r.out.match(/page busy for up to (\d+) ms/) || []
    assert.ok(busy >= 240, r.out)
  })
})
