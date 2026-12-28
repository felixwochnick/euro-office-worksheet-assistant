/**
 * Our entry in the configuration files of other programs (JSON `mcpServers`, Codex' TOML `mcp_servers`).
 *
 * Rules: only our own entry is touched, the previous version is kept as `.bak`, the file is replaced atomically, and
 * a file that cannot be read back without losing something (broken, with comments, unusual notation) is not written.
 * Messages in ClientError are shown to the user (German).
 */
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { parse as parseToml } from 'smol-toml';

/** A problem the user can act on; statusCode is the HTTP status of the settings API. */
export class ClientError extends Error {
  constructor(
    message: string,
    readonly statusCode = 400,
  ) {
    super(message);
  }
}

export type Json = Record<string, unknown>;

export function isObject(v: unknown): v is Json {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Keys that say how a server is reached: replaced as a whole, everything else in our entry is the user's. */
const TRANSPORT_KEYS = ['type', 'command', 'args', 'url', 'serverUrl', 'httpUrl', 'headers', 'http_headers', 'env_http_headers', 'bearer_token_env_var'];
/** Switches with which the programs turn a server off without removing it. */
const SWITCH_KEYS = ['disabled', 'enabled'];

export interface ConfigFile {
  path: string;
  /** Name of the program, for messages. */
  owner: string;
  format: 'json' | 'toml';
}

/** The file's text without byte order mark, null if there is no file. */
function read(f: ConfigFile): string | null {
  try {
    return fs.readFileSync(f.path, 'utf8').replace(/^\uFEFF/, '');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw new ClientError(`Die Konfiguration von ${f.owner} kann nicht gelesen werden (${f.path}): ${(err as Error).message}`, 500);
  }
}

/** Backup of the previous version, then an atomic replace (the program never sees a half-written file). */
function write(f: ConfigFile, text: string): void {
  try {
    fs.mkdirSync(path.dirname(f.path), { recursive: true });
    let file = f.path;
    let mode: number | undefined;
    const link = fs.lstatSync(file, { throwIfNoEntry: false });
    if (link?.isSymbolicLink() && !fs.existsSync(file)) throw new Error(`Verknüpfung ins Leere: ${fs.readlinkSync(file)}`);
    if (link) {
      file = fs.realpathSync(file); // a symbolic link (dotfiles repositories) stays one
      fs.copyFileSync(file, `${file}.bak`);
      mode = fs.statSync(file).mode & 0o777;
    }
    const tmp = `${file}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(tmp, text, mode === undefined ? undefined : { mode });
      fs.renameSync(tmp, file);
    } catch (err) {
      fs.rmSync(tmp, { force: true });
      throw err;
    }
  } catch (err) {
    throw new ClientError(`Die Konfiguration von ${f.owner} konnte nicht gespeichert werden (${f.path}): ${(err as Error).message}`, 500);
  }
}

const unusual = (f: ConfigFile) => new ClientError(`Die Konfiguration von ${f.owner} hat ein unerwartetes Format und wird nicht verändert. Bitte die Datei prüfen: ${f.path}`);

/** JSON.parse; RangeError for a number that would be written back differently (more than 53 bits). */
function parseJson(text: string): unknown {
  const reviver = (_key: string, value: unknown, context?: { source?: string }) => {
    if (typeof value === 'number' && !Number.isSafeInteger(value) && /^-?\d+$/.test(context?.source ?? '')) throw new RangeError(context!.source);
    return value;
  };
  return JSON.parse(text, reviver as (key: string, value: unknown) => unknown);
}

/** The settings as JSON, indented and with line breaks like the file was. */
function formatJson(data: Json, old: string | null): string {
  const indent = /^\s*\{[ \t]*\r?\n([ \t]+)"/.exec(old ?? '')?.[1] ?? '  ';
  const text = JSON.stringify(data, null, indent) + '\n';
  return old?.includes('\r\n') ? text.replace(/\n/g, '\r\n') : text;
}

/** All settings in the file; {} when there is none. */
function parse(f: ConfigFile, content: string | null): Json {
  const text = content ?? '';
  if (!text.trim() && f.format === 'json') return {};
  let data: unknown;
  try {
    data = f.format === 'json' ? parseJson(text) : parseToml(text, { integersAsBigInt: 'asNeeded' });
  } catch (err) {
    if (err instanceof RangeError) throw unusual(f);
    const what = f.format === 'json' ? 'JSON (Kommentare sind nicht möglich)' : 'TOML';
    throw new ClientError(`Die Konfiguration von ${f.owner} ist kein gültiges ${what} und wird nicht verändert. Bitte die Datei prüfen: ${f.path}`);
  }
  const servers = isObject(data) ? data[serversKey(f)] : null;
  if (!isObject(data) || (servers !== undefined && !isObject(servers))) throw unusual(f);
  return data;
}

function serversKey(f: ConfigFile): string {
  return f.format === 'json' ? 'mcpServers' : 'mcp_servers';
}

/** The server entry `name`, null if there is none. */
export function readEntry(f: ConfigFile, name: string): Json | null {
  const servers = parse(f, read(f))[serversKey(f)];
  const entry = isObject(servers) ? servers[name] : undefined;
  return isObject(entry) ? entry : null;
}

/** Whether the entry starts this command (and is not switched off). */
export function startsCommand(entry: Json, stdio: string[]): boolean {
  const args = Array.isArray(entry.args) ? entry.args : [];
  return entry.command === stdio[0] && args.length === stdio.length - 1 && args.every((a, i) => a === stdio[i + 1]);
}

/** Our program is started, or the address of the app on this computer is used (whatever its place and port). */
const OUR_COMMAND = 'mcp-stdio';
export const OUR_URL = /^http:\/\/127\.0\.0\.1:\d+\/mcp$/;

export function startsOurProgram(entry: Json): boolean {
  return typeof entry.command === 'string' && Array.isArray(entry.args) && entry.args.at(-1) === OUR_COMMAND;
}

/** Where an entry leads that is not ours, e.g. to the school's server under the same name; undefined for our own. */
export function leadsElsewhere(entry: Json): string | undefined {
  const url = [entry.url, entry.serverUrl, entry.httpUrl].find((u) => typeof u === 'string');
  if (startsOurProgram(entry) || (url && OUR_URL.test(url as string))) return undefined;
  const command = [entry.command, ...(Array.isArray(entry.args) ? entry.args : [])].filter((x) => typeof x === 'string').join(' ');
  return (url as string | undefined) || command || '?';
}

export function switchedOff(entry: Json): boolean {
  return entry.disabled === true || entry.enabled === false;
}

/**
 * Add or update the entry. Settings the user or the program added to it (tool approvals, timeouts) are kept;
 * `extra` holds defaults for a new entry. `switchOn`: also undo "disabled".
 */
export function setEntry(f: ConfigFile, name: string, stdio: string[], extra: Json = {}, switchOn = true): void {
  const text = read(f);
  const data = parse(f, text);
  const old = readEntry(f, name);
  const drop = switchOn ? [...TRANSPORT_KEYS, ...SWITCH_KEYS] : TRANSPORT_KEYS;
  const kept = Object.fromEntries(Object.entries(old ?? extra).filter(([k]) => !drop.includes(k)));
  const transport: Json = { ...(extra.type ? { type: extra.type } : {}), command: stdio[0], args: stdio.slice(1) };
  if (f.format === 'json') {
    const servers = (data.mcpServers ?? {}) as Json;
    servers[name] = { ...transport, ...kept };
    data.mcpServers = servers;
    write(f, formatJson(data, text));
  } else {
    write(f, editToml(f, text ?? '', name, drop, old ? transport : { ...transport, ...kept }));
  }
}

/** Remove the entry; false if there was none. */
export function removeEntry(f: ConfigFile, name: string): boolean {
  const text = read(f);
  const data = parse(f, text);
  if (!readEntry(f, name)) return false;
  if (f.format === 'json') {
    delete (data.mcpServers as Json)[name]; // an empty mcpServers object stays
    write(f, formatJson(data, text));
  } else {
    write(f, editToml(f, text ?? '', name, [], null));
  }
  return true;
}

// ------------------------------------------------------------------------------------------------------- TOML

interface TomlItem {
  kind: 'header' | 'pair';
  /** Full key path (a pair: including the table it is in). */
  path: string[];
  /** Offsets of its lines: start of the first one, behind the line break of the last one. */
  start: number;
  end: number;
}

/** Table headers and key/value pairs of a valid TOML document, in order. */
function scanToml(text: string): TomlItem[] {
  const items: TomlItem[] = [];
  let i = 0;
  let table: string[] = [];
  const skipLine = () => {
    const n = text.indexOf('\n', i);
    i = n < 0 ? text.length : n + 1;
  };
  const spaces = () => {
    while (text[i] === ' ' || text[i] === '\t') i++;
  };
  /** Behind the string that starts at i. */
  const string = () => {
    const q = text[i];
    const long = text.startsWith(q.repeat(3), i);
    i += long ? 3 : 1;
    while (i < text.length) {
      if (q === '"' && text[i] === '\\') i += 2;
      else if (long ? text.startsWith(q.repeat(3), i) : text[i] === q) {
        i += long ? 3 : 1;
        while (long && text[i] === q) i++; // up to two quotes may belong to the content: """a""""
        return;
      } else i++;
    }
  };
  const key = (): string[] => {
    const out: string[] = [];
    for (;;) {
      spaces();
      if (text[i] === '"' || text[i] === "'") {
        const from = i;
        string();
        const raw = text.slice(from, i);
        out.push(raw[0] === '"' ? (JSON.parse(raw) as string) : raw.slice(1, -1));
      } else {
        const m = /^[^\s.=\]]+/.exec(text.slice(i, i + 500));
        if (!m) throw new Error('key expected');
        out.push(m[0]);
        i += m[0].length;
      }
      spaces();
      if (text[i] !== '.') return out;
      i++;
    }
  };
  while (i < text.length) {
    const start = i;
    spaces();
    if (i >= text.length || text[i] === '#' || text[i] === '\n' || text[i] === '\r') {
      skipLine();
      continue;
    }
    if (text[i] === '[') {
      i += text[i + 1] === '[' ? 2 : 1;
      table = key();
      skipLine();
      items.push({ kind: 'header', path: table, start, end: i });
      continue;
    }
    const k = key();
    i++; // "="
    let depth = 0;
    for (; i < text.length; ) {
      const c = text[i];
      if (c === '"' || c === "'") {
        string();
        continue;
      }
      if (c === '#') {
        skipLine();
        if (!depth) break;
        continue;
      }
      if (c === '[' || c === '{') depth++;
      if (c === ']' || c === '}') depth--;
      i++;
      if (c === '\n' && !depth) break;
    }
    items.push({ kind: 'pair', path: [...table, ...k], start, end: i });
  }
  return items;
}

function tomlValue(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(tomlValue).join(', ')}]`;
  if (typeof v !== 'string') return String(v);
  // Windows paths are readable as literal strings; JSON escapes are valid in TOML's basic strings
  return v.includes('\\') && !/['\u0000-\u001f\u007f]/.test(v) ? `'${v}'` : JSON.stringify(v).replace(/\u007f/g, '\\u007f');
}

/**
 * The document with our table [mcp_servers.<name>] changed: `drop` keys out, `set` in (null: the whole table and its
 * sub-tables removed). Everything else stays byte for byte – checked by comparing the parsed documents.
 */
function editToml(f: ConfigFile, text: string, name: string, drop: string[], set: Json | null): string {
  const own = ['mcp_servers', name];
  const isOwn = (p: string[]) => own.every((k, n) => p[n] === k);
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = set ? Object.entries(set).map(([k, v]) => `${k} = ${tomlValue(v)}${eol}`).join('') : '';
  const header = `[mcp_servers.${/^[\w-]+$/.test(name) ? name : JSON.stringify(name)}]${eol}`;
  let out: string;
  try {
    const items = scanToml(text);
    if (!items.some((x) => isOwn(x.path))) {
      if (!set) throw unusual(f); // it exists, but in an inline table
      const gap = !text ? '' : text.endsWith('\n') ? eol : eol + eol;
      out = text + (/(^|\n)\r?\n$/.test(text) ? '' : gap) + header + lines;
    } else {
      // our settings have to be tables of their own, not dotted keys or inline tables of another table
      let table: string[] = [];
      for (const x of items) {
        if (x.kind === 'header') table = x.path;
        else if (isOwn(x.path) && !isOwn(table)) throw unusual(f);
      }
      const cuts: Array<[number, number, string]> = [];
      if (set) {
        const main = items.find((x) => x.kind === 'header' && x.path.length === 2 && isOwn(x.path));
        if (main) cuts.push([main.end, main.end, (text[main.end - 1] === '\n' ? '' : eol) + lines]);
        else {
          const first = items.find((x) => isOwn(x.path))!;
          cuts.push([first.start, first.start, header + lines + eol]);
        }
        for (const x of items) if (x.kind === 'pair' && x.path.length >= 3 && isOwn(x.path) && drop.includes(x.path[2])) cuts.push([x.start, x.end, '']);
      } else {
        for (let n = 0; n < items.length; n++) {
          if (!isOwn(items[n].path)) continue;
          const from = items[n].start;
          while (n + 1 < items.length && isOwn(items[n + 1].path)) n++;
          let to = items[n].end;
          to += /^([ \t]*\r?\n)*/.exec(text.slice(to))![0].length;
          cuts.push([from, to, '']);
        }
      }
      out = text;
      for (const [from, to, insert] of cuts.sort((a, b) => b[0] - a[0] || b[1] - a[1])) out = out.slice(0, from) + insert + out.slice(to);
      // ours was the last table: no blank line is left at the end
      if (!set && cuts.some((c) => c[1] === text.length)) out = out.replace(/(\r?\n)([ \t]*\r?\n)+$/, '$1');
    }
  } catch (err) {
    if (err instanceof ClientError) throw err;
    throw unusual(f);
  }
  // Read it back: the others unchanged, ours as wanted.
  const split = (t: string): [Json, Json | null] => {
    const data = parse(f, t);
    const servers = (data.mcp_servers ?? {}) as Json;
    const entry = (servers[name] ?? null) as Json | null;
    delete servers[name];
    if (!Object.keys(servers).length) delete data.mcp_servers;
    return [data, entry];
  };
  let same = false;
  try {
    const [before, oldEntry] = split(text);
    const [after, entry] = split(out);
    const wanted = set && { ...Object.fromEntries(Object.entries(oldEntry ?? {}).filter(([k]) => !drop.includes(k))), ...set };
    same = isDeepStrictEqual(before, after) && isDeepStrictEqual(entry && { ...entry }, wanted && { ...wanted });
  } catch {
    same = false;
  }
  if (!same) throw unusual(f);
  return out;
}
