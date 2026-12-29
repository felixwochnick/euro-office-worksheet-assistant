/**
 * The companion app: runs the server in AUTH_MODE=local on 127.0.0.1, keeps the plugin installed in the
 * desktop apps and serves a small settings page (http://127.0.0.1:8787/) for the AI assistants and autostart.
 * For Microsoft Word the same server also answers on https://localhost:8788 (once Word is set up, see word.ts).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { TLSSocket } from 'node:tls';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Config } from '../config.js';
import { countLocalPictures } from '../images.js';
import { buildServer } from '../server.js';
import { VERSION } from '../version.js';
import { autostartEnabled, setAutostart, stdioCommand } from './autostart.js';
import { clientAction, ClientError, clientsStatus, isClientId, type ClientsContext, type Probe, type Runner } from './clients.js';
import { installedInfo, installPlugin, loadPluginFiles, localConfigScript, pluginDir, pluginVersion, type PluginFiles } from './install.js';
import { configDir as defaultConfigDir, desktopApps, detectedApps, type DesktopApp, type Env, currentEnv } from './paths.js';
import { nextFreePort, SecureServer } from './secure-server.js';
import {
  DEFAULT_WORD_PORT,
  loadSettings,
  localUrl,
  saveSettings,
  serverConfig,
  wordUrl,
  type CompanionSettings,
} from './settings-store.js';
import { settingsPage } from './ui.js';
import { WordAddin, type WordStatus } from './word.js';

export interface CompanionOptions {
  configDir?: string;
  env?: Env;
  /** Plugin folder to install from when not running as a single executable. */
  pluginSourceDir?: string;
  logLevel?: string;
  /** Override the port from the settings (tests). */
  port?: number;
  onQuit?: () => void;
  /**
   * Secret of the settings API (at least 16 characters). Default: a random one per process, which only the
   * settings page knows; the desktop app chooses its own so that its window can call the API.
   */
  secret?: string;
  /** Running inside the desktop app (`--app`): reported in state(); the page at / does not carry the API secret. */
  app?: boolean;
  /**
   * The app runs from a temporary place (macOS: the mounted .dmg or App Translocation): autostart and the
   * assistants' entries would point to a path that is gone after ejecting or a restart, so they are refused.
   */
  temporary?: boolean;
  /** Called whenever the server listens: after start() and after every restart with new settings. */
  onListening?: () => void;
  /** Restarting with new settings failed: the server is down. */
  onRestartError?: (err: Error) => void;
  /** Where the server log goes (default stdout). */
  logStream?: { write(msg: string): void };
  /** Connecting AI assistants: tests replace the file lookups and the `claude` command. */
  clients?: { probe?: Probe; run?: Runner };
  /** Microsoft Word: tests replace the file lookups, the system's commands and the clock. */
  word?: { probe?: Probe; run?: Runner; ask?: Runner; now?: () => Date };
}

const TEMPORARY = 'Die App läuft noch aus dem Download (Disk-Image). Ziehe sie zuerst in den Ordner „Programme“ und starte sie von dort.';

/** The page at / inside the desktop app: no settings here (and no API secret). */
function appPage(): string {
  return '<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Arbeitsblatt-Assistent</title></head>' +
    '<body style="font-family:system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem;line-height:1.5">' +
    '<h1 style="font-size:1.3rem">Arbeitsblatt-Assistent</h1>' +
    '<p>Der Server läuft. Die Einstellungen findest du im Fenster der App <b>Arbeitsblatt-Assistent</b> ' +
    '(Symbol in der Taskleiste bzw. Menüleiste, oder die App erneut starten).</p></body></html>';
}

/** Content types of the plugin's files. */
const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  md: 'text/plain; charset=utf-8',
  png: 'image/png',
  svg: 'image/svg+xml',
};

const LOOPBACK_ORIGIN = /^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/;

export class Companion {
  readonly configDir: string;
  readonly env: Env;
  settings: CompanionSettings;
  readonly firstRun: boolean;
  private app: FastifyInstance | null = null;
  private files: PluginFiles | null = null;
  private readonly secret: string;
  private restarting: Promise<void> | null = null;
  /** The server is about to go down and come back. */
  private down = false;
  /** Changes to the assistants' settings run one after another (they rewrite the same files). */
  private clientsQueue: Promise<unknown> = Promise.resolve();
  /** The configuration the server runs with. */
  private config: Config | null = null;
  readonly word: WordAddin;
  private secure: SecureServer | null = null;
  private securing: Promise<void> = Promise.resolve();
  private wordQueue: Promise<unknown> = Promise.resolve();

  constructor(private readonly opts: CompanionOptions = {}) {
    this.secret = opts.secret && opts.secret.length >= 16 ? opts.secret : crypto.randomBytes(24).toString('base64url');
    this.env = opts.env ?? currentEnv();
    this.configDir = opts.configDir ?? defaultConfigDir(this.env);
    const { settings, created } = loadSettings(this.configDir);
    // A port given on the command line is remembered (autostart and mcp-stdio use the stored one).
    if (opts.port && opts.port !== settings.port) {
      settings.port = opts.port;
      saveSettings(this.configDir, settings);
    }
    this.settings = settings;
    this.firstRun = created;
    this.word = new WordAddin({ configDir: this.configDir, env: this.env, url: () => wordUrl(this.settings), ...opts.word });
  }

  get url(): string {
    return localUrl(this.settings);
  }

  pluginFiles(): PluginFiles {
    if (!this.files) this.files = loadPluginFiles(this.opts.pluginSourceDir);
    return this.files;
  }

  local() {
    return { proxyUrl: this.url, token: this.settings.token };
  }

  appsStatus() {
    const detected = new Set(detectedApps(this.env).map((a) => a.id));
    return desktopApps(this.env).map((a) => ({
      id: a.id,
      name: a.name,
      detected: detected.has(a.id),
      plugin_dir: pluginDir(a),
      ...installedInfo(a, this.local()),
    }));
  }

  /** Install or update the plugin in every detected app (or in all known locations with force). */
  install(force = false): Array<{ app: string; dir: string }> {
    const apps: DesktopApp[] = force ? desktopApps(this.env) : detectedApps(this.env);
    return apps.map((a) => ({ app: a.name, dir: installPlugin(a, this.pluginFiles(), this.local()) }));
  }

  /**
   * Install where the plugin is missing, outdated or points to another port/token. Without any detected app the
   * plugin is installed into all known locations: the apps also load it when they are started for the first time
   * afterwards.
   */
  ensureInstalled(): Array<{ app: string; dir: string }> {
    const version = pluginVersion(this.pluginFiles());
    const done: Array<{ app: string; dir: string }> = [];
    const detected = detectedApps(this.env);
    for (const a of detected.length ? detected : desktopApps(this.env)) {
      const info = installedInfo(a, this.local());
      if (!info.installed || !info.configured || info.version !== version) {
        done.push({ app: a.name, dir: installPlugin(a, this.pluginFiles(), this.local()) });
      }
    }
    return done;
  }

  async start(): Promise<void> {
    this.config = serverConfig(this.settings, this.opts.logLevel);
    this.app = await buildServer(this.config, {
      extend: (app) => this.routes(app),
      logStream: this.opts.logStream,
    });
    try {
      await this.app.listen({ host: '127.0.0.1', port: this.settings.port });
    } catch (err) {
      await this.app.close().catch(() => {});
      this.app = null;
      throw err;
    }
    if (this.word.isSetUp()) {
      await this.serveWord(true);
      void this.queueWord(() => this.word.refresh()).catch((err: Error) => this.app?.log.warn({ err: err.message }, 'cannot update the add-in in Word'));
    }
    this.opts.onListening?.();
  }

  async stop(): Promise<void> {
    // The server first: it says goodbye to open editors, whose connections are cut afterwards.
    if (this.app) await this.app.close();
    this.app = null;
    await this.serveWord(false);
  }

  /** Changes to Word run one after another; the person may take minutes to answer the system's question. */
  private queueWord<T>(action: () => Promise<T>): Promise<T> {
    const run = this.wordQueue.then(action);
    this.wordQueue = run.catch(() => {});
    return run;
  }

  /** A change the person asked for: not while the server restarts, which waits for the changes before it. */
  private changeWord<T>(action: () => Promise<T>): Promise<T> {
    if (this.down) return Promise.reject(new ClientError('Die App übernimmt gerade neue Einstellungen. Versuche es gleich noch einmal.'));
    return this.queueWord(action);
  }

  /**
   * (Re)start or stop the panel's https server, one after another. A busy port only concerns Word: its status says so,
   * everything else works.
   */
  private serveWord(on: boolean): Promise<void> {
    this.securing = this.securing.then(async () => {
      await this.secure?.close();
      this.secure = null;
      const certificate = on ? this.word.certificate() : null;
      if (!this.app || !this.config || !certificate) return;
      // The port may be newer than the running server: its list of allowed origins is read for every request.
      this.config.corsOrigins = serverConfig(this.settings).corsOrigins;
      const port = Number(new URL(wordUrl(this.settings)).port);
      try {
        this.secure = await SecureServer.start(this.app, port, certificate);
      } catch (err) {
        this.app.log.warn({ err: (err as Error).message, port }, 'cannot serve the panel for Word');
      }
    });
    return this.securing;
  }

  wordStatus(): Promise<WordStatus> {
    return this.word.status(!!this.secure);
  }

  addToWord(): Promise<void> {
    return this.changeWord(async () => {
      const first = !this.word.isSetUp();
      await this.word.add(async () => {
        if (first || !this.settings.wordPort) {
          // Fixed from now on: the add-in's description and what the panel remembers depend on the address.
          const wordPort = await nextFreePort(this.settings.wordPort ?? DEFAULT_WORD_PORT);
          this.settings = { ...this.settings, wordPort };
          saveSettings(this.configDir, this.settings);
        }
        await this.serveWord(true);
      });
    });
  }

  /** True when Word was set up. */
  removeFromWord(): Promise<boolean> {
    return this.changeWord(async () => {
      const was = await this.word.remove();
      await this.serveWord(false);
      return was;
    });
  }

  /** Apply new settings: restart the server (open editors reconnect automatically). */
  restart(): Promise<void> {
    if (!this.restarting) {
      this.restarting = (async () => {
        // Setting up Word needs the server until its last step.
        for (let last: unknown; last !== this.wordQueue; ) await (last = this.wordQueue);
        this.down = true;
        await this.stop();
        await this.start();
      })().finally(() => {
        this.restarting = null;
        this.down = false;
      });
    }
    return this.restarting;
  }

  state() {
    const s = this.settings;
    return {
      version: VERSION,
      url: this.url,
      mcp_url: `${this.url}/mcp`,
      config_dir: this.configDir,
      apps: this.appsStatus(),
      plugin_version: (() => {
        try {
          return pluginVersion(this.pluginFiles());
        } catch {
          return '';
        }
      })(),
      settings: {
        extra_origins: s.extraOrigins,
        online_pictures: s.onlinePictures,
        image_folder: s.imageFolder,
      },
      autostart: autostartEnabled(this.configDir, this.env),
      stdio_command: stdioCommand(this.env),
      platform: this.env.platform,
      app: !!this.opts.app,
    };
  }

  clientsContext(): ClientsContext {
    return { stdio: stdioCommand(this.env), mcpUrl: `${this.url}/mcp`, env: this.env, ...this.opts.clients };
  }

  /** Pictures for worksheets: whether the folder can be read and how many pictures the assistant finds in it. */
  async pictures(): Promise<{ online: boolean; folder: string; folder_ok: boolean; count: number; error: string }> {
    const s = this.settings;
    const out = { online: s.onlinePictures, folder: s.imageFolder, folder_ok: false, count: 0, error: '' };
    if (!s.imageFolder) return out;
    try {
      out.count = await countLocalPictures(s.imageFolder);
      out.folder_ok = true;
    } catch {
      out.error = 'Der Ordner ist nicht (mehr) da oder kann nicht gelesen werden.';
    }
    return out;
  }

  /** Store the picture settings; returns an error message or null. */
  updatePictures(body: Record<string, unknown>): string | null {
    const next: CompanionSettings = { ...this.settings };
    if (body.online !== undefined) {
      if (typeof body.online !== 'boolean') return '"online" muss true oder false sein.';
      next.onlinePictures = body.online;
    }
    if (body.folder !== undefined) {
      const folder = typeof body.folder === 'string' ? body.folder.trim() : '';
      if (folder) {
        if (!path.isAbsolute(folder)) return 'Bitte einen vollständigen Ordnerpfad angeben.';
        let dir = false;
        try {
          dir = fs.statSync(folder).isDirectory();
        } catch {
          dir = false;
        }
        if (!dir) return 'Diesen Ordner gibt es nicht.';
      }
      next.imageFolder = folder;
    }
    try {
      serverConfig(next);
    } catch (err) {
      return (err as Error).message;
    }
    this.settings = next;
    saveSettings(this.configDir, next);
    return null;
  }

  private routes(app: FastifyInstance): void {
    const guard = async (req: FastifyRequest, reply: FastifyReply) => {
      // Only this page may call the API: secret from the page (other websites cannot read it) + same origin.
      const origin = req.headers.origin;
      if ((origin && !LOOPBACK_ORIGIN.test(origin)) || req.headers['x-companion-secret'] !== this.secret) {
        return reply.code(403).send({ error: 'forbidden' });
      }
    };
    app.get('/', async (_req, reply) =>
      reply
        .header('content-type', 'text/html; charset=utf-8')
        .header('cache-control', 'no-store')
        .header('x-frame-options', 'DENY')
        .header('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'")
        // In the desktop app the settings live in its window, and the API secret stays with the app: other local
        // programs (or other users of this computer) could read it from this page.
        .send(this.opts.app ? appPage() : settingsPage(this.secret)),
    );
    app.get('/companion/api/state', { preHandler: guard }, async () => this.state());
    app.get('/companion/api/pictures', { preHandler: guard }, async () => this.pictures());
    app.post('/companion/api/pictures', { preHandler: guard }, async (req, reply) => {
      const error = this.updatePictures((req.body ?? {}) as Record<string, unknown>);
      if (error) return reply.code(400).send({ ok: false, error });
      setTimeout(
        () =>
          void this.restart().catch((err: Error) => {
            if (this.opts.onRestartError) this.opts.onRestartError(err);
            else process.stderr.write(`Neustart fehlgeschlagen: ${err.message}\n`);
          }),
        50,
      );
      return { ok: true, pictures: await this.pictures() };
    });
    app.post('/companion/api/install', { preHandler: guard }, async (req, reply) => {
      try {
        const force = !!(req.body as { force?: boolean } | undefined)?.force;
        return { ok: true, installed: this.install(force) };
      } catch (err) {
        return reply.code(500).send({ ok: false, error: (err as Error).message });
      }
    });
    app.post('/companion/api/autostart', { preHandler: guard }, async (req, reply) => {
      const enabled = !!(req.body as { enabled?: boolean } | undefined)?.enabled;
      if (enabled && this.opts.temporary) return reply.code(400).send({ ok: false, error: TEMPORARY });
      try {
        setAutostart(enabled, this.configDir, this.env);
        return { ok: true, autostart: autostartEnabled(this.configDir, this.env) };
      } catch (err) {
        return reply.code(500).send({ ok: false, error: (err as Error).message });
      }
    });
    app.get('/companion/api/word', { preHandler: guard }, async () => this.wordStatus());
    app.post('/companion/api/word', { preHandler: guard }, async (req, reply) => {
      const { action } = (req.body ?? {}) as { action?: unknown };
      if (action !== 'add' && action !== 'remove') return reply.code(400).send({ ok: false, error: 'Ungültige Anfrage.' });
      if (action === 'add' && this.opts.temporary) return reply.code(400).send({ ok: false, error: TEMPORARY });
      try {
        await (action === 'add' ? this.addToWord() : this.removeFromWord());
      } catch (err) {
        const known = err instanceof ClientError;
        return reply
          .code(known ? err.statusCode : 500)
          .send({ ok: false, error: known ? err.message : `Unerwarteter Fehler: ${(err as Error).message}`, status: await this.wordStatus() });
      }
      const status = await this.wordStatus();
      if (action === 'add' && status.state !== 'ready') return reply.code(400).send({ ok: false, error: status.message, status });
      return { ok: true, status };
    });
    this.panelRoutes(app);
    app.post('/companion/api/quit', { preHandler: guard }, async () => {
      setTimeout(() => this.opts.onQuit?.(), 100);
      return { ok: true };
    });
    app.get('/companion/api/clients', { preHandler: guard }, async () => clientsStatus(this.clientsContext()));
    app.post('/companion/api/clients', { preHandler: guard }, async (req, reply) => {
      const { client, action } = (req.body ?? {}) as { client?: unknown; action?: unknown };
      if (!isClientId(client) || (action !== 'add' && action !== 'remove')) return reply.code(400).send({ ok: false, error: 'Ungültige Anfrage.' });
      if (action === 'add' && this.opts.temporary) return reply.code(400).send({ ok: false, error: TEMPORARY });
      const run = this.clientsQueue.then(() => clientAction(this.clientsContext(), client, action));
      this.clientsQueue = run.catch(() => {});
      try {
        return { ok: true, status: await run };
      } catch (err) {
        const known = err instanceof ClientError;
        return reply.code(known ? err.statusCode : 500).send({ ok: false, error: known ? err.message : `Unerwarteter Fehler: ${(err as Error).message}` });
      }
    });
  }

  /** The panel for Word: the plugin's files, and the address and access key of this server for it. */
  private panelRoutes(app: FastifyInstance): void {
    // Opening the panel loads dozens of files; they come from memory.
    const unlimited = { config: { rateLimit: false } };

    app.get('/word/local-config.js', unlimited, async (req, reply) => {
      reply.header('cache-control', 'no-store').header('cross-origin-resource-policy', 'same-origin').header('x-content-type-options', 'nosniff');
      if (!this.fromPanel(req)) return reply.code(403).send({ error: 'forbidden' });
      this.word.opened();
      return reply.type(TYPES.js).send(localConfigScript({ proxyUrl: wordUrl(this.settings), token: this.settings.token }));
    });

    app.get('/word/*', unlimited, async (req, reply) => {
      // Only names from the list of files are answered: a path cannot lead anywhere else.
      const file = this.pluginFiles().get((req.params as { '*': string })['*']);
      if (!file) return reply.code(404).send({ error: 'not_found' });
      const ext = /\.(\w+)$/.exec((req.params as { '*': string })['*'])?.[1].toLowerCase() ?? '';
      return reply
        .header('cache-control', 'no-cache')
        .header('x-content-type-options', 'nosniff')
        .type(TYPES[ext] ?? 'application/octet-stream')
        .send(file);
    });
  }

  /**
   * Whether the panel's own page asks. Every website can load a script from this address and would then have the access
   * key; the browser tells who asks, and a page cannot change that. (Programs on this computer can send any header; they
   * could also read the key in the settings file.) Without the header (old browsers): the address of the asking page.
   */
  private fromPanel(req: FastifyRequest): boolean {
    if (!(req.raw.socket as TLSSocket).encrypted) return false;
    const site = req.headers['sec-fetch-site'];
    if (site !== undefined) return site === 'same-origin';
    return !!req.headers.referer?.startsWith(`${wordUrl(this.settings)}/`);
  }

  logFile(): string {
    return path.join(this.configDir, 'companion.log');
  }
}
