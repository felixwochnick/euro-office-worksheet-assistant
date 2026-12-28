/**
 * Connect AI assistants with this program: register it as MCP server "worksheet-assistant", so nobody has to edit
 * configuration files or type commands.
 *
 *   Claude Code   its CLI (`claude mcp add|remove|get`, user scope) with the HTTP endpoint. ~/.claude.json is never
 *                 edited directly: its format is internal and a running Claude Code rewrites it.
 *   all others    our entry in their configuration file: the assistant starts `<program> mcp-stdio` itself, so it also
 *                 works when the app is not running yet and after the port was changed.
 *
 * File locations (checked in December 2026):
 *   ChatGPT, Codex   https://learn.chatgpt.com/docs/extend/mcp – the desktop app, CLI and IDE extension share the file
 *   Antigravity      https://antigravity.google/docs/mcp – app, IDE and CLI share the file
 *   Cursor           https://cursor.com/docs/mcp
 *   VS Code          https://code.visualstudio.com/docs/agents/reference/mcp-configuration – the file GitHub Copilot
 *                    reads in VS Code and in its CLI (the profile's mcp.json is deprecated)
 *   LM Studio        https://lmstudio.ai/docs/app/mcp; its folder: findLMStudioHome.ts in lmstudio-ai/lmstudio-js
 */
import { spawn, type ChildProcessByStdio } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Readable } from 'node:stream';
import {
  ClientError,
  leadsElsewhere,
  OUR_URL,
  readEntry,
  removeEntry,
  setEntry,
  startsCommand,
  startsOurProgram,
  switchedOff,
  type ConfigFile,
  type Json,
} from './config-files.js';
import { currentEnv, type Env } from './paths.js';

export { ClientError } from './config-files.js';

export const ENTRY = 'worksheet-assistant';

/** File system lookups (replaceable in tests, e.g. to check Windows paths on Linux). */
export interface Probe {
  isDir(p: string): boolean;
  /** An existing file that can be run. */
  isExecutable(p: string): boolean;
  /** Entries of a folder (empty if it does not exist). */
  list(dir: string): string[];
  /** A small text file, null if it cannot be read. */
  read(p: string): string | null;
}

export const realProbe: Probe = {
  isDir: (p) => {
    try {
      return fs.statSync(p).isDirectory();
    } catch {
      return false;
    }
  },
  isExecutable: (p) => {
    try {
      if (!fs.statSync(p).isFile()) return false;
      if (process.platform !== 'win32') fs.accessSync(p, fs.constants.X_OK);
      return true;
    } catch {
      return false;
    }
  },
  list: (dir) => {
    try {
      return fs.readdirSync(dir);
    } catch {
      return [];
    }
  },
  read: (p) => {
    try {
      return fs.readFileSync(p, 'utf8');
    } catch {
      return null;
    }
  },
};

function pathOf(e: Env): path.PlatformPath {
  return e.platform === 'win32' ? path.win32 : path.posix;
}

// ------------------------------------------------------------------------------------------------ the assistants

export const CLIENT_IDS = ['claude-desktop', 'claude-code', 'chatgpt', 'antigravity', 'cursor', 'vscode', 'lm-studio'] as const;
export type ClientId = (typeof CLIENT_IDS)[number];

interface FileClient {
  id: Exclude<ClientId, 'claude-code'>;
  name: string;
  /** What to do after adding the entry. */
  hint: string;
  format: ConfigFile['format'];
  /** Folder and name of its configuration file. */
  dir(e: Env, probe: Probe): string;
  file: string;
  /** Other folders that show that it is installed (the configuration folder may not exist yet). */
  traces?(e: Env): string[];
  /** Its command line tool. */
  command?: string;
  /** Additional settings of a new entry. */
  extra?: Json;
}

function home(e: Env, ...parts: string[]): string {
  return pathOf(e).join(e.home, ...parts);
}

/** Per-user settings folder of desktop programs (Electron's appData). */
function appData(e: Env): string {
  if (e.platform === 'win32') return e.env.APPDATA || home(e, 'AppData', 'Roaming');
  if (e.platform === 'darwin') return home(e, 'Library', 'Application Support');
  return e.env.XDG_CONFIG_HOME || home(e, '.config');
}

/** Claude Desktop's configuration folder. */
function claudeDesktopDir(e: Env, probe: Probe): string {
  if (e.platform === 'win32') {
    const p = path.win32;
    // The Microsoft Store (MSIX) version reads its configuration from its virtualised AppData folder.
    const packages = p.join(e.env.LOCALAPPDATA || p.join(e.home, 'AppData', 'Local'), 'Packages');
    for (const name of probe.list(packages).filter((n) => /^Claude_/i.test(n)).sort()) {
      const dir = p.join(packages, name, 'LocalCache', 'Roaming', 'Claude');
      if (probe.isDir(dir)) return dir;
    }
  }
  return pathOf(e).join(appData(e), 'Claude');
}

function lmStudioDir(e: Env, probe: Probe): string {
  const pointer = probe.read(home(e, '.lmstudio-home-pointer'))?.trim();
  if (pointer && pathOf(e).isAbsolute(pointer)) return pointer;
  const old = home(e, '.cache', 'lm-studio');
  return probe.isDir(old) ? old : home(e, '.lmstudio');
}

const FILE_CLIENTS: FileClient[] = [
  {
    id: 'claude-desktop',
    name: 'Claude Desktop',
    hint: 'Danach Claude ganz beenden und neu starten.',
    format: 'json',
    dir: claudeDesktopDir,
    file: 'claude_desktop_config.json',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT / Codex',
    hint: 'Danach ChatGPT bzw. Codex neu starten.',
    format: 'toml',
    dir: (e) => e.env.CODEX_HOME || home(e, '.codex'),
    file: 'config.toml',
    command: 'codex',
    // The first call may have to start this app; Codex gives up after 10 seconds by default.
    extra: { startup_timeout_sec: 30 },
  },
  {
    id: 'antigravity',
    name: 'Google Antigravity',
    hint: 'Danach Antigravity neu starten (agy: neue Sitzung).',
    format: 'json',
    dir: (e) => home(e, '.gemini', 'config'),
    file: 'mcp_config.json',
    traces: (e) => [home(e, '.gemini', 'antigravity'), home(e, '.gemini', 'antigravity-cli')],
    command: 'agy',
  },
  {
    id: 'cursor',
    name: 'Cursor',
    hint: 'Danach Cursor neu starten.',
    format: 'json',
    dir: (e) => home(e, '.cursor'),
    file: 'mcp.json',
  },
  {
    id: 'vscode',
    name: 'VS Code (GitHub Copilot)',
    hint: 'Danach VS Code neu starten und im Copilot-Chat den Agent-Modus wählen.',
    format: 'json',
    dir: (e) => e.env.COPILOT_HOME || home(e, '.copilot'),
    file: 'mcp-config.json',
    traces: (e) => [pathOf(e).join(appData(e), 'Code', 'User')],
    extra: { type: 'stdio', tools: ['*'] },
  },
  {
    id: 'lm-studio',
    name: 'LM Studio',
    hint: 'Danach im Chat von LM Studio „worksheet-assistant“ einschalten.',
    format: 'json',
    dir: lmStudioDir,
    file: 'mcp.json',
  },
];

const CLAUDE_CODE = { id: 'claude-code', name: 'Claude Code', hint: 'Gilt ab der nächsten Sitzung von Claude Code. Diese App muss dabei laufen.' } as const;

export interface ClientStatus {
  id: ClientId;
  name: string;
  installed: boolean;
  /** Our entry exists; null: unknown (the command did not answer). */
  registered: boolean | null;
  /** Our entry is switched on and leads to this program. */
  current: boolean;
  /** The entry of our name leads to another server (e.g. the school's): its address or command. */
  other?: string;
  /** What to do after connecting. */
  hint: string;
  config_path?: string;
  command_path?: string;
  error?: string;
}

// ---------------------------------------------------------------------------------- assistants with a config file

function configFile(c: FileClient, e: Env, probe: Probe): ConfigFile {
  return { path: pathOf(e).join(c.dir(e, probe), c.file), owner: c.name, format: c.format };
}

function isInstalled(c: FileClient, e: Env, probe: Probe): boolean {
  return [c.dir(e, probe), ...(c.traces?.(e) ?? [])].some((d) => probe.isDir(d)) || (!!c.command && !!findCommand(c.command, e, probe));
}

function fileStatus(c: FileClient, stdio: string[], e: Env, probe: Probe): ClientStatus {
  const f = configFile(c, e, probe);
  const status: ClientStatus = { id: c.id, name: c.name, installed: isInstalled(c, e, probe), registered: false, current: false, hint: c.hint, config_path: f.path };
  try {
    const entry = readEntry(f, ENTRY);
    status.registered = !!entry;
    status.current = !!entry && startsCommand(entry, stdio) && !switchedOff(entry);
    if (entry) status.other = leadsElsewhere(entry);
  } catch (err) {
    status.registered = null;
    status.error = (err as Error).message;
  }
  return status;
}

const foreign = (owner: string, target: string) => new ClientError(`„${ENTRY}“ führt in ${owner} zu einem anderen Server (${target}) und wird nicht entfernt.`);

function setFileClient(c: FileClient, add: boolean, stdio: string[], e: Env, probe: Probe): void {
  const f = configFile(c, e, probe);
  if (!add) {
    const old = readEntry(f, ENTRY);
    if (old && leadsElsewhere(old)) throw foreign(c.name, leadsElsewhere(old)!);
    removeEntry(f, ENTRY);
    return;
  }
  if (!isInstalled(c, e, probe)) throw new ClientError(`${c.name} wurde nicht gefunden.`);
  const entry = readEntry(f, ENTRY);
  if (!entry || !startsCommand(entry, stdio) || switchedOff(entry)) setEntry(f, ENTRY, stdio, c.extra);
}

// ------------------------------------------------------------------------------------------------- Claude Code

export interface RunResult {
  /** Exit code, null if the command could not be started or was stopped. */
  code: number | null;
  stdout: string;
  stderr: string;
  /** Could not start, or timed out. */
  error?: string;
}

export type Runner = (file: string, args: string[]) => Promise<RunResult>;

/**
 * A command line tool: from PATH, or from where installers put it (apps started from the desktop often lack the
 * shell's PATH, e.g. ~/.local/bin on macOS).
 */
export function findCommand(name: string, e: Env = currentEnv(), probe: Probe = realProbe): string | null {
  const win = e.platform === 'win32';
  const p = pathOf(e);
  const names = win ? [`${name}.exe`, `${name}.cmd`] : [name];
  const candidates = (e.env.PATH ?? e.env.Path ?? '')
    .split(win ? ';' : ':')
    .map((d) => d.trim().replace(/^"(.*)"$/, '$1'))
    // relative entries would run whatever lies in the current folder
    .filter((d) => d && p.isAbsolute(d))
    .flatMap((d) => names.map((n) => p.join(d, n)));
  if (win) {
    const profile = e.env.USERPROFILE || e.home;
    candidates.push(
      p.join(profile, '.local', 'bin', `${name}.exe`),
      p.join(e.env.APPDATA || p.join(profile, 'AppData', 'Roaming'), 'npm', `${name}.cmd`),
    );
  } else {
    candidates.push(home(e, '.local', 'bin', name));
    if (name === 'claude') candidates.push(home(e, '.claude', 'local', 'claude'));
    candidates.push(`/opt/homebrew/bin/${name}`, `/usr/local/bin/${name}`);
  }
  return candidates.find((c) => probe.isExecutable(c)) ?? null;
}

/** Quote an argument for cmd.exe (only needed for .cmd files, which Node can only start through a shell). */
export function cmdQuote(arg: string): string {
  return /^[\w\-.:/\\=@+,]+$/.test(arg) ? arg : `"${arg.replace(/"/g, '""')}"`;
}

/**
 * Runs a command without a console window, stdin and shell (except for .cmd files), with a time limit.
 * dialogs: the command asks the person something in a window. On Windows "hide" also applies to those windows; a console
 * window does not appear without it either, because the command shares the (invisible) console of this program.
 */
export function execRunner(e: Env = currentEnv(), timeoutMs = 15000, dialogs = false): Runner {
  return (file, args) =>
    new Promise((resolve) => {
      const shell = /\.(cmd|bat)$/i.test(file);
      // npm's `claude` is a Node script: node usually lies next to it, even when it is not on the app's PATH.
      const env = { ...process.env };
      const pathKey = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
      env[pathKey] = [path.dirname(file), env[pathKey]].filter(Boolean).join(path.delimiter);
      let stdout = '';
      let stderr = '';
      let timedOut = false;
      let done = false;
      const finish = (r: RunResult) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(r);
      };
      let child: ChildProcessByStdio<null, Readable, Readable>;
      try {
        // Run in the home folder: `claude mcp` also reads project entries of the current folder.
        child = spawn(shell ? [file, ...args].map(cmdQuote).join(' ') : file, shell ? [] : args, {
          shell,
          windowsHide: !dialogs,
          stdio: ['ignore', 'pipe', 'pipe'],
          env,
          cwd: fs.existsSync(e.home) ? e.home : undefined,
        });
      } catch (err) {
        resolve({ code: null, stdout, stderr, error: (err as Error).message });
        return;
      }
      const timer = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, timeoutMs);
      child.stdout.setEncoding('utf8').on('data', (d: string) => (stdout += d));
      child.stderr.setEncoding('utf8').on('data', (d: string) => (stderr += d));
      child.on('error', (err) => finish({ code: null, stdout, stderr, error: err.message }));
      child.on('close', (code) => finish({ code: timedOut ? null : code, stdout, stderr, error: timedOut ? `keine Antwort nach ${timeoutMs / 1000} s` : undefined }));
    });
}

function detail(r: RunResult): string {
  return (r.error || r.stderr.trim() || r.stdout.trim() || `Exit-Code ${r.code}`).slice(0, 500);
}

async function codeStatus(mcpUrl: string, run: Runner, e: Env, probe: Probe): Promise<ClientStatus> {
  const cmd = findCommand('claude', e, probe);
  const status: ClientStatus = { ...CLAUDE_CODE, installed: !!cmd, registered: false, current: false };
  if (!cmd) return status;
  status.command_path = cmd;
  // `claude mcp get` exits with 0 only when the entry exists (in any scope), and prints its address.
  const r = await run(cmd, ['mcp', 'get', ENTRY]);
  if (r.error) return { ...status, registered: null, error: `Claude Code antwortet nicht: ${detail(r)}` };
  status.registered = r.code === 0;
  const words = r.stdout.split(/\s+/);
  status.current = r.code === 0 && words.includes(mcpUrl);
  const url = words.find((w) => /^https?:\/\//.test(w));
  if (r.code === 0 && url && !OUR_URL.test(url)) status.other = url;
  return status;
}

async function setCodeEntry(add: boolean, mcpUrl: string, run: Runner, e: Env, probe: Probe): Promise<void> {
  const cmd = findCommand('claude', e, probe);
  if (!cmd) throw new ClientError('Claude Code wurde nicht gefunden.');
  if (!add) {
    const { other } = await codeStatus(mcpUrl, run, e, probe);
    if (other) throw foreign('Claude Code', other);
  }
  // `claude mcp add` refuses an existing name: remove first, so that adding again also updates a changed port.
  const removed = await run(cmd, ['mcp', 'remove', '--scope', 'user', ENTRY]);
  if (add) {
    const r = await run(cmd, ['mcp', 'add', '--scope', 'user', '--transport', 'http', ENTRY, mcpUrl]);
    if (r.error || r.code !== 0) throw new ClientError(`Claude Code konnte den Eintrag nicht anlegen: ${detail(r)}`, 500);
    return;
  }
  if (removed.error) throw new ClientError(`Claude Code antwortet nicht: ${detail(removed)}`, 500);
  if ((await codeStatus(mcpUrl, run, e, probe)).registered) {
    throw new ClientError(`Claude Code hat „${ENTRY}“ nicht in den Benutzer-Einstellungen, sondern in einem Projekt eingetragen. Bitte dort mit „claude mcp remove ${ENTRY}“ entfernen.`);
  }
}

// ---------------------------------------------------------------------------------------------------- together

export interface ClientsContext {
  /** Command line for MCP over stdin/stdout. */
  stdio: string[];
  /** HTTP MCP endpoint. */
  mcpUrl: string;
  env?: Env;
  probe?: Probe;
  run?: Runner;
}

export interface ClientsStatus {
  clients: ClientStatus[];
  /** For assistants that are not in the list. */
  stdio_command: string[];
  mcp_url: string;
}

function resolved(ctx: ClientsContext) {
  const e = ctx.env ?? currentEnv();
  return { e, probe: ctx.probe ?? realProbe, run: ctx.run ?? execRunner(e) };
}

export function isClientId(v: unknown): v is ClientId {
  return (CLIENT_IDS as readonly unknown[]).includes(v);
}

export async function clientsStatus(ctx: ClientsContext): Promise<ClientsStatus> {
  const { e, probe, run } = resolved(ctx);
  const code = await codeStatus(ctx.mcpUrl, run, e, probe);
  const files = new Map(FILE_CLIENTS.map((c) => [c.id, fileStatus(c, ctx.stdio, e, probe)]));
  return {
    clients: CLIENT_IDS.map((id) => (id === 'claude-code' ? code : files.get(id)!)),
    stdio_command: ctx.stdio,
    mcp_url: ctx.mcpUrl,
  };
}

export async function clientAction(ctx: ClientsContext, id: ClientId, action: 'add' | 'remove'): Promise<ClientsStatus> {
  const { e, probe, run } = resolved(ctx);
  if (id === 'claude-code') await setCodeEntry(action === 'add', ctx.mcpUrl, run, e, probe);
  else setFileClient(FILE_CLIENTS.find((c) => c.id === id)!, action === 'add', ctx.stdio, e, probe);
  return clientsStatus(ctx);
}

/**
 * Entries that start our program in another place (e.g. the standalone executable from before the desktop app) are
 * pointed to the current command; one the user switched off stays off, and entries that lead to another server are
 * left alone. Returns the changed assistants.
 */
export function repairClients(ctx: ClientsContext): string[] {
  const { e, probe } = resolved(ctx);
  const done: string[] = [];
  for (const c of FILE_CLIENTS) {
    try {
      const f = configFile(c, e, probe);
      const entry = readEntry(f, ENTRY);
      if (!entry || !startsOurProgram(entry) || startsCommand(entry, ctx.stdio)) continue;
      setEntry(f, ENTRY, ctx.stdio, c.extra, false);
      done.push(c.name);
    } catch {
      /* unreadable or unusual: shown in the list of assistants */
    }
  }
  return done;
}

/** Remove our entries everywhere (uninstall). Returns the assistants that had one. */
export async function removeClients(ctx: ClientsContext): Promise<string[]> {
  const done: string[] = [];
  for (const s of (await clientsStatus(ctx)).clients) {
    if (!s.registered || s.other) continue;
    try {
      await clientAction(ctx, s.id, 'remove');
      done.push(s.name);
    } catch {
      /* leave it */
    }
  }
  return done;
}
