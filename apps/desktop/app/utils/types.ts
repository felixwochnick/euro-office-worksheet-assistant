/** State of the local server (Rust: sidecar.rs ServerStatus). */
export interface ServerStatus {
  state: 'starting' | 'running' | 'error' | 'stopped'
  url: string | null
  version: string | null
  code: 'already_running' | 'port_in_use' | 'failed' | 'crashed' | 'missing' | null
  message: string | null
}

/** Update check (Rust: updates.rs UpdateStatus). */
export interface UpdateStatus {
  state: 'idle' | 'checking' | 'none' | 'available' | 'downloading' | 'error'
  current: string
  version: string | null
  notes: string | null
  manual: boolean
  url: string | null
  progress: number | null
  message: string | null
  checked_at: number | null
}

export interface AppInfo {
  version: string
  platform: 'macos' | 'windows' | 'linux' | string
  self_update: boolean
  log_dir: string | null
  /** Icon in the tray / menu bar (closing the window hides it there; otherwise the window is minimized). */
  tray: boolean
  /** macOS: started from the disk image or Downloads – must be moved to Programme first. */
  temporary: boolean
}

export interface DesktopAppState {
  id: string
  name: string
  detected: boolean
  plugin_dir: string
  installed: boolean
  configured: boolean
  version: string
}

/** GET /companion/api/state (apps/server/src/companion/companion.ts). */
export interface CompanionState {
  version: string
  url: string
  mcp_url: string
  config_dir: string
  apps: DesktopAppState[]
  plugin_version: string
  settings: { extra_origins: string[], online_pictures: boolean, image_folder: string }
  autostart: boolean
  stdio_command: string[]
  platform: string
  app?: boolean
}

/** GET /companion/api/word: the add-in in Microsoft Word (apps/server/src/companion/word.ts). */
export interface WordStatus {
  /** Windows and macOS. */
  supported: boolean
  /** Word was found. */
  installed: boolean
  state: 'off' | 'ready' | 'repair'
  problem: '' | 'certificate' | 'expired' | 'port' | 'manifest'
  /** What the person can do ('' = nothing to say). */
  message: string
  url: string
  /** For setting it up by hand. */
  manifest_file: string
  /** macOS: Word's folder for it. */
  manifest_folder: string
}

/** GET /companion/api/pictures: pictures on worksheets. */
export interface PicturesStatus {
  /** Free pictures from the internet (ARASAAC, Wikimedia Commons). */
  online: boolean
  /** Own picture folder ('' = none). */
  folder: string
  folder_ok: boolean
  /** Pictures the assistant finds in it. */
  count: number
  error: string
}

/** An AI assistant on this computer (apps/server/src/companion/clients.ts ClientStatus). */
export interface AssistantClient {
  id: string
  name: string
  installed: boolean
  /** Our entry exists; null: unknown. */
  registered: boolean | null
  /** Our entry is switched on and leads to this program. */
  current: boolean
  /** The entry of our name leads to another server (e.g. the school's): its address or command. */
  other?: string
  /** What to do after connecting. */
  hint: string
  config_path?: string
  command_path?: string
  error?: string
}

/** GET /companion/api/clients */
export interface ClientsStatus {
  clients: AssistantClient[]
  stdio_command: string[]
  mcp_url: string
}
