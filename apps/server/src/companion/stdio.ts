/**
 * `worksheet-assistant mcp-stdio`: an MCP server on stdin/stdout for clients that start local servers as a
 * command (Claude Desktop, ChatGPT, Antigravity, …). It forwards every tool call to the running companion's HTTP endpoint, where the
 * editors are connected. If the companion is not running yet, it is started in the background first.
 *
 * Nothing but MCP messages may be written to stdout; diagnostics go to stderr.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { McpServer, type CallToolResult, type StandardSchemaWithJSON } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { VERSION } from '../version.js';
import { launchCommand } from './autostart.js';
import { currentEnv, type Env } from './paths.js';

function passthrough(schema: Record<string, unknown>): StandardSchemaWithJSON<Record<string, unknown>> {
  return {
    '~standard': {
      version: 1,
      vendor: 'worksheet-assistant',
      validate: (value: unknown) => ({ value: (value ?? {}) as Record<string, unknown> }),
      jsonSchema: { input: () => schema, output: () => schema },
    },
  };
}

async function running(url: string): Promise<boolean> {
  try {
    const res = await fetch(`${url}/v1/meta`, { signal: AbortSignal.timeout(1500) });
    const meta = (await res.json()) as { auth_mode?: string };
    return res.ok && meta.auth_mode === 'local';
  } catch {
    return false;
  }
}

const SESSION_KEYS = ['DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS', 'XDG_SESSION_TYPE', 'XDG_CURRENT_DESKTOP'];

/**
 * Linux: AI assistants pass only a few variables on to the servers they start (HOME, PATH, …), so the desktop app could
 * not open its window and tray icon. The missing ones of the graphical session, from systemd or its sockets.
 */
export function graphicalSession(
  e: Env = currentEnv(),
  uid = process.getuid?.() ?? 0,
  systemd = (env: NodeJS.ProcessEnv): string => execFileSync('systemctl', ['--user', 'show-environment'], { env, encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }),
  list = (dir: string): string[] => {
    try {
      return fs.readdirSync(dir);
    } catch {
      return [];
    }
  },
): Record<string, string> {
  if (e.platform !== 'linux' || e.env.DISPLAY || e.env.WAYLAND_DISPLAY) return {};
  const runtime = e.env.XDG_RUNTIME_DIR || `/run/user/${uid}`;
  const found: Record<string, string> = { XDG_RUNTIME_DIR: runtime };
  try {
    for (const line of systemd({ ...e.env, XDG_RUNTIME_DIR: runtime }).split('\n')) {
      const m = /^(\w+)=([^$"'].*)$/.exec(line); // values with special characters are quoted: none of ours
      if (m && SESSION_KEYS.includes(m[1])) found[m[1]] = m[2];
    }
  } catch {
    /* no systemd */
  }
  if (!found.DISPLAY && !found.WAYLAND_DISPLAY) {
    const wayland = list(runtime).filter((f) => /^wayland-\d+$/.test(f)).sort()[0];
    const x = list('/tmp/.X11-unix').filter((f) => /^X\d+$/.test(f)).sort()[0];
    if (wayland) found.WAYLAND_DISPLAY = wayland;
    if (x) found.DISPLAY = `:${x.slice(1)}`;
  }
  const bus = path.posix.join(runtime, 'bus');
  if (!found.DBUS_SESSION_BUS_ADDRESS && list(runtime).includes('bus')) found.DBUS_SESSION_BUS_ADDRESS = `unix:path=${bus}`;
  for (const k of Object.keys(found)) if (e.env[k]) delete found[k];
  return found;
}

export async function ensureCompanionRunning(url: string, e: Env = currentEnv()): Promise<void> {
  if (await running(url)) return;
  const [cmd, ...args] = launchCommand(e);
  const child = spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, ...graphicalSession(e) } });
  child.on('error', (err) => process.stderr.write(`mcp-stdio: cannot start ${cmd}: ${err.message}\n`));
  child.unref();
  // The desktop app first starts its window process, then this program: give it more time than the bare program.
  const tries = e.env.WORKSHEET_ASSISTANT_APP ? 80 : 40;
  for (let i = 0; i < tries; i++) {
    await new Promise((r) => setTimeout(r, 250));
    if (await running(url)) return;
  }
  throw new Error(`The companion did not start (${url}).`);
}

export async function runStdio(url: string): Promise<void> {
  await ensureCompanionRunning(url);
  const client = new Client({ name: 'worksheet-assistant-stdio', version: VERSION });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${url}/mcp`)));
  const { tools } = await client.listTools();
  const instructions = client.getInstructions?.() ?? undefined;
  serveStdio(
    () => {
      const server = new McpServer({ name: 'worksheet-assistant', title: 'Worksheet Assistant (Euro-Office)', version: VERSION }, { instructions });
      for (const t of tools) {
        server.registerTool(
          t.name,
          {
            title: t.title,
            description: t.description,
            inputSchema: passthrough(t.inputSchema as Record<string, unknown>),
            annotations: t.annotations,
          },
          async (args: Record<string, unknown>) => {
            try {
              return (await client.callTool({ name: t.name, arguments: args })) as CallToolResult;
            } catch (err) {
              return { content: [{ type: 'text', text: `The Worksheet Assistant companion app is not reachable: ${(err as Error).message}` }], isError: true };
            }
          },
        );
      }
      return server;
    },
    { onerror: (err) => process.stderr.write(`mcp-stdio: ${err.message}\n`) },
  );
}
