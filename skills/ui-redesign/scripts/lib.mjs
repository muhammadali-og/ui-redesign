// Shared by the other scripts: where the kit is, and which ffmpeg and browser to use.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

export const KIT = resolve(process.env.UI_KIT_DIR || join(homedir(), '.claude', 'ui-redesign-kit'))
export const TOOLS = join(KIT, 'tools')

export function die(msg) { console.error(`ERROR: ${msg}`); process.exit(1) }

export function ffmpegPath() {
  const own = join(TOOLS, 'node_modules', 'ffmpeg-static', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg')
  for (const c of [process.env.FFMPEG_PATH, 'ffmpeg', own]) {
    if (!c) continue
    const r = spawnSync(c, ['-version'], { stdio: 'ignore' })
    if (!r.error && r.status === 0) return c
  }
  die('ffmpeg was not found. Run install.mjs, which puts a copy in the kit.')
}

export function need(file) {
  if (!file || !existsSync(file)) die(`file not found: ${file ?? '(none given)'}`)
  return resolve(file)
}

// Runs ffmpeg and returns what it wrote to stdout.
export function ffmpeg(argv, onData) {
  return new Promise((done, bad) => {
    const p = spawn(ffmpegPath.cached ??= ffmpegPath(), ['-hide_banner', '-nostdin', ...argv], { stdio: ['ignore', 'pipe', 'pipe'] })
    const parts = []
    let err = ''
    p.stdout.on('data', onData ?? ((d) => parts.push(d)))
    p.stderr.on('data', (d) => (err = (err + d).slice(-20000)))
    p.on('error', bad)
    p.on('close', (code) => done({ code, err, out: Buffer.concat(parts) }))
  })
}

export function findBrowser() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH
  const roots = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean)
  const list = process.platform === 'win32'
    ? roots.flatMap((r) => [join(r, 'Google/Chrome/Application/chrome.exe'), join(r, 'Microsoft/Edge/Application/msedge.exe')])
    : process.platform === 'darwin'
      ? ['Google Chrome', 'Microsoft Edge'].map((n) => `/Applications/${n}.app/Contents/MacOS/${n}`)
      : ['google-chrome', 'google-chrome-stable', 'microsoft-edge', 'chromium', 'chromium-browser'].map((n) => `/usr/bin/${n}`)
  return list.find((p) => existsSync(p)) || null
}

// A package from the kit's own node_modules, so nothing is added to the user's project.
export const fromKit = createRequire(join(TOOLS, 'package.json'))

export async function openBrowser(options = {}) {
  let chromium
  try { ({ chromium } = fromKit('playwright-core')) } catch { die('the browser tool is not in the kit. Run install.mjs.') }
  const executablePath = findBrowser()
  if (!executablePath) die('no Chrome or Edge was found. Install one, or set CHROME_PATH to its program file.')
  return chromium.launch({ executablePath, headless: true, ...options })
}
