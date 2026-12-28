/**
 * Simulated backend for `nuxt dev` in a browser and for UI checks (never used inside the app).
 * Scenario via URL: ?scenario=fresh (nothing set up, default) | ready (AI programs in every state) | connected (one AI
 * program connected, for the website) | error | update | starting | temporary (macOS app still on the disk image) |
 * no-tray (Linux desktop without tray icons) | no-ai (no AI assistant found) |
 * word, word-ready, word-expired (Windows with Microsoft Word), word-mac (macOS refuses the file for Word)
 */
import { version as VERSION } from '../../package.json'
import type { AppInfo, ClientsStatus, CompanionState, ServerStatus, UpdateStatus, WordStatus } from './types'

type Handler = (payload: unknown) => void
const listeners = new Map<string, Set<Handler>>()
const scenario = typeof window === 'undefined' ? 'fresh' : new URLSearchParams(window.location.search).get('scenario') || 'fresh'
const connected = scenario === 'connected'
const ready = scenario === 'ready' || scenario === 'update' || connected
const mixed = ready && !connected
// The version of this checkout, and the next patch version for the update scenario.
const NEXT = VERSION.replace(/\d+$/, n => String(Number(n) + 1))

const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
function emit(event: string, payload: unknown) {
  for (const h of listeners.get(event) ?? []) h(payload)
}

const server: ServerStatus = scenario === 'error'
  ? { state: 'error', url: null, version: null, code: 'already_running', message: 'Ein anderer Arbeitsblatt-Assistent läuft bereits (ältere Version im Terminal oder Autostart). Bitte beenden und erneut versuchen.' }
  : { state: scenario === 'starting' ? 'starting' : 'running', url: 'http://127.0.0.1:8787', version: VERSION, code: null, message: null }

const update: UpdateStatus = scenario === 'update'
  ? { state: 'available', current: VERSION, version: NEXT, notes: '- Kleinere Fehler behoben', manual: false, url: 'https://github.com/felixwochnick/euro-office-worksheet-assistant/releases/tag/v' + NEXT, progress: null, message: null, checked_at: Date.now() / 1000 }
  : { state: 'none', current: VERSION, version: null, notes: null, manual: false, url: null, progress: null, message: null, checked_at: Date.now() / 1000 }

const state: CompanionState = {
  version: VERSION,
  url: 'http://127.0.0.1:8787',
  mcp_url: 'http://127.0.0.1:8787/mcp',
  config_dir: '/home/lehrer/.config/worksheet-assistant',
  apps: [{ id: 'desktop-editors', name: 'Euro-Office / Nextcloud Office', detected: true, plugin_dir: '/home/lehrer/.local/share/euro-office/desktopeditors/sdkjs-plugins/{DA7D8078-28E2-4FFC-A41B-02BD1B9CE490}', installed: ready, configured: ready, version: ready ? VERSION : '' }],
  plugin_version: VERSION,
  settings: { extra_origins: [], online_pictures: true, image_folder: ready ? '/home/lehrer/Bilder/Arbeitsblatt-Bilder' : '' },
  autostart: ready,
  stdio_command: ['/opt/Arbeitsblatt-Assistent/worksheet-assistant-app', 'mcp-stdio'],
  platform: 'linux',
  app: true
}

const wordProblem = scenario === 'word-expired' ? 'expired' : ''
const word: WordStatus = {
  supported: scenario.startsWith('word'), installed: scenario.startsWith('word'),
  state: scenario === 'word-ready' ? 'ready' : wordProblem ? 'repair' : 'off', problem: wordProblem,
  message: wordProblem ? 'Das Zertifikat für Word ist abgelaufen. „Reparieren“ erneuert es.' : '',
  url: 'https://localhost:8788', manifest_file: '', manifest_folder: ''
}
if (scenario.startsWith('word')) Object.assign(state.apps[0]!, { detected: false })

const client = (id: string, name: string, installed: boolean, hint = `Danach ${name} neu starten.`) => ({ id, name, installed, registered: false, current: false, hint })
const clients: ClientsStatus = {
  clients: [
    { ...client('claude-desktop', 'Claude Desktop', scenario !== 'no-ai', 'Danach Claude ganz beenden und neu starten.'), registered: ready, current: ready },
    client('claude-code', 'Claude Code', connected, 'Gilt ab der nächsten Sitzung von Claude Code.'),
    { ...client('chatgpt', 'ChatGPT / Codex', scenario !== 'no-ai'), registered: mixed },
    { ...client('antigravity', 'Google Antigravity', scenario !== 'no-ai'), registered: mixed, other: mixed ? 'https://arbeitsblatt.meine-schule.de/mcp' : undefined },
    { ...client('cursor', 'Cursor', ready), registered: mixed ? null : false, error: mixed ? 'Die Konfiguration von Cursor ist kein gültiges JSON (Kommentare sind nicht möglich) und wird nicht verändert. Bitte die Datei prüfen: /home/lehrer/.cursor/mcp.json' : undefined },
    client('vscode', 'VS Code (GitHub Copilot)', false),
    client('lm-studio', 'LM Studio', false)
  ],
  stdio_command: state.stdio_command,
  mcp_url: state.mcp_url
}

const info: AppInfo = {
  version: VERSION,
  platform: scenario === 'temporary' || scenario === 'word-mac' ? 'macos' : scenario.startsWith('word') ? 'windows' : 'linux',
  self_update: scenario !== 'temporary',
  log_dir: '/home/lehrer/.local/share/io.github.felixwochnick.worksheet-assistant/logs',
  tray: scenario !== 'no-tray',
  temporary: scenario === 'temporary'
}

async function api(method: string, path: string, body: Record<string, unknown> | null): Promise<unknown> {
  await wait(250)
  if (server.state !== 'running') throw 'Der Server läuft gerade nicht.'
  if (method === 'GET' && path === 'state') return structuredClone(state)
  if (method === 'GET' && path === 'clients') {
    await wait(600)
    return structuredClone(clients)
  }
  if (path === 'word') {
    if (method === 'GET') return { ...word }
    await wait(700)
    if (scenario === 'word-mac' && body?.action === 'add') {
      Object.assign(word, { state: 'repair', problem: 'manifest', message: '', manifest_file: '/Users/lehrer/Library/Application Support/worksheet-assistant/word/worksheet-assistant.manifest.xml', manifest_folder: '/Users/lehrer/Library/Containers/com.microsoft.Word/Data/Documents/wef' })
      throw 'macOS hat dieser App nicht erlaubt, eine Datei in den Ordner von Word zu legen. Du kannst die Datei selbst in den Ordner von Word kopieren und Word neu starten.'
    }
    Object.assign(word, { state: body?.action === 'add' ? 'ready' : 'off', problem: '', message: '' })
    return { ok: true, status: { ...word } }
  }
  if (path === 'install') {
    for (const a of state.apps) Object.assign(a, { installed: true, configured: true, version: state.plugin_version })
    return { ok: true, installed: state.apps.map(a => ({ app: a.name, dir: a.plugin_dir })) }
  }
  if (path === 'pictures') {
    const pictures = () => ({ online: state.settings.online_pictures, folder: state.settings.image_folder, folder_ok: !!state.settings.image_folder, count: state.settings.image_folder ? 42 : 0, error: '' })
    if (method === 'GET') return pictures()
    if (typeof body?.online === 'boolean') state.settings.online_pictures = body.online
    if (typeof body?.folder === 'string') state.settings.image_folder = body.folder
    return { ok: true, pictures: pictures() }
  }
  if (path === 'autostart') {
    state.autostart = !!body?.enabled
    return { ok: true, autostart: state.autostart }
  }
  if (path === 'clients') {
    await wait(500)
    const c = clients.clients.find(x => x.id === body?.client)
    if (!c) throw 'Ungültige Anfrage.'
    Object.assign(c, { registered: body?.action === 'add', current: body?.action === 'add', other: undefined })
    return { ok: true, status: structuredClone(clients) }
  }
  throw `HTTP 404 (${method} ${path})`
}

export async function mockCall(command: string, args?: Record<string, unknown>): Promise<unknown> {
  switch (command) {
    case 'app_info': return { ...info }
    case 'server_status': return { ...server }
    case 'update_status': return { ...update }
    case 'api': return api(String(args?.method), String(args?.path), (args?.body as Record<string, unknown>) ?? null)
    case 'restart_server':
      Object.assign(server, { state: 'starting', code: null, message: null })
      emit('server-status', { ...server })
      await wait(800)
      Object.assign(server, { state: 'running', url: 'http://127.0.0.1:8787', version: VERSION })
      emit('server-status', { ...server })
      return null
    case 'check_updates':
      emit('update-status', { ...update, state: 'checking' })
      await wait(700)
      update.checked_at = Date.now() / 1000
      emit('update-status', { ...update })
      return { ...update }
    case 'install_update':
      for (let p = 0; p <= 1; p += 0.1) {
        emit('update-status', { ...update, state: 'downloading', progress: p })
        await wait(150)
      }
      return null
    case 'pick_folder':
      await wait(400)
      return '/home/lehrer/Bilder/Arbeitsblatt-Bilder'
    case 'open_external':
    case 'open_folder':
      window.open(String(args?.url ?? ''), '_blank')
      return null
    case 'quit_app':
      document.body.innerHTML = '<p style="padding:2rem">Beendet (Simulation).</p>'
      return null
    default:
      throw `Unbekannter Befehl ${command}`
  }
}

export function mockListen(event: string, handler: Handler): () => void {
  if (!listeners.has(event)) listeners.set(event, new Set())
  listeners.get(event)!.add(handler)
  if (event === 'server-status' && server.state === 'starting') {
    setTimeout(() => {
      Object.assign(server, { state: 'running' })
      emit('server-status', { ...server })
    }, 1500)
  }
  return () => listeners.get(event)?.delete(handler)
}
