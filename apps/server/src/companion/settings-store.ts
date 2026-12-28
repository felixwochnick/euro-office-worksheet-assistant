/**
 * Settings of the companion app (config.json in the configuration folder, mode 0600: contains the plugin's token).
 * They are turned into the server configuration of AUTH_MODE=local.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig, type Config } from '../config.js';

export interface CompanionSettings {
  port: number;
  /** Token of the local plugin (written into the installed plugin's local-config.js). */
  token: string;
  /** Additional browser origins (e.g. a Nextcloud whose web editor should use this companion). */
  extraOrigins: string[];
  /** Worksheet pictures from the internet (ARASAAC pictograms, Wikimedia Commons). */
  onlinePictures: boolean;
  /** The teacher's own picture folder (absolute path, '' = none). */
  imageFolder: string;
  /** Port of the panel in Microsoft Word (https); set when Word is set up for the first time, fixed from then on. */
  wordPort?: number;
}

export const DEFAULT_PORT = 8787;
export const DEFAULT_WORD_PORT = 8788;

function isPort(v: unknown): v is number {
  return Number.isInteger(v) && (v as number) >= 1024 && (v as number) <= 65535;
}

export function defaults(): CompanionSettings {
  return {
    port: DEFAULT_PORT,
    token: crypto.randomBytes(24).toString('base64url'),
    extraOrigins: [],
    onlinePictures: true,
    imageFolder: '',
  };
}

export function settingsFile(dir: string): string {
  return path.join(dir, 'config.json');
}

export function loadSettings(dir: string): { settings: CompanionSettings; created: boolean } {
  const base = defaults();
  let raw: Partial<CompanionSettings> | null = null;
  try {
    raw = JSON.parse(fs.readFileSync(settingsFile(dir), 'utf8'));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw new Error(`Cannot read ${settingsFile(dir)}: ${(err as Error).message}`);
  }
  if (!raw) {
    saveSettings(dir, base);
    return { settings: base, created: true };
  }
  const s: CompanionSettings = {
    port: isPort(raw.port) ? raw.port : DEFAULT_PORT,
    token: typeof raw.token === 'string' && raw.token.length >= 16 ? raw.token : base.token,
    extraOrigins: Array.isArray(raw.extraOrigins) ? raw.extraOrigins : [],
    onlinePictures: typeof raw.onlinePictures === 'boolean' ? raw.onlinePictures : true,
    imageFolder: typeof raw.imageFolder === 'string' && path.isAbsolute(raw.imageFolder) ? raw.imageFolder : '',
    ...(isPort(raw.wordPort) ? { wordPort: raw.wordPort } : {}),
  };
  // Up to version 0.9 the app had its own chat: its settings and above all the stored API key go.
  if (s.token !== raw.token || ['provider', 'model', 'apiKey', 'baseUrl'].some((k) => k in raw!)) saveSettings(dir, s);
  return { settings: s, created: false };
}

export function saveSettings(dir: string, s: CompanionSettings): void {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = settingsFile(dir);
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
}

export function localUrl(s: CompanionSettings): string {
  return `http://127.0.0.1:${s.port}`;
}

/** Address of the panel in Microsoft Word. By name: the certificate is for localhost, not for an IP address. */
export function wordUrl(s: CompanionSettings): string {
  return `https://localhost:${s.wordPort ?? DEFAULT_WORD_PORT}`;
}

/** IMAGE_SOURCES for these settings: free sources when allowed, own pictures when a folder is set. */
export function imageSources(s: CompanionSettings): string {
  const list = [...(s.onlinePictures ? ['arasaac', 'commons'] : []), ...(s.imageFolder ? ['own'] : [])];
  return list.length ? list.join(',') : 'none';
}

/** Server configuration (AUTH_MODE=local) for these settings. */
export function serverConfig(s: CompanionSettings, logLevel = 'info'): Config {
  const env: NodeJS.ProcessEnv = {
    AUTH_MODE: 'local',
    HOST: '127.0.0.1',
    PORT: String(s.port),
    PROXY_TOKEN: s.token,
    PUBLIC_URL: localUrl(s),
    // The desktop app's plugin pages run on file:// (Origin "null" or "file://"); the token protects the plugin
    // endpoints, the unauthenticated MCP endpoint only accepts loopback origins (server.ts).
    CORS_ORIGINS: ['null', 'file://', ...(s.wordPort ? [wordUrl(s)] : []), ...s.extraOrigins].join(','),
    LLM_PROVIDER: 'none', // the user's own AI assistant does the thinking, over MCP
    RATE_LIMIT_MAX: '300',
    IMAGE_SOURCES: imageSources(s),
    IMAGE_FOLDER: s.imageFolder,
    LOG_LEVEL: logLevel,
  };
  return loadConfig(env);
}
