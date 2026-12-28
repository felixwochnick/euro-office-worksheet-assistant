import type { AppInfo, ClientsStatus, CompanionState, ServerStatus, UpdateStatus } from '~/utils/types'

const INITIAL_SERVER: ServerStatus = { state: 'starting', url: null, version: null, code: null, message: null }

/**
 * Shared state of the window: the server (child process), the update check and the companion's settings.
 * `start()` runs once (app.vue); pages read the refs.
 */
export function useAssistant() {
  const server = useState<ServerStatus>('server', () => ({ ...INITIAL_SERVER }))
  const update = useState<UpdateStatus | null>('update', () => null)
  const info = useState<AppInfo | null>('info', () => null)
  const state = useState<CompanionState | null>('companion', () => null)
  const stateError = useState<string>('companion-error', () => '')
  const clients = useState<ClientsStatus | null>('clients', () => null)
  const clientsLoading = useState<boolean>('clients-loading', () => false)

  async function refresh() {
    if (server.value.state !== 'running') return
    try {
      state.value = await companion<CompanionState>('state')
      stateError.value = ''
    } catch (err) {
      stateError.value = errorText(err)
    }
  }

  async function refreshClients() {
    if (server.value.state !== 'running') return
    clientsLoading.value = true
    try {
      clients.value = await companion<ClientsStatus>('clients')
    } catch (err) {
      stateError.value = errorText(err)
    } finally {
      clientsLoading.value = false
    }
  }

  async function start() {
    // Listen first, then read the current state: an event in between would otherwise be lost (e.g. the server
    // becoming ready, and the window would keep showing "startet …").
    await onEvent<ServerStatus>('server-status', (payload) => {
      const wasRunning = server.value.state === 'running'
      server.value = payload
      if (payload.state === 'running' && !wasRunning) {
        refresh()
        refreshClients()
      }
    })
    await onEvent<UpdateStatus>('update-status', (payload) => {
      update.value = payload
    })
    const [i, s, u] = await Promise.all([
      call<AppInfo>('app_info'),
      call<ServerStatus>('server_status'),
      call<UpdateStatus>('update_status')
    ])
    info.value = i
    server.value = s
    update.value = u
    if (s.state === 'running') {
      await refresh()
      refreshClients()
    }
    // Desktop apps may be installed or started meanwhile: keep the plugin status current while visible.
    setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, 8000)
  }

  /** Plugin installed, current and connected in at least one desktop app. */
  const pluginReady = computed(() => !!state.value?.apps.some(a => a.detected && a.installed && a.configured && a.version === state.value?.plugin_version))
  const appDetected = computed(() => !!state.value?.apps.some(a => a.detected))
  /** At least one AI assistant is connected. */
  const assistantReady = computed(() => !!clients.value?.clients.some(c => c.current))

  return { server, update, info, state, stateError, clients, clientsLoading, refresh, refreshClients, start, pluginReady, appDetected, assistantReady }
}
