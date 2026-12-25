#!/usr/bin/env node
// Fetches the helper skills into one private folder (the "kit"). Works on Windows, macOS and Linux.
//
//   node install.mjs                       install everything that is missing
//   node install.mjs --only core,video     only these groups: core video website mobile astryx
//   node install.mjs --check               report what is installed, change nothing
//   node install.mjs --latest              newest versions instead of the tested ones
//
// If the computer has no ffmpeg, a private copy goes in the kit too, so reference videos can be read.
//
// It writes only inside the kit folder: UI_KIT_DIR, or ~/.claude/ui-redesign-kit.
// It never touches ~/.claude/skills, settings or hooks, so the helpers cannot trigger by themselves.
import { spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { KIT, TOOLS, findBrowser } from './lib.mjs'

const WIN = process.platform === 'win32'
const here = dirname(fileURLToPath(import.meta.url))
const lock = JSON.parse(readFileSync(join(here, 'skills.lock.json'), 'utf8'))
const RECORD = join(KIT, 'installed.json')

const args = process.argv.slice(2)
const flag = (n) => args.includes(n)
const GROUPS = ['core', 'video', 'website', 'mobile', 'astryx']
let only = null
if (flag('--only')) {
  only = (args[args.indexOf('--only') + 1] || '').split(',').map((s) => s.trim()).filter(Boolean)
  const bad = only.filter((g) => !GROUPS.includes(g))
  if (bad.length || !only.length) fail(`--only takes: ${GROUPS.join(', ')}`)
}
const known = new Set(['--only', '--check', '--latest', '--help'])
for (const [i, a] of args.entries()) if (!known.has(a) && args[i - 1] !== '--only') fail(`Unknown option ${a}`)
if (flag('--help')) {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 12).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'))
  process.exit(0)
}

function fail(msg) { console.error(`ERROR: ${msg}`); process.exit(1) }

function run(cmd, argv, opts = {}) {
  return new Promise((done) => {
    // npm is a .cmd file on Windows and needs a shell there. Every argument is a constant from the lock file.
    const p = spawn(cmd, argv, { stdio: ['ignore', 'pipe', 'pipe'], shell: WIN && cmd === 'npm', ...opts })
    let out = ''
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (out += d))
    p.on('error', (e) => done({ code: 127, out: String(e.message) }))
    p.on('close', (code) => done({ code, out }))
  })
}

function has(cmd, arg = '--version') {
  const r = spawnSync(cmd, [arg], { stdio: 'ignore', shell: WIN && cmd === 'npm', timeout: 15000 })
  return !r.error && r.status === 0
}

const readRecord = () => { try { return JSON.parse(readFileSync(RECORD, 'utf8')) } catch { return { skills: {}, npm: {} } } }
const record = readRecord()
const saveRecord = () => writeFileSync(RECORD, JSON.stringify(record, null, 2) + '\n')

// Copy plain files and folders only. Links in a downloaded repository could point outside it.
function copyPlain(from, to) {
  cpSync(from, to, { recursive: true, filter: (s) => !lstatSync(s).isSymbolicLink() })
}

async function fetchWithGit(repo, ref, paths, dir) {
  const git = (...a) => run('git', ['-C', dir, '-c', 'core.longpaths=true', '-c', 'core.autocrlf=false', ...a], { env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
  const steps = [
    ['init', '-q'],
    ['remote', 'add', 'origin', `https://github.com/${repo}.git`],
    ['sparse-checkout', 'set', '--no-cone', ...paths.map((p) => `/${p}/`), '/LICENSE*'],
    ['fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', ref],
    ['checkout', '-q', 'FETCH_HEAD'],
  ]
  for (const s of steps) {
    const r = await git(...s)
    if (r.code !== 0) throw new Error(`git ${s[0]}: ${r.out.trim().split('\n').pop()}`)
  }
  return (await git('rev-parse', 'HEAD')).out.trim()
}

async function fetchWithTar(repo, ref, dir) {
  const res = await fetch(`https://codeload.github.com/${repo}/tar.gz/${ref}`)
  if (!res.ok) throw new Error(`download answered ${res.status}`)
  const file = join(dir, 'repo.tgz')
  writeFileSync(file, Buffer.from(await res.arrayBuffer()))
  const r = await run('tar', ['-xzf', 'repo.tgz', '--strip-components=1'], { cwd: dir }) // no full path: some tars read C: as a server name
  rmSync(file, { force: true })
  // Windows cannot create a repository's symlinks without extra rights; the files we need are plain, and are checked below.
  if (r.code !== 0 && !WIN) throw new Error(`tar: ${r.out.trim().split('\n').pop()}`)
  return ref
}

async function installRepo(repo, entries) {
  const latest = flag('--latest')
  const ref = latest ? 'HEAD' : entries[0].sha
  const tmp = mkdtempSync(join(tmpdir(), 'uik-'))
  try {
    let got
    if (GIT) {
      try { got = await fetchWithGit(repo, ref, entries.map((e) => e.path), tmp) } catch (e) {
        rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp)
        console.log(`  ${repo}: ${e.message}; trying a plain download`)
        got = await fetchWithTar(repo, ref, tmp)
      }
    } else got = await fetchWithTar(repo, ref, tmp)
    for (const e of entries) {
      const src = join(tmp, ...e.path.split('/'))
      if (!existsSync(src)) throw new Error(`${e.path} is not in ${repo} any more`)
      const next = join(KIT, `.${e.id}.new`)
      const dest = join(KIT, e.id)
      rmSync(next, { recursive: true, force: true })
      copyPlain(src, next)
      const lic = readdirSync(tmp).find((f) => /^licen[cs]e/i.test(f))
      if (lic && !readdirSync(next).some((f) => /^licen[cs]e/i.test(f))) cpSync(join(tmp, lic), join(next, 'LICENSE'))
      rmSync(dest, { recursive: true, force: true })
      // Antivirus on Windows can hold a new folder for a moment, which makes a rename fail.
      try { renameSync(next, dest) } catch { copyPlain(next, dest); rmSync(next, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
      record.skills[e.id] = { repo, version: got, license: e.license, tested: got === e.sha, installed: new Date().toISOString().slice(0, 10) }
      console.log(`  ok   ${e.id.padEnd(16)} ${e.job}`)
    }
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
}

const inKit = (e) => existsSync(join(KIT, e.id, 'SKILL.md')) || (existsSync(join(KIT, e.id)) && readdirSync(join(KIT, e.id)).some((d) => existsSync(join(KIT, e.id, d, 'SKILL.md'))))
const pkgName = (spec) => spec.replace(/(.)@[^/@]+$/, '$1')
const npmIn = (e) => e.packages.every((p) => existsSync(join(TOOLS, 'node_modules', ...pkgName(p).split('/'))))
const stale = (e) => !flag('--latest') && record.skills[e.id]?.tested && record.skills[e.id].version !== e.sha

async function npmInstall(packages) {
  mkdirSync(TOOLS, { recursive: true })
  if (!existsSync(join(TOOLS, 'package.json'))) writeFileSync(join(TOOLS, 'package.json'), '{ "name": "ui-redesign-tools", "private": true }\n')
  return run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error', ...packages], { cwd: TOOLS })
}

function report() {
  const ff = has('ffmpeg', '-version') ? 'on this computer' : existsSync(join(TOOLS, 'node_modules', 'ffmpeg-static')) ? 'in the kit' : null
  const browser = findBrowser()
  const py = ['python3', 'python', 'py'].find((c) => has(c)) || null
  const how = (win, mac, linux) => (WIN ? win : process.platform === 'darwin' ? mac : linux)
  const lines = []
  console.log(`\nKit folder: ${KIT}`)
  for (const e of lock.skills) lines.push([e.id, inKit(e), inKit(e) ? `${e.job} (${e.repo})${record.skills[e.id]?.tested ? '' : ' (not the tested version)'}` : 'missing', e.group])
  for (const e of lock.npm) lines.push([e.id, npmIn(e), npmIn(e) ? `${e.job} (${e.packages[0]})` : 'missing', e.group])
  for (const [id, ok, text, group] of lines) console.log(`  ${ok ? 'ok  ' : 'MISS'} ${id.padEnd(16)} ${text}  [${group}]`)
  console.log('\nPrograms on this computer:')
  console.log(`  ${browser ? 'ok  ' : 'MISS'} browser          ${browser ? basename(browser) : 'needs Edge or Chrome to look at the app'}`)
  console.log(`  ${ff ? 'ok  ' : 'MISS'} ffmpeg           ${ff || `needed for videos: ${how('winget install Gyan.FFmpeg', 'brew install ffmpeg', 'sudo apt install ffmpeg')}`}`)
  console.log(`  ${py ? 'ok  ' : 'MISS'} python           ${py || `needed for the palette library and the watch skill: ${how('winget install Python.Python.3.12', 'brew install python', 'sudo apt install python3')}`}`)
  const yt = has('yt-dlp')
  console.log(`  ${yt ? 'ok  ' : '-   '} yt-dlp           ${yt ? 'ok' : `only for YouTube and other video links: ${how('winget install yt-dlp.yt-dlp', 'brew install yt-dlp', 'pipx install yt-dlp')}`}`)
  return lines.filter(([, ok, , g]) => !ok && (!only || only.includes(g))).map(([id]) => id)
}

const GIT = has('git')
{
  if (Number(process.versions.node.split('.')[0]) < 18) fail('Node 18 or newer is needed. Get it from nodejs.org.')
  if (flag('--check')) process.exit(report().length ? 2 : 0)

  mkdirSync(KIT, { recursive: true })
  const wanted = (e) => !only || only.includes(e.group)
  const todo = lock.skills.filter((e) => wanted(e) && (flag('--latest') || !inKit(e) || stale(e)))
  const byRepo = Map.groupBy ? Map.groupBy(todo, (e) => e.repo) : todo.reduce((m, e) => m.set(e.repo, [...(m.get(e.repo) || []), e]), new Map())
  const failed = []
  console.log(todo.length ? `Fetching ${todo.length} helper skills from GitHub${GIT ? '' : ' (git not found, using plain downloads)'}...` : 'All helper skills are already here.')
  const queue = [...byRepo]
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job; (job = queue.shift()); ) {
      try { await installRepo(...job) } catch (e) { failed.push(...job[1].map((x) => x.id)); console.log(`  FAIL ${job[0]}: ${e.message}`) }
    }
  }))
  const packs = lock.npm.filter((e) => wanted(e) && (flag('--latest') || !npmIn(e)))
  if (packs.length) {
    console.log(`Installing tools from npm: ${packs.map((e) => e.id).join(', ')}...`)
    const r = await npmInstall(packs.flatMap((e) => (flag('--latest') ? e.packages.map((p) => pkgName(p) + '@latest') : e.packages)))
    if (r.code !== 0) { failed.push(...packs.map((e) => e.id)); console.log(`  FAIL npm: ${r.out.trim().split('\n').slice(-3).join(' | ')}`) } else for (const e of packs) { record.npm[e.id] = { packages: e.packages }; console.log(`  ok   ${e.id.padEnd(16)} ${e.job}`) }
  }
  if ((!only || only.includes('video')) && !has('ffmpeg', '-version') && !existsSync(join(TOOLS, 'node_modules', 'ffmpeg-static'))) {
    console.log('Putting ffmpeg in the kit...')
    const r = await npmInstall(lock.ffmpeg_fallback)
    console.log(r.code === 0 ? '  ok   ffmpeg' : `  FAIL ffmpeg: ${r.out.trim().split('\n').slice(-2).join(' | ')}`)
  }
  saveRecord()
  const missing = report()
  if (missing.length) { console.log(`\nStill missing: ${missing.join(', ')}. The rest works without them; see "When a helper is missing" in references/skill-map.md.`); process.exit(2) }
  console.log('\nReady.')
}
