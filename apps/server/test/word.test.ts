/**
 * The panel in Microsoft Word: certificate, manifest, registration on Windows and macOS (faked: the commands are
 * recorded and never run), the https server and who may read the access key.
 */
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import WebSocket from 'ws';
import { CA_NAME, createCertificate } from '../src/companion/certificate.js';
import { realProbe, type Runner, type RunResult } from '../src/companion/clients.js';
import { Companion, type CompanionOptions } from '../src/companion/companion.js';
import { nextFreePort } from '../src/companion/secure-server.js';
import { loadSettings, serverConfig, wordUrl } from '../src/companion/settings-store.js';
import { ADDIN_ID, wordManifest } from '../src/companion/word.js';
import { VERSION } from '../src/version.js';

const DAY = 24 * 60 * 60 * 1000;
const SECRET = 'word-secret-0123456789abcdef';
const MANIFEST = `${ADDIN_ID}.manifest.xml`;

const FILES = new Map([
  ['config.json', Buffer.from(JSON.stringify({ version: '9.9.9' }))],
  ['word.html', Buffer.from('<!doctype html><title>Panel</title>')],
  ['js/app.js', Buffer.from('// app')],
  ['vendor/pdf.min.mjs', Buffer.from('export {}')],
  ['css/panel.css', Buffer.from('body{}')],
  ['resources/img/word-32.png', Buffer.from([0x89, 0x50, 0x4e, 0x47])],
  ['local-config.js', Buffer.from('window.WORKSHEET_LOCAL = null;')],
]);

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'wa-word-'));
}

function occupy(port: number, host = '127.0.0.1'): Promise<net.Server> {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen({ port, host, exclusive: true }, () => resolve(s));
  });
}

async function freePort(): Promise<number> {
  const s = await occupy(0);
  const { port } = s.address() as net.AddressInfo;
  await new Promise((r) => s.close(r));
  return port;
}

/** Whether a program listens on this port. */
function answers(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const s = net.connect(port, '127.0.0.1', () => {
      s.destroy();
      resolve(true);
    });
    s.on('error', () => resolve(false));
  });
}

const sha1 = (pem: string) => new crypto.X509Certificate(pem).fingerprint.replaceAll(':', '');

// ------------------------------------------------------------------------------------------------ fake systems

const ok = (stdout = ''): RunResult => ({ code: 0, stdout, stderr: '' });
const failed = (stderr: string, code = 1): RunResult => ({ code, stdout: '', stderr });

interface Computer {
  platform: NodeJS.Platform;
  home: string;
  run: Runner;
  /** Commands since the last call. */
  commands(): string[][];
  /** What the person answers to the system's questions. */
  answer: 'yes' | 'no';
  /** Trusted certificates: SHA-1 -> PEM. */
  trusted: Map<string, string>;
}

class Windows implements Computer {
  platform = 'win32' as const;
  home = tmp();
  answer: 'yes' | 'no' = 'yes';
  trusted = new Map<string, string>();
  word = true;
  addin: string | null = null;
  private log: string[][] = [];

  commands() {
    return this.log.splice(0);
  }

  run: Runner = async (file, args) => {
    this.log.push([path.win32.basename(file), ...args]);
    assert.ok(file.startsWith('C:\\Windows\\System32\\'), 'commands are started by their full path');
    if (file.endsWith('reg.exe')) return this.reg(args);
    const [, action, , what] = args;
    const cancelled = failed('CertUtil: 0x800704c7 (WIN32: 1223 ERROR_CANCELLED)', 2147943623);
    if (action === '-addstore') {
      if (this.answer === 'no') return cancelled;
      const pem = fs.readFileSync(what, 'utf8');
      this.trusted.set(sha1(pem), pem);
      return ok();
    }
    const found = [...this.trusted.keys()].filter((h) => h === what || what === CA_NAME);
    if (!found.length) return failed('CertUtil: -store: 0x80090011 (-2146885615 CRYPT_E_NOT_FOUND)', 2148073489);
    if (action === '-delstore') {
      if (this.answer === 'no') return cancelled;
      found.forEach((h) => this.trusted.delete(h));
      return ok();
    }
    return ok(found.map((h, i) => `================ Zertifikat ${i} ================\r\nSeriennummer: 5f0011223344556677889900aabbccdd\r\nAussteller: CN=${CA_NAME}\r\nZertifikathash(sha1): ${h.toLowerCase()}\r\n`).join(''));
  };

  private reg([action, key, , name, , , , data]: string[]): RunResult {
    if (key.endsWith('Winword.exe')) {
      return this.word && key.startsWith('HKLM') ? ok(`\r\n${key}\r\n    (Standard)    REG_SZ    C:\\Program Files\\Microsoft Office\\Root\\Office16\\WINWORD.EXE\r\n\r\n`) : failed('nicht gefunden');
    }
    if (action === 'add') this.addin = data;
    if (action === 'query') return this.addin === null ? failed('nicht gefunden') : ok(`\r\n${key}\r\n    ${name}    REG_SZ    ${this.addin}\r\n\r\n`);
    if (action === 'delete' && name === ADDIN_ID) this.addin = null;
    return ok();
  }
}

class Mac implements Computer {
  platform = 'darwin' as const;
  home = tmp();
  answer: 'yes' | 'no' = 'yes';
  trusted = new Map<string, string>();
  keychain = new Set<string>();
  container = path.join(this.home, 'Library/Containers/com.microsoft.Word');
  folder = path.join(this.container, 'Data/Documents/wef');
  login = path.join(this.home, 'Library/Keychains/login.keychain-db');
  private log: string[][] = [];

  constructor() {
    fs.mkdirSync(path.join(this.container, 'Data/Documents'), { recursive: true });
  }

  commands() {
    return this.log.splice(0);
  }

  run: Runner = async (file, args) => {
    assert.equal(file, '/usr/bin/security');
    this.log.push(args);
    if (args[0] === 'add-trusted-cert') {
      const pem = fs.readFileSync(args.at(-1)!, 'utf8');
      this.keychain.add(sha1(pem));
      if (this.answer === 'no') return failed('SecTrustSettingsSetTrustSettings: The authorization was canceled by the user.');
      this.trusted.set(sha1(pem), pem);
      return ok();
    }
    if (args[0] === 'verify-cert') {
      const leaf = new crypto.X509Certificate(fs.readFileSync(args[2], 'utf8'));
      return [...this.trusted.values()].some((ca) => leaf.verify(new crypto.X509Certificate(ca).publicKey)) ? ok('...certificate verification successful.') : failed('Cert Verify Result: CSSMERR_TP_NOT_TRUSTED');
    }
    if (args[0] === 'find-certificate') {
      return this.keychain.size ? ok([...this.keychain].map((h) => `SHA-256 hash: ${'AB'.repeat(32)}\nSHA-1 hash: ${h}\nkeychain: "${this.login}"\n`).join('')) : failed('SecKeychainSearchCopyNext: The specified item could not be found in the keychain.', 44);
    }
    assert.equal(args[0], 'delete-certificate');
    if (args.includes('-t') && this.answer === 'no') return failed('canceled');
    this.trusted.delete(args[2]);
    return this.keychain.delete(args[2]) ? ok() : failed('not found');
  };
}

interface Setup {
  companion: Companion;
  configDir: string;
  api(body?: unknown, headers?: Record<string, string>): Promise<{ http: number; body: any }>;
  /** The configured port of the panel. */
  port(): number;
}

async function start(t: TestContext, pc: Computer, more: Partial<CompanionOptions> = {}, now?: () => Date): Promise<Setup> {
  const configDir = more.configDir ?? path.join(pc.home, 'config');
  if (!fs.existsSync(configDir)) {
    const { settings } = loadSettings(configDir);
    // not 8788: something else may run there on the developer's computer
    fs.writeFileSync(path.join(configDir, 'config.json'), JSON.stringify({ ...settings, port: await freePort(), wordPort: await freePort() }));
  }
  const companion = new Companion({
    configDir,
    env: { platform: pc.platform, home: pc.home, env: {} },
    logLevel: 'silent',
    secret: SECRET,
    word: { run: pc.run, probe: realProbe, now },
    ...more,
  });
  (companion as unknown as { files: Map<string, Buffer> }).files = FILES;
  await companion.start();
  await settled(companion);
  t.after(() => companion.stop());
  return {
    companion,
    configDir,
    port: () => companion.settings.wordPort!,
    // no fetch: it would keep connections to a server that is started again on the same port
    api: (body, headers = {}) =>
      new Promise((resolve, reject) => {
        http
          .request(
            `${companion.url}/companion/api/word`,
            { method: body ? 'POST' : 'GET', agent: false, headers: { 'x-companion-secret': SECRET, ...(body ? { 'content-type': 'application/json' } : {}), ...headers } },
            (res) => {
              let text = '';
              res.setEncoding('utf8').on('data', (d) => (text += d));
              res.on('end', () => resolve({ http: res.statusCode!, body: JSON.parse(text) }));
            },
          )
          .on('error', reject)
          .end(body && JSON.stringify(body));
      }),
  };
}

/** What runs in the background after a start is done. */
async function settled(companion: Companion): Promise<void> {
  await (companion as unknown as { wordQueue: Promise<unknown> }).wordQueue;
}

interface Answer {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

/** A request to the panel's address that only trusts the certificate this computer was told to trust. */
function get(s: Setup, url: string, headers: Record<string, string> = {}, host = '127.0.0.1'): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const ca = fs.readFileSync(path.join(s.configDir, 'word', 'ca.crt'), 'utf8');
    https
      .get({ host, port: s.port(), path: url, ca, servername: 'localhost', agent: false, headers: { host: `localhost:${s.port()}`, ...headers } }, (res) => {
        let body = '';
        res.setEncoding('utf8').on('data', (d) => (body += d));
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, body }));
      })
      .on('error', reject);
  });
}

/** What an open panel does: connect and say hello. */
function openPanel(s: Setup, origin: string, url = '/v1/bridge'): Promise<{ ws: WebSocket; outcome: string }> {
  return new Promise((resolve) => {
    const ca = fs.readFileSync(path.join(s.configDir, 'word', 'ca.crt'));
    const ws = new WebSocket(`wss://localhost:${s.port()}${url}`, { ca, origin });
    ws.on('open', () => ws.send(JSON.stringify({ type: 'hello', token: s.companion.settings.token, document: { title: 'Bruchrechnen.docx' }, client: { version: VERSION } })));
    ws.on('message', (d) => resolve({ ws, outcome: JSON.parse(String(d)).type }));
    ws.on('close', (code) => resolve({ ws, outcome: String(code) }));
    ws.on('error', (err) => resolve({ ws, outcome: err.message }));
  });
}

const hasIpv6 = Object.values(os.networkInterfaces()).some((list) => list?.some((a) => a.address === '::1'));

// ------------------------------------------------------------------------------------------------- certificate

test('certificate: what Windows and macOS ask of a certificate for localhost', () => {
  const now = new Date('2026-12-28T10:20:30.400Z');
  const c = createCertificate(now);
  const ca = new crypto.X509Certificate(c.ca);
  const leaf = new crypto.X509Certificate(c.cert);
  assert.equal(ca.subject, `CN=${CA_NAME}`);
  assert.equal(ca.ca, true);
  assert.ok(ca.verify(ca.publicKey));
  assert.equal(leaf.subject, 'CN=localhost');
  assert.equal(leaf.issuer, ca.subject);
  assert.equal(leaf.ca, false);
  assert.equal(leaf.subjectAltName, 'DNS:localhost');
  assert.deepEqual(leaf.keyUsage, ['1.3.6.1.5.5.7.3.1'], 'extended key usage: servers only');
  assert.ok(leaf.verify(ca.publicKey));
  assert.ok(leaf.checkIssued(ca), 'the key identifiers belong together');
  assert.ok(leaf.checkPrivateKey(crypto.createPrivateKey(c.key)));
  assert.equal(leaf.checkHost('localhost'), 'localhost');
  assert.equal(leaf.checkHost('example.org'), undefined);
  for (const x of [ca, leaf]) {
    assert.equal(x.publicKey.asymmetricKeyDetails!.modulusLength, 2048);
    assert.equal(new Date(x.validFrom).toISOString(), '2026-12-27T10:20:30.000Z');
    assert.equal(new Date(x.validTo).getTime(), c.validTo.getTime());
    assert.ok(c.validTo.getTime() - new Date(x.validFrom).getTime() < 825 * DAY);
    assert.match(x.serialNumber, /^[4-7][0-9A-F]{31}$/, '16 bytes, positive');
  }
  assert.notEqual(ca.serialNumber, leaf.serialNumber);
  assert.deepEqual(Object.keys(c).sort(), ['ca', 'cert', 'key', 'validTo'], 'the key of the authority is not handed out');
  // years from 2050 on are written in another format
  const later = createCertificate(new Date('2049-01-01T00:00:00Z'));
  assert.equal(new Date(new crypto.X509Certificate(later.cert).validTo).toISOString(), later.validTo.toISOString());
  assert.ok(later.validTo.getUTCFullYear() >= 2050);
});

test('certificate: a TLS connection accepts it for localhost and nothing else', async () => {
  const c = createCertificate();
  const server = tls.createServer({ key: c.key, cert: c.cert }, (s) => s.end('hello')).on('tlsClientError', () => {});
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as net.AddressInfo;
  const connect = (opts: tls.ConnectionOptions) =>
    new Promise<string>((resolve) => {
      const s = tls.connect({ host: '127.0.0.1', port, ...opts }, () => {
        s.destroy();
        resolve(s.authorized ? 'ok' : 'not authorized');
      });
      s.on('error', (err: NodeJS.ErrnoException) => resolve(err.code ?? err.message));
    });
  try {
    assert.equal(await connect({ ca: c.ca, servername: 'localhost' }), 'ok');
    assert.equal(await connect({ ca: c.ca, servername: 'example.org' }), 'ERR_TLS_CERT_ALTNAME_INVALID');
    assert.equal(await connect({ servername: 'localhost' }), 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'unknown to a computer that does not trust it');
    assert.notEqual(await connect({ ca: createCertificate().ca, servername: 'localhost' }), 'ok', 'an earlier certificate of the same name does not help');
  } finally {
    server.close();
  }
});

test('certificate: openssl agrees', (t) => {
  try {
    execFileSync('openssl', ['version'], { stdio: 'ignore' });
  } catch {
    return t.skip('openssl is not installed');
  }
  const dir = tmp();
  const c = createCertificate();
  fs.writeFileSync(path.join(dir, 'ca.crt'), c.ca);
  fs.writeFileSync(path.join(dir, 'leaf.crt'), c.cert);
  const verify = (...args: string[]) => execFileSync('openssl', ['verify', '-x509_strict', '-CAfile', path.join(dir, 'ca.crt'), ...args, path.join(dir, 'leaf.crt')], { encoding: 'utf8', stdio: 'pipe' });
  assert.match(verify('-purpose', 'sslserver', '-verify_hostname', 'localhost'), /leaf\.crt: OK/);
  assert.throws(() => verify('-purpose', 'sslclient'));
  assert.throws(() => verify('-purpose', 'sslserver', '-verify_hostname', 'example.org'));
  const text = execFileSync('openssl', ['x509', '-in', path.join(dir, 'ca.crt'), '-noout', '-text'], { encoding: 'utf8' });
  assert.match(text, /Basic Constraints: critical\s+CA:TRUE, pathlen:0/);
  assert.match(text, /Key Usage: critical\s+Certificate Sign, CRL Sign/);
  assert.match(text, /Signature Algorithm: sha256WithRSAEncryption/);
});

// --------------------------------------------------------------------------------------------------- manifest

/** Throws unless every element is closed in the right order; returns the names of the elements. */
function elements(xml: string): string[] {
  const names: string[] = [];
  const open: string[] = [];
  const rest = xml.replace(/^<\?xml [^>]*\?>/, '').replace(/<(\/?)([\w:]+)((?:\s+[\w:]+="[^"<&]*(?:&(?:amp|lt|gt|quot|apos);[^"<&]*)*")*)\s*(\/?)>/g, (_all, close: string, name: string, _attrs, empty: string) => {
    if (close) assert.equal(open.pop(), name);
    else {
      names.push(name);
      if (!empty) open.push(name);
    }
    return '';
  });
  assert.deepEqual(open, []);
  assert.doesNotMatch(rest, /[<>&]/);
  return names;
}

test('manifest: well-formed, one version per release, every address at the right port', () => {
  const xml = wordManifest({ url: 'https://localhost:8791', version: '0.12.3' });
  const names = elements(xml);
  // Word refuses another order
  assert.deepEqual(names.slice(0, 5), ['OfficeApp', 'Id', 'Version', 'ProviderName', 'DefaultLocale']);
  assert.deepEqual(
    names.filter((n) => /^(DisplayName|Description|IconUrl|HighResolutionIconUrl|SupportUrl|Hosts|Requirements|DefaultSettings|Permissions|VersionOverrides)$/.test(n)).slice(0, 10),
    ['DisplayName', 'Description', 'IconUrl', 'HighResolutionIconUrl', 'SupportUrl', 'Hosts', 'Requirements', 'DefaultSettings', 'Permissions', 'VersionOverrides'],
  );
  assert.match(xml, new RegExp(`<Id>${ADDIN_ID}</Id>\\s*<Version>1\\.0\\.12\\.3</Version>`));
  assert.match(xml, /<DefaultLocale>en-US<\/DefaultLocale>\s*<DisplayName DefaultValue="Worksheet Assistant"><Override Locale="de-DE" Value="Arbeitsblatt-Assistent"\/>/);
  assert.match(xml, /<Set Name="WordApi" MinVersion="1\.3"\/>/);
  assert.match(xml, /<SourceLocation DefaultValue="https:\/\/localhost:8791\/word\/word\.html"\/>/);
  const local = [...xml.matchAll(/https:\/\/localhost[^"]*/g)].map((m) => m[0]);
  assert.deepEqual([...new Set(local)].sort(), [
    'https://localhost:8791/word/resources/img/word-16.png',
    'https://localhost:8791/word/resources/img/word-32.png',
    'https://localhost:8791/word/resources/img/word-64.png',
    'https://localhost:8791/word/resources/img/word-80.png',
    'https://localhost:8791/word/word.html',
  ]);
  // everything that is referred to exists, and nothing is longer than Word allows
  const ids = [...xml.matchAll(/<bt:\w+ id="([^"]+)"/g)].map((m) => m[1]);
  for (const [, id] of xml.matchAll(/resid="([^"]+)"/g)) assert.ok(ids.includes(id) && id.length <= 32, id);
  for (const [, v] of xml.matchAll(/<bt:String [^>]*DefaultValue="([^"]+)"/g)) assert.ok(v.length <= 125);
  assert.match(wordManifest({ url: 'https://localhost:1', version: '1.2.3-beta.4' }), /<Version>1\.1\.2\.3</);
});

test('manifest: the icons it names have the right size', () => {
  const dir = path.resolve(import.meta.dirname, '../../../plugin/src/resources/img');
  for (const size of [16, 32, 64, 80]) {
    const png = fs.readFileSync(path.join(dir, `word-${size}.png`));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size]);
  }
});

test('settings: the port for Word', async () => {
  const dir = tmp();
  const { settings } = loadSettings(dir);
  assert.equal(wordUrl(settings), 'https://localhost:8788');
  assert.ok(!serverConfig(settings).corsOrigins.some((o) => o.startsWith('https:')), 'no additional origin before Word is set up');
  for (const wordPort of [0, 80, 70000, '9000', null]) {
    fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ ...settings, wordPort }));
    assert.equal(wordUrl(loadSettings(dir).settings), 'https://localhost:8788');
  }
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ ...settings, wordPort: 9001 }));
  assert.ok(serverConfig(loadSettings(dir).settings).corsOrigins.includes('https://localhost:9001'));

  const busy = await occupy(0);
  try {
    const { port } = busy.address() as net.AddressInfo;
    assert.ok((await nextFreePort(port)) > port);
  } finally {
    busy.close();
  }
});

// ----------------------------------------------------------------------------------------------- setting it up

test('Windows: trust, register, repair, remove', async (t) => {
  const pc = new Windows();
  const s = await start(t, pc);
  const dir = path.join(s.configDir, 'word');
  const manifest = path.join(dir, MANIFEST);
  const ca = path.join(dir, 'ca.crt');
  assert.deepEqual(pc.commands(), [], 'nothing runs on its own');
  const off = { supported: true, installed: true, state: 'off', problem: '', message: '', url: `https://localhost:${s.port()}`, manifest_file: '', manifest_folder: '' };
  assert.deepEqual((await s.api()).body, off);
  const word = ['reg.exe', 'query', 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\Winword.exe', '/ve'];
  assert.deepEqual(pc.commands(), [word]);
  assert.equal(await answers(s.port()), false, 'no certificate, no https server');

  const added = await s.api({ action: 'add' });
  assert.equal(added.http, 200);
  const ready = { ...off, state: 'ready', manifest_file: manifest };
  assert.deepEqual(added.body, { ok: true, status: ready });
  const hash = sha1(fs.readFileSync(ca, 'utf8'));
  const developer = 'HKCU\\Software\\Microsoft\\Office\\16.0\\WEF\\Developer';
  const isTrusted = ['certutil.exe', '-user', '-store', 'Root', hash];
  const isRegistered = ['reg.exe', 'query', developer, '/v', ADDIN_ID];
  assert.deepEqual(pc.commands(), [
    word,
    ['certutil.exe', '-user', '-addstore', 'Root', path.join(dir, 'ca-new.crt')],
    ['reg.exe', 'add', developer, '/v', ADDIN_ID, '/t', 'REG_SZ', '/d', manifest, '/f'],
    ['certutil.exe', '-user', '-store', 'Root', CA_NAME],
    // the status afterwards
    word,
    isTrusted,
    isRegistered,
  ]);
  assert.equal(pc.addin, manifest);
  assert.equal(fs.readFileSync(manifest, 'utf8'), wordManifest({ url: ready.url, version: VERSION }));
  assert.deepEqual(fs.readdirSync(dir).sort(), [MANIFEST, 'ca.crt', 'localhost.crt', 'localhost.key'].sort());
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(dir).mode & 0o777, 0o700);
    assert.equal(fs.statSync(path.join(dir, 'localhost.key')).mode & 0o777, 0o600);
  }
  assert.equal((await get(s, '/word/word.html')).status, 200);

  // once more: nothing to ask
  assert.equal((await s.api({ action: 'add' })).body.ok, true);
  assert.ok(!pc.commands().some((c) => c.includes('-addstore') || c.includes('-delstore')));

  // somebody deleted the certificate, or took the add-in out of Word
  pc.trusted.clear();
  let status = (await s.api()).body;
  assert.deepEqual([status.state, status.problem], ['repair', 'certificate']);
  assert.equal((await s.api({ action: 'add' })).body.ok, true);
  assert.deepEqual([...pc.trusted.keys()], [hash], 'the same certificate again');
  pc.addin = null;
  status = (await s.api()).body;
  assert.deepEqual([status.state, status.problem], ['repair', 'manifest']);
  assert.match(status.message, /nicht mehr in Word eingetragen/);
  assert.equal((await s.api({ action: 'add' })).body.status.state, 'ready');
  // damaged files
  fs.writeFileSync(path.join(dir, 'localhost.key'), createCertificate().key);
  status = (await s.api()).body;
  assert.deepEqual([status.state, status.problem], ['repair', 'certificate']);
  assert.equal((await s.api({ action: 'add' })).body.status.state, 'ready');
  assert.equal(pc.trusted.size, 1);
  assert.ok(!pc.trusted.has(hash), 'the old certificate is not trusted any more');
  pc.commands();

  const current = [...pc.trusted.keys()][0];
  const removed = await s.api({ action: 'remove' });
  assert.deepEqual(removed.body, { ok: true, status: off });
  assert.deepEqual(pc.commands(), [
    ['reg.exe', 'delete', developer, '/v', ADDIN_ID, '/f'],
    ['reg.exe', 'delete', `${developer}\\${ADDIN_ID}`, '/f'],
    ['certutil.exe', '-user', '-store', 'Root', CA_NAME],
    ['certutil.exe', '-user', '-delstore', 'Root', current],
    word,
  ]);
  assert.equal(fs.existsSync(dir), false);
  assert.deepEqual([pc.addin, pc.trusted.size], [null, 0]);
  assert.equal(await answers(s.port()), false, 'the address is closed');
});

test('macOS: trust, register, remove', async (t) => {
  const pc = new Mac();
  const s = await start(t, pc);
  const dir = path.join(s.configDir, 'word');
  assert.deepEqual((await s.api()).body, {
    supported: true,
    installed: true,
    state: 'off',
    problem: '',
    message: '',
    url: `https://localhost:${s.port()}`,
    manifest_file: '',
    manifest_folder: pc.folder,
  });
  assert.deepEqual(pc.commands(), []);
  const added = await s.api({ action: 'add' });
  assert.equal(added.body.status.state, 'ready', JSON.stringify(added.body));
  const hash = sha1(fs.readFileSync(path.join(dir, 'ca.crt'), 'utf8'));
  assert.deepEqual(pc.commands(), [
    ['add-trusted-cert', '-r', 'trustRoot', '-p', 'ssl', '-k', pc.login, path.join(dir, 'ca-new.crt')],
    ['find-certificate', '-a', '-c', CA_NAME, '-Z', pc.login],
    ['verify-cert', '-c', path.join(dir, 'localhost.crt'), '-p', 'ssl', '-n', 'localhost', '-L'],
  ]);
  assert.deepEqual(fs.readdirSync(pc.folder), [MANIFEST]);
  assert.equal(fs.readFileSync(path.join(pc.folder, MANIFEST), 'utf8'), wordManifest({ url: added.body.status.url, version: VERSION }));
  assert.equal((await get(s, '/word/word.html')).status, 200);

  assert.equal((await s.api({ action: 'remove' })).body.status.state, 'off');
  assert.deepEqual(pc.commands(), [
    ['find-certificate', '-a', '-c', CA_NAME, '-Z', pc.login],
    ['delete-certificate', '-Z', hash, '-t', pc.login],
  ]);
  assert.deepEqual(fs.readdirSync(pc.folder), []);
  assert.equal(fs.existsSync(dir), false);
  assert.equal(pc.keychain.size, 0);

  // Word was never started: its folder is not made in its place
  fs.rmSync(pc.container, { recursive: true });
  fs.mkdirSync(path.join(pc.home, 'Applications/Microsoft Word.app'), { recursive: true });
  const early = await s.api({ action: 'add' });
  assert.equal(early.http, 400);
  assert.match(early.body.error, /Starte Microsoft Word einmal/);
  assert.equal(fs.existsSync(pc.container), false);
  assert.deepEqual(pc.commands(), []);
});

test('macOS refuses the folder of Word: how to go on by hand', { skip: process.getuid?.() === 0 && 'root may write everywhere' }, async (t) => {
  const pc = new Mac();
  const s = await start(t, pc);
  const documents = path.dirname(pc.folder);
  fs.chmodSync(documents, 0o500);
  t.after(() => fs.chmodSync(documents, 0o700));
  const r = await s.api({ action: 'add' });
  assert.equal(r.http, 400);
  assert.equal(r.body.ok, false);
  assert.match(r.body.error, /Datenschutz & Sicherheit/);
  const status = (await s.api()).body;
  assert.deepEqual([status.state, status.problem, status.message], ['repair', 'manifest', r.body.error]);
  assert.equal(status.manifest_folder, pc.folder);
  assert.ok(fs.existsSync(status.manifest_file));
  // copied by hand: this app cannot see it, but the panel opens
  const panel = await get(s, '/word/local-config.js', { 'sec-fetch-site': 'same-origin' });
  assert.equal(panel.status, 200);
  assert.deepEqual([(await s.api()).body.state, (await s.api()).body.message], ['ready', '']);
});

for (const [name, make] of [['Windows', () => new Windows()], ['macOS', () => new Mac()]] as const) {
  test(`${name}: "No" to the question about the certificate leaves nothing behind`, async (t) => {
    const pc: Computer = make();
    pc.answer = 'no';
    const s = await start(t, pc);
    const r = await s.api({ action: 'add' });
    assert.equal(r.http, 400);
    assert.equal(r.body.ok, false);
    assert.match(r.body.error, /^Die Sicherheitsfrage wurde abgelehnt\./);
    assert.deepEqual([r.body.status.state, r.body.status.problem, r.body.status.message], ['off', 'certificate', r.body.error]);
    assert.equal(fs.existsSync(path.join(s.configDir, 'word')), false);
    if (pc instanceof Windows) assert.equal(pc.addin, null);
    if (pc instanceof Mac) assert.deepEqual([pc.keychain.size, fs.existsSync(pc.folder)], [0, false]);
    pc.answer = 'yes';
    const again = await s.api({ action: 'add' });
    assert.deepEqual([again.body.status.state, again.body.status.problem, again.body.status.message], ['ready', '', '']);
    // "No" to deleting it: Word is set back all the same, and the message says what stayed
    pc.answer = 'no';
    const removed = await s.api({ action: 'remove' });
    assert.equal(removed.body.ok, true);
    assert.equal(removed.body.status.state, 'off');
    assert.match(removed.body.status.message, /noch auf diesem Computer/);
    // the next set-up tidies up
    pc.answer = 'yes';
    assert.equal((await s.api({ action: 'add' })).body.ok, true);
    assert.equal(pc.trusted.size, 1);
  });

  test(`${name}: renewing the certificate`, async (t) => {
    const pc: Computer = make();
    let now = new Date();
    const s = await start(t, pc, {}, () => now);
    assert.equal((await s.api({ action: 'add' })).body.ok, true);
    const [first] = pc.trusted.keys();
    now = new Date(Date.now() + 790 * DAY);
    assert.equal((await s.api()).body.state, 'ready');
    now = new Date(Date.now() + 800 * DAY);
    let status = (await s.api()).body;
    assert.deepEqual([status.state, status.problem], ['repair', 'expired']);
    assert.match(status.message, /läuft am \d+\. \S+ \d{4} ab\./);
    // "No": the old one stays in use
    pc.answer = 'no';
    assert.match((await s.api({ action: 'add' })).body.error, /abgelehnt/);
    status = (await s.api()).body;
    assert.deepEqual([status.state, status.problem], ['repair', 'expired']);
    assert.ok(pc.trusted.has(first));
    assert.equal(sha1(fs.readFileSync(path.join(s.configDir, 'word', 'ca.crt'), 'utf8')), first);
    now = new Date(Date.now() + 900 * DAY);
    pc.answer = 'yes';
    assert.equal((await s.api({ action: 'add' })).body.status.state, 'ready');
    assert.equal(pc.trusted.size, 1);
    assert.ok(!pc.trusted.has(first));
    // the server already uses the new one (valid in the future only: checked by hand)
    const served = await new Promise<string>((resolve, reject) => {
      const c = tls.connect({ host: '127.0.0.1', port: s.port(), servername: 'localhost', rejectUnauthorized: false }, () => {
        resolve(c.getPeerCertificate().fingerprint);
        c.destroy();
      });
      c.on('error', reject);
    });
    assert.equal(served, new crypto.X509Certificate(fs.readFileSync(path.join(s.configDir, 'word', 'localhost.crt'))).fingerprint);
  });
}

test('the question stays unanswered, or the administration forbids it: a message for people', async (t) => {
  const pc = new Windows();
  let answer: RunResult = { code: null, stdout: '', stderr: '', error: 'keine Antwort nach 180 s' };
  const s = await start(t, pc, { word: { run: pc.run, ask: async () => answer } });
  assert.match((await s.api({ action: 'add' })).body.error, /^Die Sicherheitsfrage wurde nicht beantwortet\./);
  answer = failed('CertUtil: -addstore: 0x80070005 (WIN32: 5 ERROR_ACCESS_DENIED)', 2147942405);
  assert.match((await s.api({ action: 'add' })).body.error, /konnte nicht eingerichtet werden \(CertUtil.*0x80070005.*verwalteten Computern/);
  assert.equal(fs.existsSync(path.join(s.configDir, 'word')), false);
});

test('without Word, and on Linux: nothing happens', async (t) => {
  const pc = new Windows();
  pc.word = false;
  const s = await start(t, pc);
  assert.equal((await s.api()).body.installed, false);
  const r = await s.api({ action: 'add' });
  assert.deepEqual([r.http, r.body.error], [400, 'Microsoft Word wurde auf diesem Computer nicht gefunden.']);
  assert.ok(pc.commands().every((c) => c[0] === 'reg.exe' && c[1] === 'query'));

  const linux = await start(t, { platform: 'linux', home: tmp(), run: async () => assert.fail('no commands'), commands: () => [], answer: 'yes', trusted: new Map() });
  assert.deepEqual((await linux.api()).body, { supported: false, installed: false, state: 'off', problem: '', message: '', url: `https://localhost:${linux.port()}`, manifest_file: '', manifest_folder: '' });
  assert.equal((await linux.api({ action: 'add' })).http, 400);
  assert.equal((await linux.api({ action: 'remove' })).body.ok, true);
  assert.equal(await linux.companion.removeFromWord(), false);
  assert.equal(fs.existsSync(path.join(linux.configDir, 'word')), false);
});

test('API: only for the app, and not from the disk image', async (t) => {
  const pc = new Mac();
  const s = await start(t, pc, { temporary: true });
  assert.equal((await s.api(undefined, { 'x-companion-secret': 'wrong' })).http, 403);
  assert.equal((await s.api({ action: 'add' }, { origin: 'https://evil.example' })).http, 403);
  assert.equal((await s.api({ action: 'add' }, { origin: `https://localhost:${s.port()}` })).http, 403, 'nor for the panel');
  assert.equal((await s.api({ action: 'delete' })).http, 400);
  const r = await s.api({ action: 'add' });
  assert.equal(r.http, 400);
  assert.match(r.body.error, /Disk-Image/);
  assert.deepEqual(pc.commands(), []);
});

test('two clicks: one question', async (t) => {
  const pc = new Windows();
  let open = 0;
  const s = await start(t, pc, {
    word: {
      run: pc.run,
      ask: async (file, args) => {
        assert.equal(++open, 1, 'one after the other');
        await new Promise((r) => setTimeout(r, 50));
        open--;
        return pc.run(file, args);
      },
    },
  });
  const both = await Promise.all([s.api({ action: 'add' }), s.api({ action: 'add' })]);
  assert.deepEqual(both.map((r) => r.body.status.state), ['ready', 'ready']);
  assert.equal(pc.commands().filter((c) => c.includes('-addstore')).length, 1);
});

test('new settings while the question is open: first Word, then the restart', async (t) => {
  const pc = new Windows();
  let answer = () => {};
  const asked = new Promise<void>((seen) => {
    pc.run = ((run) => async (file, args) => {
      if (args.includes('-addstore')) {
        seen();
        await new Promise<void>((r) => (answer = r));
      }
      return run(file, args);
    })(pc.run);
  });
  let restarted: boolean | undefined;
  let meanwhile = Promise.resolve('');
  const s = await start(t, pc, {
    // Until the server is completely back, another change is refused instead of waiting for it.
    onListening: () => {
      if (restarted === false) meanwhile = s.companion.addToWord().then(() => 'done', (err: Error) => err.message);
    },
  });
  const adding = s.api({ action: 'add' });
  await asked;
  restarted = false;
  const restart = s.companion.restart().then(() => (restarted = true));
  await new Promise((r) => setTimeout(r, 100));
  assert.equal((await s.api()).http, 200, 'the server still answers');
  assert.equal(restarted, false);
  answer();
  const added = await adding;
  assert.deepEqual([added.http, added.body.status?.state], [200, 'ready']);

  await restart;
  assert.match(await meanwhile, /gleich noch einmal/);
  assert.equal((await get(s, '/word/word.html')).status, 200);
  assert.equal((await s.api({ action: 'add' })).body.status.state, 'ready');
  assert.equal((await s.api({ action: 'remove' })).http, 200);
});

// ------------------------------------------------------------------------------------------ starting the app

test('the next start: same address, new manifest after an update without a question', async (t) => {
  for (const pc of [new Windows(), new Mac()]) {
    const s = await start(t, pc);
    assert.equal((await s.api({ action: 'add' })).body.ok, true);
    const port = s.port();
    await s.companion.restart();
    await settled(s.companion);
    assert.equal((await get(s, '/word/word.html')).status, 200, 'new settings restart the server');
    await s.companion.stop();
    pc.commands();

    // the manifest of an older version, as it lies there after an update
    const own = path.join(s.configDir, 'word', MANIFEST);
    const older = wordManifest({ url: `https://localhost:${port}`, version: '0.0.1' });
    fs.writeFileSync(own, older);
    if (pc instanceof Mac) {
      fs.writeFileSync(path.join(pc.folder, MANIFEST), older);
      fs.writeFileSync(path.join(s.configDir, 'word', 'registered.xml'), older);
    }
    const next = await start(t, pc, { configDir: s.configDir });
    assert.equal(next.port(), port);
    assert.ok(fs.readFileSync(own, 'utf8').includes(`<Version>1.${VERSION}</Version>`));
    if (pc instanceof Mac) assert.ok(fs.readFileSync(path.join(pc.folder, MANIFEST), 'utf8').includes(`<Version>1.${VERSION}</Version>`));
    assert.ok(pc.commands().every((c) => c[1] === 'query'), 'no question, no change of what is trusted');
    if (pc instanceof Mac) {
      // Word's folder is gone: noticed with the next update
      await next.companion.stop();
      fs.rmSync(pc.folder, { recursive: true });
      fs.writeFileSync(path.join(s.configDir, 'word', 'registered.xml'), older);
      const gone = await start(t, pc, { configDir: s.configDir });
      assert.equal((await gone.api()).body.problem, 'manifest');
      assert.equal((await gone.api({ action: 'add' })).body.status.state, 'ready');
      await gone.companion.stop();
      await next.companion.start();
    }
    assert.equal((await next.api()).body.state, 'ready');
    assert.equal((await get(next, '/word/word.html')).status, 200);
    await next.companion.stop();
  }
});

test('Windows, next start: another folder is told to Word, a removed add-in stays out', async (t) => {
  const pc = new Windows();
  const s = await start(t, pc);
  await s.api({ action: 'add' });
  await s.companion.stop();
  pc.addin = 'C:\\Users\\old\\word\\manifest.xml';
  const moved = await start(t, pc, { configDir: s.configDir });
  assert.equal(pc.addin, path.join(s.configDir, 'word', MANIFEST));
  await moved.companion.stop();
  pc.addin = null;
  const out = await start(t, pc, { configDir: s.configDir });
  assert.equal(pc.addin, null);
  assert.equal((await out.api()).body.problem, 'manifest');
});

test('Windows: a user name with umlauts is recognised in the garbled output of reg', async (t) => {
  const pc = new Windows();
  const s = await start(t, pc, {
    configDir: path.join(pc.home, 'Jürgen Müller (1)'),
    word: { run: async (f, a) => ((r) => ({ ...r, stdout: r.stdout.replace(/ü/g, '\ufffd') }))(await pc.run(f, a)) },
  });
  assert.equal((await s.api({ action: 'add' })).body.status.state, 'ready');
  assert.ok(pc.addin!.includes('Jürgen Müller (1)'));
});

test('a busy port only concerns Word', async (t) => {
  const pc = new Windows();
  const s = await start(t, pc);
  await s.api({ action: 'add' });
  const port = s.port();
  await s.companion.stop();
  const other = await occupy(port, hasIpv6 ? '::1' : '127.0.0.1');
  t.after(() => other.close());
  const next = await start(t, pc, { configDir: s.configDir });
  assert.equal((await fetch(`${next.companion.url}/v1/meta`)).status, 200);
  const status = (await next.api()).body;
  assert.deepEqual([status.state, status.problem], ['repair', 'port']);
  assert.match(status.message, new RegExp(`localhost:${port}`));
  const r = await next.api({ action: 'add' });
  assert.deepEqual([r.http, r.body.ok, r.body.error], [400, false, status.message]);
  assert.equal(next.port(), port, 'the address stays');
  // removing and adding again chooses a free one
  await next.api({ action: 'remove' });
  const again = await next.api({ action: 'add' });
  assert.equal(again.body.status.state, 'ready');
  assert.notEqual(next.port(), port);
  assert.equal(JSON.parse(fs.readFileSync(path.join(s.configDir, 'config.json'), 'utf8')).wordPort, next.port());
  assert.ok(fs.readFileSync(again.body.status.manifest_file, 'utf8').includes(`https://localhost:${next.port()}/word/word.html`));
  assert.equal((await get(next, '/word/word.html')).status, 200);
  // the running server knows its new address, and only that
  assert.equal((await openPanel(next, `https://localhost:${next.port()}`)).outcome, 'welcome');
  assert.equal((await openPanel(next, `https://localhost:${port}`)).outcome, '4403');
});

test('the first set-up takes the next free port from 8788 on and keeps it', async (t) => {
  const s = await start(t, new Windows());
  await s.companion.stop();
  const file = path.join(s.configDir, 'config.json');
  const { wordPort: _, ...settings } = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, JSON.stringify(settings));
  const first = await start(t, new Windows(), { configDir: s.configDir });
  assert.equal((await first.api()).body.url, 'https://localhost:8788');
  const { status } = (await first.api({ action: 'add' })).body;
  assert.equal(status.state, 'ready');
  const port = Number(new URL(status.url).port);
  assert.ok(port >= 8788 && port < 8988);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).wordPort, port);
  assert.equal((await openPanel(first, status.url)).outcome, 'welcome');
});

// -------------------------------------------------------------------------------------------------- the server

test('https: the panel, on every address of localhost, and only the panel', async (t) => {
  const s = await start(t, new Windows());
  await s.api({ action: 'add' });
  for (const host of hasIpv6 ? ['127.0.0.1', '::1'] : ['127.0.0.1']) {
    const page = await get(s, '/word/word.html?x=1', {}, host);
    assert.deepEqual([page.status, page.body], [200, '<!doctype html><title>Panel</title>']);
    assert.deepEqual([page.headers['content-type'], page.headers['cache-control'], page.headers['x-content-type-options']], ['text/html; charset=utf-8', 'no-cache', 'nosniff']);
  }
  const type = async (file: string) => (await get(s, `/word/${file}`)).headers['content-type'];
  assert.equal(await type('js/app.js'), 'text/javascript; charset=utf-8');
  assert.equal(await type('vendor/pdf.min.mjs'), 'text/javascript; charset=utf-8'); // browsers refuse modules of another type
  assert.equal(await type('css/panel.css'), 'text/css; charset=utf-8');
  assert.equal(await type('config.json'), 'application/json; charset=utf-8');
  assert.equal(await type('resources/img/word-32.png'), 'image/png');
  fs.writeFileSync(path.join(s.configDir, 'outside.txt'), 'outside');
  for (const p of ['missing.js', '', 'js', 'js/', '../config.json', '..%2fconfig.json', '%2e%2e/%2e%2e/etc/passwd', '..%5cconfig.json', '/etc/passwd', 'js/..%2f..%2foutside.txt', '__proto__', 'constructor', 'config.json%00.png']) {
    const r = await get(s, `/word/${p}`);
    assert.ok([400, 404].includes(r.status), `${p}: ${r.status}`);
  }
  // more requests than the limit for programs that call the server
  const many = await Promise.all(Array.from({ length: 320 }, () => get(s, '/word/js/app.js')));
  assert.ok(many.every((r) => r.status === 200));

  const meta = JSON.parse((await get(s, '/v1/meta')).body);
  assert.equal(meta.mcp.url, `${s.companion.url}/mcp`);
  assert.equal((await get(s, '/v1/info')).status, 401);
  assert.equal((await get(s, '/v1/info', { authorization: `Bearer ${s.companion.settings.token}` })).status, 200);
  for (const p of ['/', '/mcp', '/companion/api/state', '/word/../mcp', '/v1/../mcp', '//mcp']) {
    assert.equal((await get(s, p, { 'x-companion-secret': SECRET })).status, 404, p);
  }
  assert.equal((await get(s, '/word/word.html', { host: 'evil.example' })).status, 403, 'another name that leads to this computer');
});

test('local-config.js: the access key only goes to the panel itself', async (t) => {
  const s = await start(t, new Windows());
  await s.api({ action: 'add' });
  const own = `https://localhost:${s.port()}`;
  const { token } = s.companion.settings;
  const ask = (headers: Record<string, string>, url = '/word/local-config.js?update-check=1') => get(s, url, headers);

  const good = await ask({ 'sec-fetch-site': 'same-origin' });
  assert.equal(good.status, 200);
  assert.ok(good.body.endsWith(`window.WORKSHEET_LOCAL = {"proxyUrl":"${own}","token":"${token}","companion":true};\n`), good.body);
  assert.deepEqual(
    [good.headers['content-type'], good.headers['cache-control'], good.headers['cross-origin-resource-policy'], good.headers['x-content-type-options']],
    ['text/javascript; charset=utf-8', 'no-store', 'same-origin', 'nosniff'],
  );
  assert.equal((await ask({ referer: `${own}/word/word.html` })).status, 200, 'a browser without Sec-Fetch-Site');

  const refused: Array<Record<string, string>> = [
    {},
    { 'sec-fetch-site': 'cross-site' },
    { 'sec-fetch-site': 'same-site' },
    { 'sec-fetch-site': 'none' },
    { 'sec-fetch-site': '' },
    { 'sec-fetch-site': 'cross-site', referer: `${own}/word/word.html` },
    { 'sec-fetch-site': 'cross-site', origin: 'null' },
    { referer: 'https://evil.example/' },
    { referer: `${own}.evil.example/` },
    { referer: `${own}0/` },
    { referer: `http://localhost:${s.port()}/` },
  ];
  for (const headers of refused) {
    const r = await ask(headers);
    assert.equal(r.status, 403, JSON.stringify(headers));
    assert.ok(!r.body.includes(token));
  }
  for (const p of ['local%2Dconfig.js', './local-config.js', 'js/../local-config.js', 'local-config.js/', 'LOCAL-CONFIG.JS']) {
    assert.ok(!(await ask({}, `/word/${p}`)).body.includes(token), p);
  }
  // over plain http neither
  const plain = await fetch(`${s.companion.url}/word/local-config.js`, { headers: { 'sec-fetch-site': 'same-origin', referer: `${own}/word/word.html` } });
  assert.equal(plain.status, 403);
  assert.ok(!(await plain.text()).includes(token));
});

test('https: the connection of the open panel to this program', async (t) => {
  const s = await start(t, new Windows());
  await s.api({ action: 'add' });
  const connect = (origin: string, url?: string) => openPanel(s, origin, url);
  assert.equal((await connect('https://evil.example')).outcome, '4403');
  assert.equal((await connect('https://localhost:1')).outcome, '4403', 'another program on this computer');
  assert.match((await connect(`https://localhost:${s.port()}`, '/mcp')).outcome, /socket hang up/);
  const { ws, outcome } = await connect(`https://localhost:${s.port()}`);
  assert.equal(outcome, 'welcome');

  // The MCP endpoint is as closed to websites as before.
  const mcp = await fetch(`${s.companion.url}/mcp`, { method: 'POST', headers: { origin: 'https://evil.example', 'content-type': 'application/json' }, body: '{}' });
  assert.equal(mcp.status, 403);

  // An open panel does not hold up the end of the program, nor a restart.
  const closed = new Promise((resolve) => ws.on('close', resolve));
  await s.companion.restart();
  await closed;
  const again = await connect(`https://localhost:${s.port()}`);
  assert.equal(again.outcome, 'welcome');
  const before = Date.now();
  await s.companion.stop();
  assert.ok(Date.now() - before < 3000);
});

test('uninstall: add-in, trust and files go, also of a program that is not running', async (t) => {
  for (const pc of [new Windows(), new Mac()]) {
    const s = await start(t, pc);
    await s.api({ action: 'add' });
    await s.companion.stop();
    const cli = new Companion({ configDir: s.configDir, env: { platform: pc.platform, home: pc.home, env: {} }, word: { run: pc.run } });
    assert.equal(await cli.removeFromWord(), true);
    assert.equal(fs.existsSync(path.join(s.configDir, 'word')), false);
    assert.equal(pc.trusted.size, 0);
    if (pc instanceof Windows) assert.equal(pc.addin, null);
    if (pc instanceof Mac) assert.deepEqual(fs.readdirSync(pc.folder), []);
    assert.equal(await cli.removeFromWord(), false);
  }
});
