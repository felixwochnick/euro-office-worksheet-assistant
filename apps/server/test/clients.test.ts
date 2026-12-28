/**
 * Connecting AI assistants: our entry in their configuration files (JSON, TOML) and in Claude Code (its CLI, faked
 * here), launch commands inside the desktop app and repairing old entries. Everything runs in temporary folders.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parse as parseToml } from 'smol-toml';
import { autostartTarget, launchCommand, repairAutostart, stdioCommand } from '../src/companion/autostart.js';
import {
  CLIENT_IDS,
  clientAction,
  ClientError,
  clientsStatus,
  cmdQuote,
  findCommand,
  realProbe,
  removeClients,
  repairClients,
  type ClientId,
  type ClientsContext,
  type Probe,
  type RunResult,
  type Runner,
} from '../src/companion/clients.js';
import type { Env } from '../src/companion/paths.js';

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'wa-clients-'));
}

function env(platform: NodeJS.Platform, home: string, vars: Record<string, string> = {}): Env {
  return { platform, home, env: vars };
}

const APP = '/opt/Worksheet Assistant/worksheet-assistant-app';
const STDIO = [APP, 'mcp-stdio'];

test('launch command: the desktop app replaces this program when WORKSHEET_ASSISTANT_APP is set', () => {
  const bare = launchCommand(env('linux', '/home/u'));
  assert.equal(bare[0], process.execPath);
  assert.equal(bare.at(-1), '--background');
  assert.deepEqual(stdioCommand(env('linux', '/home/u')), [...bare.slice(0, -1), 'mcp-stdio']);

  const e = env('linux', '/home/u', { WORKSHEET_ASSISTANT_APP: APP });
  assert.deepEqual(launchCommand(e), [APP, '--background']);
  assert.deepEqual(stdioCommand(e), [APP, 'mcp-stdio']);
  assert.deepEqual(stdioCommand(env('win32', 'C:\\Users\\u', { WORKSHEET_ASSISTANT_APP: 'C:\\Program Files\\WA\\wa.exe' })), [
    'C:\\Program Files\\WA\\wa.exe',
    'mcp-stdio',
  ]);
});

test('autostart repair: an enabled entry of the old program now starts the app', () => {
  const home = tmp();
  const e = env('linux', home, { XDG_CONFIG_HOME: path.join(home, '.config'), WORKSHEET_ASSISTANT_APP: APP });
  const cfg = path.join(home, 'cfg');
  const { file, content } = autostartTarget(launchCommand(e), cfg, e);
  assert.ok(file.startsWith(home));
  assert.equal(repairAutostart(cfg, e), false, 'autostart off: nothing is written');
  assert.equal(fs.existsSync(file), false);

  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '[Desktop Entry]\nExec=/home/u/Downloads/worksheet-assistant --background\n');
  assert.equal(repairAutostart(cfg, e), true);
  assert.equal(fs.readFileSync(file, 'utf8'), content);
  assert.match(content, /^Exec="\/opt\/Worksheet Assistant\/worksheet-assistant-app" --background$/m);
  assert.equal(repairAutostart(cfg, e), false, 'up to date');
});

const URL_MCP = 'http://127.0.0.1:8787/mcp';
const NOTHING: Probe = { isDir: () => false, isExecutable: () => false, list: () => [], read: () => null };

/** The assistants of one (temporary) home folder; no command line tools. */
function context(e: Env, more: Partial<ClientsContext> = {}): ClientsContext {
  return { stdio: STDIO, mcpUrl: URL_MCP, env: e, probe: { ...realProbe, isExecutable: () => false }, run: async () => ({ code: 1, stdout: '', stderr: '' }), ...more };
}

async function status(ctx: ClientsContext, id: ClientId) {
  return (await clientsStatus(ctx)).clients.find((c) => c.id === id)!;
}

async function act(ctx: ClientsContext, id: ClientId, action: 'add' | 'remove') {
  return (await clientAction(ctx, id, action)).clients.find((c) => c.id === id)!;
}

const isUserError = (pattern: RegExp) => (err: unknown) => err instanceof ClientError && err.statusCode === 400 && pattern.test(err.message);

test('assistants: configuration file per system', async () => {
  const paths = async (e: Env, probe = NOTHING) =>
    Object.fromEntries((await clientsStatus(context(e, { probe }))).clients.map((c) => [c.id, c.config_path]));
  assert.deepEqual(await paths(env('linux', '/home/u')), {
    'claude-desktop': '/home/u/.config/Claude/claude_desktop_config.json',
    'claude-code': undefined,
    chatgpt: '/home/u/.codex/config.toml',
    antigravity: '/home/u/.gemini/config/mcp_config.json',
    cursor: '/home/u/.cursor/mcp.json',
    vscode: '/home/u/.copilot/mcp-config.json',
    'lm-studio': '/home/u/.lmstudio/mcp.json',
  });
  const mac = await paths(env('darwin', '/Users/u'));
  assert.equal(mac['claude-desktop'], '/Users/u/Library/Application Support/Claude/claude_desktop_config.json');
  assert.equal(mac.chatgpt, '/Users/u/.codex/config.toml');
  const win = await paths(env('win32', 'C:\\Users\\u'));
  assert.equal(win['claude-desktop'], 'C:\\Users\\u\\AppData\\Roaming\\Claude\\claude_desktop_config.json');
  assert.equal(win.antigravity, 'C:\\Users\\u\\.gemini\\config\\mcp_config.json');
  assert.equal(win['lm-studio'], 'C:\\Users\\u\\.lmstudio\\mcp.json');

  // the programs' own variables and LM Studio's pointer file
  const moved = await paths(env('linux', '/home/u', { XDG_CONFIG_HOME: '/cfg', CODEX_HOME: '/data/codex', COPILOT_HOME: '/data/copilot' }), {
    ...NOTHING,
    read: (p) => (p === '/home/u/.lmstudio-home-pointer' ? '/big/lmstudio\n' : null),
  });
  assert.equal(moved['claude-desktop'], '/cfg/Claude/claude_desktop_config.json');
  assert.equal(moved.chatgpt, '/data/codex/config.toml');
  assert.equal(moved.vscode, '/data/copilot/mcp-config.json');
  assert.equal(moved['lm-studio'], '/big/lmstudio/mcp.json');
  assert.equal((await paths(env('linux', '/home/u'), { ...NOTHING, isDir: (p) => p === '/home/u/.cache/lm-studio' }))['lm-studio'], '/home/u/.cache/lm-studio/mcp.json');
});

test('claude desktop: the Microsoft Store version is preferred', async () => {
  const win = env('win32', 'C:\\Users\\u', { APPDATA: 'D:\\Roaming', LOCALAPPDATA: 'D:\\Local' });
  const msix = 'D:\\Local\\Packages\\Claude_pzs8sxrjxfjjc\\LocalCache\\Roaming\\Claude';
  const store = (dirs: string[]): Probe => ({
    ...NOTHING,
    isDir: (p) => dirs.includes(p),
    list: (d) => (d === 'D:\\Local\\Packages' ? ['Microsoft.WindowsTerminal_8wekyb3d8bbwe', 'Claude_pzs8sxrjxfjjc'] : []),
  });
  let s = await status(context(win, { probe: store([msix]) }), 'claude-desktop');
  assert.deepEqual([s.installed, s.config_path], [true, `${msix}\\claude_desktop_config.json`]);
  // a package folder Claude never started from does not count
  s = await status(context(win, { probe: store([]) }), 'claude-desktop');
  assert.deepEqual([s.installed, s.config_path], [false, 'D:\\Roaming\\Claude\\claude_desktop_config.json']);
});

test('assistants: found by their folders or commands', async () => {
  const home = tmp();
  const e = env('linux', home, { PATH: '/usr/bin' });
  const ctx = context(e);
  assert.deepEqual((await clientsStatus(ctx)).clients.map((c) => [c.id, c.installed]), CLIENT_IDS.map((id) => [id, false]));
  for (const id of CLIENT_IDS) {
    await assert.rejects(clientAction(ctx, id, 'add'), isUserError(/wurde nicht gefunden\.$/), id);
    if (id !== 'claude-code') assert.equal((await act(ctx, id, 'remove')).registered, false, 'removing is fine');
  }
  assert.deepEqual(fs.readdirSync(home), [], 'nothing was created');

  fs.mkdirSync(path.join(home, '.gemini')); // Gemini CLI alone is not Antigravity
  assert.equal((await status(ctx, 'antigravity')).installed, false);
  fs.mkdirSync(path.join(home, '.gemini', 'antigravity'));
  assert.equal((await status(ctx, 'antigravity')).installed, true);
  fs.mkdirSync(path.join(home, '.config', 'Code', 'User'), { recursive: true });
  assert.equal((await status(ctx, 'vscode')).installed, true);
  const withCodex = context(e, { probe: { ...realProbe, isExecutable: (p) => p === '/usr/bin/codex' } });
  assert.equal((await status(withCodex, 'chatgpt')).installed, true);
  assert.equal((await act(withCodex, 'chatgpt', 'add')).current, true, 'the folder is created');
  assert.ok(fs.existsSync(path.join(home, '.codex', 'config.toml')));
});

const JSON_CLIENTS: Array<[ClientId, string, Record<string, unknown>]> = [
  ['claude-desktop', '.config/Claude/claude_desktop_config.json', {}],
  ['antigravity', '.gemini/config/mcp_config.json', {}],
  ['cursor', '.cursor/mcp.json', {}],
  ['vscode', '.copilot/mcp-config.json', { type: 'stdio', tools: ['*'] }],
  ['lm-studio', '.lmstudio/mcp.json', {}],
];

for (const [id, rel, extra] of JSON_CLIENTS) {
  test(`${id}: add and remove only touch our entry, with a backup and an atomic write`, async () => {
    const home = tmp();
    const ctx = context(env('linux', home));
    const file = path.join(home, rel);
    const dir = path.dirname(file);
    const ours = { ...extra, command: APP, args: ['mcp-stdio'] };
    const load = () => JSON.parse(fs.readFileSync(file, 'utf8'));

    // installed, no file yet: it is created
    fs.mkdirSync(dir, { recursive: true });
    let s = await act(ctx, id, 'add');
    assert.deepEqual([s.installed, s.registered, s.current, s.error, s.config_path], [true, true, true, undefined, file]);
    assert.match(s.hint, /\.$/);
    assert.deepEqual(load(), { mcpServers: { 'worksheet-assistant': ours } });
    assert.equal(fs.existsSync(`${file}.bak`), false);

    // existing settings and other servers are kept; the previous file is backed up
    const before = JSON.stringify({ globalShortcut: 'Ctrl+Space', mcpServers: { other: { command: 'npx', args: ['x'], env: { A: '1' } } }, preferences: { x: true } }, null, 2);
    fs.writeFileSync(file, before);
    assert.equal((await act(ctx, id, 'add')).current, true);
    assert.deepEqual(load(), {
      globalShortcut: 'Ctrl+Space',
      mcpServers: { other: { command: 'npx', args: ['x'], env: { A: '1' } }, 'worksheet-assistant': ours },
      preferences: { x: true },
    });
    assert.equal(fs.readFileSync(`${file}.bak`, 'utf8'), before);
    assert.deepEqual(fs.readdirSync(dir).sort(), [path.basename(file), `${path.basename(file)}.bak`], 'no temporary files left');
    // another command (e.g. the old standalone program) is registered but not current
    s = await status({ ...ctx, stdio: ['/old/worksheet-assistant', 'mcp-stdio'] }, id);
    assert.deepEqual([s.registered, s.current], [true, false]);

    assert.equal((await act(ctx, id, 'remove')).registered, false);
    assert.deepEqual(load(), JSON.parse(before));
    const unchanged = fs.statSync(file).mtimeMs;
    await act(ctx, id, 'remove');
    assert.equal(fs.statSync(file).mtimeMs, unchanged, 'removing an absent entry writes nothing');

    // switched off in the program: not current; connecting again switches it on and keeps the user's settings
    fs.writeFileSync(file, JSON.stringify({ mcpServers: { 'worksheet-assistant': { url: 'http://old', disabled: true, timeout: 9 } } }));
    s = await status(ctx, id);
    assert.deepEqual([s.registered, s.current], [true, false]);
    await act(ctx, id, 'add');
    const { tools: _tools, ...withoutTools } = ours as Record<string, unknown>;
    assert.deepEqual(load().mcpServers['worksheet-assistant'], { ...withoutTools, timeout: 9 });
  });
}

test('a configuration that is not a plain JSON object is never overwritten', async () => {
  const home = tmp();
  const ctx = context(env('linux', home));
  for (const [id, rel] of JSON_CLIENTS) {
    const file = path.join(home, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    for (const content of ['{ "mcpServers": { ', '[1, 2]', '{"mcpServers": []}', '{\n  // my servers\n  "mcpServers": {}\n}', '{"mcpServers": {},}']) {
      fs.writeFileSync(file, content);
      await assert.rejects(clientAction(ctx, id, 'add'), (err: unknown) => err instanceof ClientError && err.statusCode === 400 && err.message.includes(file));
      await assert.rejects(clientAction(ctx, id, 'remove'), ClientError);
      assert.deepEqual(repairClients(ctx), []);
      assert.equal(fs.readFileSync(file, 'utf8'), content);
      assert.equal(fs.existsSync(`${file}.bak`), false);
      const s = await status(ctx, id);
      assert.equal(s.registered, null);
      assert.match(s.error ?? '', /wird nicht verändert/);
    }
    fs.rmSync(file);
  }
  // an empty file or one with a byte order mark (Windows editors) is fine
  const file = path.join(home, JSON_CLIENTS[0][1]);
  fs.writeFileSync(file, '\uFEFF{"theme":"dark"}');
  await act(ctx, 'claude-desktop', 'add');
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { theme: 'dark', mcpServers: { 'worksheet-assistant': { command: APP, args: ['mcp-stdio'] } } });
  fs.writeFileSync(file, '');
  assert.equal((await act(ctx, 'claude-desktop', 'add')).current, true);
});

test('a symbolic link to the configuration (dotfiles) stays a link', { skip: process.platform === 'win32' }, async () => {
  const home = tmp();
  fs.mkdirSync(path.join(home, '.cursor'));
  fs.mkdirSync(path.join(home, 'dotfiles'));
  fs.writeFileSync(path.join(home, 'dotfiles', 'cursor.json'), '{}', { mode: 0o600 });
  fs.symlinkSync(path.join(home, 'dotfiles', 'cursor.json'), path.join(home, '.cursor', 'mcp.json'));
  await act(context(env('linux', home)), 'cursor', 'add');
  assert.ok(fs.lstatSync(path.join(home, '.cursor', 'mcp.json')).isSymbolicLink());
  assert.match(fs.readFileSync(path.join(home, 'dotfiles', 'cursor.json'), 'utf8'), /mcp-stdio/);
  assert.equal(fs.statSync(path.join(home, 'dotfiles', 'cursor.json')).mode & 0o777, 0o600);
});

// ------------------------------------------------------------------------------------------- ChatGPT / Codex: TOML

const CONFIG = `# my Codex settings
model = "gpt-6"   # the good one
notes = """
[mcp_servers.worksheet-assistant]
not a table
"""

[mcp_servers.docs]
command = "npx"
args = [
  "-y", # yes
  "docs]mcp",
]

# approvals
[mcp_servers.docs.tools.search]
approval_mode = "approve"

[projects."/home/u/a.b"]
trust_level = "trusted"
`;

function codex(content?: string) {
  const home = tmp();
  const file = path.join(home, '.codex', 'config.toml');
  fs.mkdirSync(path.dirname(file));
  if (content !== undefined) fs.writeFileSync(file, content);
  return { ctx: context(env('linux', home)), file, text: () => fs.readFileSync(file, 'utf8'), set: (t: string) => fs.writeFileSync(file, t) };
}

const OURS = `[mcp_servers.worksheet-assistant]\ncommand = "${APP}"\nargs = ["mcp-stdio"]\n`;

test('codex: our table is appended and removed, the rest stays byte for byte', async () => {
  const c = codex(CONFIG);
  let s = await act(c.ctx, 'chatgpt', 'add');
  assert.deepEqual([s.registered, s.current], [true, true]);
  assert.equal(c.text(), `${CONFIG}\n${OURS}startup_timeout_sec = 30\n`);
  assert.equal(fs.readFileSync(`${c.file}.bak`, 'utf8'), CONFIG);
  s = await act(c.ctx, 'chatgpt', 'remove');
  assert.deepEqual([s.registered, s.current], [false, false]);
  assert.equal(c.text(), CONFIG);

  // no file, no line break at the end, Windows line breaks
  fs.rmSync(c.file);
  await act(c.ctx, 'chatgpt', 'add');
  assert.equal(c.text(), `${OURS}startup_timeout_sec = 30\n`);
  await act(c.ctx, 'chatgpt', 'remove');
  assert.equal(c.text(), '');
  c.set('model = "x"');
  await act(c.ctx, 'chatgpt', 'add');
  assert.ok(c.text().startsWith('model = "x"\n\n[mcp_servers.worksheet-assistant]\n'), c.text());
  c.set(CONFIG.replace(/\n/g, '\r\n'));
  await act(c.ctx, 'chatgpt', 'add');
  assert.equal(c.text(), `${CONFIG}\n${OURS}startup_timeout_sec = 30\n`.replace(/\n/g, '\r\n'));
  await act(c.ctx, 'chatgpt', 'remove');
  assert.equal(c.text(), CONFIG.replace(/\n/g, '\r\n'));
});

test('codex: an existing table is updated in place, approvals and comments are kept', async () => {
  const mine = `# before
[mcp_servers.worksheet-assistant] # ours
url = "http://127.0.0.1:8787/mcp"
enabled = false
tool_timeout_sec = 99 # slow

[mcp_servers.worksheet-assistant.tools.insert_blocks]
approval_mode = "approve"

# the others
[mcp_servers.docs]
command = "npx"


`;
  const c = codex(mine);
  let s = await status(c.ctx, 'chatgpt');
  assert.deepEqual([s.registered, s.current], [true, false]);
  await act(c.ctx, 'chatgpt', 'add');
  assert.equal(c.text(), mine.replace('url = "http://127.0.0.1:8787/mcp"\nenabled = false\n', `command = "${APP}"\nargs = ["mcp-stdio"]\n`));
  s = await act(c.ctx, 'chatgpt', 'remove');
  assert.equal(s.registered, false);
  assert.equal(c.text(), '# before\n# the others\n[mcp_servers.docs]\ncommand = "npx"\n\n\n', 'its sub-tables go as well');

  // repair (start of the app from a new place): switched off stays switched off
  const old = '[mcp_servers.worksheet-assistant]\ncommand = \'/old/app\'\nargs = [\n  "mcp-stdio",\n]\nenabled = false\n';
  c.set(old);
  assert.deepEqual(repairClients(c.ctx), ['ChatGPT / Codex']);
  assert.equal(c.text(), `${OURS}enabled = false\n`);
  assert.deepEqual(repairClients(c.ctx), []);
});

test('codex: Windows paths are written as literal strings', async () => {
  const c = codex('');
  const stdio = ["C:\\Program Files\\Worksheet Assistant\\app.exe", 'mcp-stdio'];
  assert.equal((await act({ ...c.ctx, stdio }, 'chatgpt', 'add')).current, true);
  assert.match(c.text(), /^command = 'C:\\Program Files\\Worksheet Assistant\\app\.exe'$/m);
  const odd = ["C:\\Users\\O'Neil\\app.exe", 'mcp-stdio'];
  assert.equal((await act({ ...c.ctx, stdio: odd }, 'chatgpt', 'add')).current, true);
  assert.equal((parseToml(c.text()) as { mcp_servers: Record<string, { command: string }> }).mcp_servers['worksheet-assistant'].command, odd[0]);
});

test('codex: broken files and notations we cannot edit safely are refused and stay unchanged', async () => {
  const c = codex();
  const cases: Array<[string, Array<'add' | 'remove'>]> = [
    ['model = ', ['add', 'remove']],
    ['mcp_servers = 3\n', ['add', 'remove']],
    ['mcp_servers = { docs = { command = "npx" } }\n', ['add']],
    ['mcp_servers = { worksheet-assistant = { command = "x" } }\n', ['add', 'remove']],
    ['[mcp_servers]\nworksheet-assistant = { command = "x" }\n', ['add', 'remove']],
    ['[mcp_servers]\nworksheet-assistant.command = "x"\n', ['add', 'remove']],
    ['mcp_servers.worksheet-assistant.command = "x"\n', ['add', 'remove']],
  ];
  for (const [text, actions] of cases) {
    c.set(text);
    for (const action of actions) await assert.rejects(clientAction(c.ctx, 'chatgpt', action), isUserError(/ChatGPT \/ Codex .*wird nicht verändert/), `${action}: ${text}`);
    assert.deepEqual(repairClients(c.ctx), []);
    assert.equal(c.text(), text);
    assert.equal(fs.existsSync(`${c.file}.bak`), false);
  }
  // unusual but editable: quoted names, dotted neighbours, dates, big numbers
  for (const text of [
    '[mcp_servers."worksheet-assistant"]\ncommand = "x"\n',
    'mcp_servers.docs.command = "npx"\n',
    'at = 2026-12-28T10:00:00Z\nbig = 9223372036854775807\nweird = \'\'\'a\'\'\'\'\n[[list]]\nx = [[1], [2]]\n',
  ]) {
    c.set(text);
    assert.equal((await act(c.ctx, 'chatgpt', 'add')).current, true, text);
    await act(c.ctx, 'chatgpt', 'remove');
    assert.equal(c.text(), text.includes('"worksheet-assistant"') ? '' : text);
  }
});

test('repair and uninstall: all assistants at once', async () => {
  const home = tmp();
  const cli = fakeClaude();
  const ctx = context(env('linux', home), { probe: { ...realProbe, isExecutable: (p: string) => p === path.join(home, '.local', 'bin', 'claude') }, run: cli.run });
  for (const d of ['.config/Claude', '.codex', '.gemini/config', '.cursor', '.copilot', '.lmstudio']) fs.mkdirSync(path.join(home, d), { recursive: true });
  assert.deepEqual(repairClients(ctx), [], 'adds nothing');
  const old = { ...ctx, stdio: ['/home/u/Downloads/worksheet-assistant', 'mcp-stdio'] };
  for (const id of CLIENT_IDS) if (id !== 'cursor') await clientAction(old, id, 'add');
  assert.deepEqual(repairClients(ctx), ['Claude Desktop', 'ChatGPT / Codex', 'Google Antigravity', 'VS Code (GitHub Copilot)', 'LM Studio']);
  const all = (await clientsStatus(ctx)).clients;
  assert.deepEqual(all.filter((c) => !c.current).map((c) => c.id), ['cursor']);
  assert.deepEqual(await removeClients(ctx), all.filter((c) => c.current).map((c) => c.name));
  assert.deepEqual((await clientsStatus(ctx)).clients.map((c) => c.registered), CLIENT_IDS.map(() => false));
});

// ------------------------------------------------------------------------------------------------- Claude Code

test('claude code: the command is found on PATH or where its installers put it', () => {
  const only = (files: string[]): Probe => ({ isDir: () => false, isExecutable: (p) => files.includes(p), list: () => [], read: () => null });
  const linux = env('linux', '/home/u', { PATH: 'relative/bin:/usr/bin:/opt/claude/bin' });
  assert.equal(findCommand('claude', linux, only([])), null);
  assert.equal(findCommand('claude', linux, only(['/opt/claude/bin/claude', '/home/u/.local/bin/claude'])), '/opt/claude/bin/claude', 'PATH first');
  assert.equal(findCommand('claude', linux, only(['relative/bin/claude'])), null, 'relative PATH entries are ignored');
  // apps started from the desktop often lack the shell's PATH
  for (const p of ['/home/u/.local/bin/claude', '/home/u/.claude/local/claude', '/opt/homebrew/bin/claude', '/usr/local/bin/claude']) {
    assert.equal(findCommand('claude', env('darwin', '/home/u', { PATH: '/usr/bin:/bin' }), only([p])), p);
  }

  const win = env('win32', 'C:\\Users\\u', { PATH: 'C:\\Windows;"C:\\Program Files\\nodejs";', APPDATA: 'C:\\Users\\u\\AppData\\Roaming', USERPROFILE: 'C:\\Users\\u' });
  assert.equal(findCommand('claude', win, only(['C:\\Program Files\\nodejs\\claude.cmd'])), 'C:\\Program Files\\nodejs\\claude.cmd');
  assert.equal(findCommand('claude', win, only(['C:\\Program Files\\nodejs\\claude.cmd', 'C:\\Program Files\\nodejs\\claude.exe'])), 'C:\\Program Files\\nodejs\\claude.exe');
  assert.equal(findCommand('claude', win, only(['C:\\Users\\u\\.local\\bin\\claude.exe'])), 'C:\\Users\\u\\.local\\bin\\claude.exe');
  assert.equal(findCommand('claude', win, only(['C:\\Users\\u\\AppData\\Roaming\\npm\\claude.cmd'])), 'C:\\Users\\u\\AppData\\Roaming\\npm\\claude.cmd');

  // .cmd files run through cmd.exe: arguments with spaces are quoted
  assert.equal(cmdQuote('C:\\Users\\Max Muster\\AppData\\Roaming\\npm\\claude.cmd'), '"C:\\Users\\Max Muster\\AppData\\Roaming\\npm\\claude.cmd"');
  assert.equal(cmdQuote('http://127.0.0.1:8787/mcp'), 'http://127.0.0.1:8787/mcp');
  assert.equal(cmdQuote('--scope'), '--scope');
  assert.equal(cmdQuote('a"b&c'), '"a""b&c"');
});

/** A fake `claude` CLI: remembers the user-scope entry like the real one. */
function fakeClaude(opts: { projectEntry?: boolean; failAdd?: boolean; hang?: boolean } = {}) {
  const calls: string[][] = [];
  let user: string | null = null;
  const ok = (code: number, stdout = '', stderr = ''): RunResult => ({ code, stdout, stderr });
  const run: Runner = async (file, args) => {
    calls.push([file, ...args]);
    if (opts.hang) return { code: null, stdout: '', stderr: '', error: 'keine Antwort nach 15 s' };
    const [, sub] = args;
    if (sub === 'get') return user || opts.projectEntry ? ok(0, `worksheet-assistant:\n  Type: http\n  URL: ${user}\n`) : ok(1, '', 'No MCP server named "worksheet-assistant".');
    if (sub === 'remove') {
      if (!user) return ok(1, '', 'No user-scoped MCP server found');
      user = null;
      return ok(0);
    }
    if (sub === 'add') {
      if (opts.failAdd) return ok(1, '', 'Invalid URL');
      if (user) return ok(1, '', 'MCP server worksheet-assistant already exists in user config');
      user = args.at(-1)!;
      return ok(0);
    }
    return ok(2);
  };
  return { run, calls, url: () => user };
}

test('claude code: status, add and remove through its CLI', async () => {
  const probe: Probe = { ...NOTHING, isExecutable: (p) => p === '/usr/bin/claude' };
  const cli = fakeClaude();
  const ctx = context(env('linux', '/home/u', { PATH: '/usr/bin' }), { probe, run: cli.run });
  const pick = (s: Awaited<ReturnType<typeof status>>) => [s.installed, s.command_path, s.registered, s.current];

  assert.deepEqual(pick(await act(ctx, 'claude-code', 'add')), [true, '/usr/bin/claude', true, true]);
  assert.equal(cli.url(), URL_MCP);
  assert.deepEqual(cli.calls[1], ['/usr/bin/claude', 'mcp', 'add', '--scope', 'user', '--transport', 'http', 'worksheet-assistant', URL_MCP]);
  // after a port change the entry is outdated; adding again replaces it
  const moved = { ...ctx, mcpUrl: 'http://127.0.0.1:9999/mcp' };
  assert.deepEqual(pick(await status(moved, 'claude-code')), [true, '/usr/bin/claude', true, false]);
  await act(moved, 'claude-code', 'add');
  assert.equal(cli.url(), 'http://127.0.0.1:9999/mcp');
  assert.equal((await act(ctx, 'claude-code', 'remove')).registered, false);
  assert.ok(cli.calls.some((c) => c.join(' ') === '/usr/bin/claude mcp remove --scope user worksheet-assistant'));
  assert.equal((await act(ctx, 'claude-code', 'remove')).registered, false, 'removing an absent entry is fine');

  const failing = (opts: Parameters<typeof fakeClaude>[0]) => ({ ...ctx, run: fakeClaude(opts).run });
  await assert.rejects(clientAction(failing({ failAdd: true }), 'claude-code', 'add'), (err: unknown) => err instanceof ClientError && err.statusCode === 500 && /Invalid URL/.test(err.message));
  await assert.rejects(clientAction(failing({ projectEntry: true }), 'claude-code', 'remove'), isUserError(/Projekt/));
  const hanging = await status(failing({ hang: true }), 'claude-code');
  assert.equal(hanging.registered, null);
  assert.match(hanging.error ?? '', /antwortet nicht/);
});
