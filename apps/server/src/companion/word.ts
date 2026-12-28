/**
 * The panel in Microsoft Word (Windows and macOS): Word loads it from https://localhost:<port>/word/word.html, so this
 * computer needs a certificate that it trusts, and Word a description of the add-in (the manifest).
 *
 *   <configuration folder>/word/     certificate, its key and the manifest
 *   Windows   certificate: the user's trusted root certificates (certutil); add-in: a registry value with the path of
 *             the manifest, where Microsoft's own tools for add-in developers put it, too
 *   macOS     certificate: login keychain, trusted for https only (security); add-in: a copy of the manifest in Word's
 *             own folder. macOS guards that folder, and may ask again after every start of this app: it is only
 *             touched when there is something to write, a copy of what Word got is kept in our own folder.
 *
 * Both systems ask the person before they trust the certificate. Nothing here needs an administrator.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { VERSION } from '../version.js';
import { CA_NAME, createCertificate } from './certificate.js';
import { ClientError, execRunner, realProbe, type Probe, type Runner, type RunResult } from './clients.js';
import type { Env } from './paths.js';

/** Identifies the add-in in Word. Never change it: Word would show a second add-in. */
export const ADDIN_ID = '49b166aa-0247-473d-899c-6c93b931e49a';

const DEVELOPER_KEY = 'HKCU\\Software\\Microsoft\\Office\\16.0\\WEF\\Developer';
const WORD_KEY = 'SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\Winword.exe';

const MANIFEST = `${ADDIN_ID}.manifest.xml`;
const RENEW_BEFORE_MS = 30 * 24 * 60 * 60 * 1000;
/** The person reads a question of the system and perhaps types a password. */
const QUESTION_TIMEOUT_MS = 3 * 60 * 1000;

export interface WordStatus {
  /** Windows and macOS. */
  supported: boolean;
  /** Word was found. */
  installed: boolean;
  state: 'off' | 'ready' | 'repair';
  problem: '' | 'certificate' | 'expired' | 'port' | 'manifest';
  /** German, '' when there is nothing to say. */
  message: string;
  url: string;
  /** For setting it up by hand ('' as long as there is no such file). */
  manifest_file: string;
  /** macOS: Word's folder for it. */
  manifest_folder: string;
}

// ------------------------------------------------------------------------------------------------ the manifest

function xml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);
}

/** English for every language Word has, German for German. */
const TEXTS = {
  name: { en: 'Worksheet Assistant', de: 'Arbeitsblatt-Assistent' },
  description: { en: 'Creates and edits worksheets with your AI assistant.', de: 'Erstellt und bearbeitet Arbeitsblätter mit deinem KI-Assistenten.' },
  tooltip: { en: 'Opens the Worksheet Assistant next to the document.', de: 'Öffnet den Arbeitsblatt-Assistenten neben dem Dokument.' },
} as const;

/** The description of the add-in for Word (order of the elements: Microsoft's schema, [MS-OWEMXML]). */
export function wordManifest(opts: { url: string; version: string }): string {
  // Microsoft's check refuses versions below 1.0: 0.11.0 becomes 1.0.11.0.
  const version = `1.${/^\d+\.\d+\.\d+/.exec(opts.version)?.[0] ?? '0.0.0'}`;
  const panel = xml(`${opts.url}/word/word.html`);
  const icon = (size: number) => xml(`${opts.url}/word/resources/img/word-${size}.png`);
  const text = (key: keyof typeof TEXTS, tag: string, id = '', ns = '') =>
    `<${ns}${tag}${id && ` id="${id}"`} DefaultValue="${xml(TEXTS[key].en)}"><${ns}Override Locale="de-DE" Value="${xml(TEXTS[key].de)}"/></${ns}${tag}>`;
  const icons = [16, 32, 80].map((size) => `<bt:Image size="${size}" resid="Icon.${size}"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:bt="http://schemas.microsoft.com/office/officeappbasictypes/1.0" xsi:type="TaskPaneApp">
  <Id>${ADDIN_ID}</Id>
  <Version>${version}</Version>
  <ProviderName>Worksheet Assistant</ProviderName>
  <DefaultLocale>en-US</DefaultLocale>
  ${text('name', 'DisplayName')}
  ${text('description', 'Description')}
  <IconUrl DefaultValue="${icon(32)}"/>
  <HighResolutionIconUrl DefaultValue="${icon(64)}"/>
  <SupportUrl DefaultValue="https://felixwochnick.github.io/euro-office-worksheet-assistant/"/>
  <Hosts>
    <Host Name="Document"/>
  </Hosts>
  <Requirements>
    <Sets DefaultMinVersion="1.3">
      <Set Name="WordApi" MinVersion="1.3"/>
    </Sets>
  </Requirements>
  <DefaultSettings>
    <SourceLocation DefaultValue="${panel}"/>
  </DefaultSettings>
  <Permissions>ReadWriteDocument</Permissions>
  <VersionOverrides xmlns="http://schemas.microsoft.com/office/taskpaneappversionoverrides" xsi:type="VersionOverridesV1_0">
    <Hosts>
      <Host xsi:type="Document">
        <DesktopFormFactor>
          <ExtensionPoint xsi:type="PrimaryCommandSurface">
            <OfficeTab id="TabHome">
              <Group id="WorksheetAssistant.Group">
                <Label resid="Name"/>
                <Icon>${icons}</Icon>
                <Control xsi:type="Button" id="WorksheetAssistant.Open">
                  <Label resid="Name"/>
                  <Supertip><Title resid="Name"/><Description resid="Tooltip"/></Supertip>
                  <Icon>${icons}</Icon>
                  <Action xsi:type="ShowTaskpane">
                    <TaskpaneId>worksheet-assistant</TaskpaneId>
                    <SourceLocation resid="Panel"/>
                  </Action>
                </Control>
              </Group>
            </OfficeTab>
          </ExtensionPoint>
        </DesktopFormFactor>
      </Host>
    </Hosts>
    <Resources>
      <bt:Images>
        ${[16, 32, 80].map((size) => `<bt:Image id="Icon.${size}" DefaultValue="${icon(size)}"/>`).join('\n        ')}
      </bt:Images>
      <bt:Urls>
        <bt:Url id="Panel" DefaultValue="${panel}"/>
      </bt:Urls>
      <bt:ShortStrings>
        ${text('name', 'String', 'Name', 'bt:')}
      </bt:ShortStrings>
      <bt:LongStrings>
        ${text('tooltip', 'String', 'Tooltip', 'bt:')}
      </bt:LongStrings>
    </Resources>
  </VersionOverrides>
</OfficeApp>
`;
}

// ------------------------------------------------------------------------------------------------ this computer

export interface WordOptions {
  configDir: string;
  env: Env;
  /** Address of the panel's server (depends on the port in the settings). */
  url: () => string;
  probe?: Probe;
  run?: Runner;
  /** Runs the commands that make the system ask the person. */
  ask?: Runner;
  now?: () => Date;
}

interface Installed {
  cert: string;
  key: string;
  validTo: Date;
  /** SHA-1 of the certificate this computer trusts: how both systems name it. */
  hash: string;
}

const hashOf = (pem: string) => new crypto.X509Certificate(pem).fingerprint.replaceAll(':', '');

/** macOS does not let this app into Word's folder. */
const isRefused = (err: unknown) => ['EPERM', 'EACCES'].includes((err as NodeJS.ErrnoException).code ?? '');

function detail(r: RunResult): string {
  return (r.error || r.stderr.trim() || r.stdout.trim() || `Fehler ${r.code}`).slice(0, 300);
}

/** Why the certificate was not accepted, for people. */
function notTrusted(r: RunResult): string {
  const again = 'Es gilt nur für diesen Computer. Du kannst es jederzeit noch einmal versuchen.';
  if (r.error?.startsWith('keine Antwort')) return `Die Sicherheitsfrage wurde nicht beantwortet. Ohne das Zertifikat öffnet Word den Assistenten nicht. ${again}`;
  // Windows: ERROR_CANCELLED; macOS: errAuthorizationCanceled
  if (/800704c7|authorization was cancell?ed/i.test(r.stdout + r.stderr)) return `Die Sicherheitsfrage wurde abgelehnt. Ohne das Zertifikat öffnet Word den Assistenten nicht. ${again}`;
  return `Das Zertifikat für Word konnte nicht eingerichtet werden (${detail(r)}). Auf verwalteten Computern verbietet das manchmal die Schule oder Firma.`;
}

/**
 * Whether `reg query` printed this path. The output is in the console's old code page, so letters outside of ASCII
 * (C:\Users\Jürgen\…) arrive garbled: they match anything.
 */
function samePath(expected: string, printed: string): boolean {
  const pattern = expected.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&').replace(/[^\x00-\x7f]+/g, '.+');
  return new RegExp(`^${pattern}$`, 'i').test(printed);
}

export class WordAddin {
  readonly dir: string;
  private readonly env: Env;
  private readonly probe: Probe;
  private readonly run: Runner;
  private readonly ask: Runner;
  private readonly now: () => Date;
  /** What the last action has to say as long as nothing newer happened. */
  private note = '';
  private refused = false;

  constructor(private readonly opts: WordOptions) {
    this.dir = path.join(opts.configDir, 'word');
    this.env = opts.env;
    this.probe = opts.probe ?? realProbe;
    this.run = opts.run ?? execRunner(opts.env);
    this.ask = opts.ask ?? opts.run ?? execRunner(opts.env, QUESTION_TIMEOUT_MS, true);
    this.now = opts.now ?? (() => new Date());
  }

  get supported(): boolean {
    return this.env.platform === 'win32' || this.env.platform === 'darwin';
  }

  // ---------------------------------------------------------------------------------------- files of our own

  private file(name: string): string {
    return path.join(this.dir, name);
  }

  private read(name: string): string | null {
    try {
      return fs.readFileSync(this.file(name), 'utf8');
    } catch {
      return null;
    }
  }

  private write(name: string, content: string): void {
    fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    if (this.env.platform !== 'win32') fs.chmodSync(this.dir, 0o700);
    const tmp = this.file(`${name}.${process.pid}.tmp`);
    fs.writeFileSync(tmp, content, { mode: 0o600 });
    fs.renameSync(tmp, this.file(name));
  }

  /** Somebody set Word up here (whether everything still works is another question). */
  isSetUp(): boolean {
    return this.supported && ['ca.crt', 'localhost.crt', 'localhost.key', MANIFEST].some((f) => fs.existsSync(this.file(f)));
  }

  /** The certificate for https://localhost; null when its files are missing, damaged or do not belong together. */
  certificate(): Installed | null {
    const [ca, cert, key] = [this.read('ca.crt'), this.read('localhost.crt'), this.read('localhost.key')];
    if (!ca || !cert || !key) return null;
    try {
      const [issuer, leaf] = [new crypto.X509Certificate(ca), new crypto.X509Certificate(cert)];
      if (!leaf.verify(issuer.publicKey) || !leaf.checkPrivateKey(crypto.createPrivateKey(key)) || !leaf.checkHost('localhost')) return null;
      return { cert, key, validTo: new Date(leaf.validTo), hash: hashOf(ca) };
    } catch {
      return null;
    }
  }

  private endsSoon(c: Installed): boolean {
    return c.validTo.getTime() - this.now().getTime() < RENEW_BEFORE_MS;
  }

  private manifest(): string {
    return wordManifest({ url: this.opts.url(), version: VERSION });
  }

  // ------------------------------------------------------------------------------------------- the certificate

  private tool(name: string): string {
    // By full path: these commands decide what the computer trusts.
    if (this.env.platform === 'darwin') return `/usr/bin/${name}`;
    return path.win32.join(this.env.env.SystemRoot || 'C:\\Windows', 'System32', `${name}.exe`);
  }

  private get keychain(): string {
    return path.posix.join(this.env.home, 'Library', 'Keychains', 'login.keychain-db');
  }

  private async isTrusted(c: Installed): Promise<boolean> {
    const r =
      this.env.platform === 'darwin'
        ? await this.run(this.tool('security'), ['verify-cert', '-c', this.file('localhost.crt'), '-p', 'ssl', '-n', 'localhost', '-L'])
        : await this.run(this.tool('certutil'), ['-user', '-store', 'Root', c.hash]);
    return r.code === 0;
  }

  private async trust(caFile: string, hash: string): Promise<void> {
    const mac = this.env.platform === 'darwin';
    const r = mac
      ? await this.ask(this.tool('security'), ['add-trusted-cert', '-r', 'trustRoot', '-p', 'ssl', '-k', this.keychain, caFile])
      : await this.ask(this.tool('certutil'), ['-user', '-addstore', 'Root', caFile]);
    if (r.code === 0) return;
    // macOS puts it into the keychain first and asks then.
    if (mac) await this.run(this.tool('security'), ['delete-certificate', '-Z', hash, this.keychain]);
    this.refused = true;
    throw new ClientError(notTrusted(r));
  }

  /** Certificates of this app that the computer knows (also of earlier set-ups). */
  private async knownHashes(): Promise<string[]> {
    const mac = this.env.platform === 'darwin';
    const r = mac
      ? await this.run(this.tool('security'), ['find-certificate', '-a', '-c', CA_NAME, '-Z', this.keychain])
      : await this.run(this.tool('certutil'), ['-user', '-store', 'Root', CA_NAME]);
    if (r.code !== 0) return [];
    // certutil's texts are translated, "(sha1)" is not; older versions put blanks between the bytes.
    const found = r.stdout.matchAll(mac ? /SHA-1 hash:\s*([0-9A-F]{40})/gi : /\(sha1\)[^0-9a-f\r\n]*((?:[0-9a-f]{2} ?){20})/gi);
    return [...new Set([...found].map((m) => m[1].replaceAll(' ', '').toUpperCase()))];
  }

  /** Take our certificates out of the trusted ones again. False when one stayed (the system asks here, too). */
  private async distrust(keep?: string, also?: string): Promise<boolean> {
    const known = await this.knownHashes();
    let ok = true;
    for (const hash of new Set([...known, ...(also ? [also] : [])])) {
      if (hash === keep) continue;
      const r =
        this.env.platform === 'darwin'
          ? await this.ask(this.tool('security'), ['delete-certificate', '-Z', hash, '-t', this.keychain])
          : await this.ask(this.tool('certutil'), ['-user', '-delstore', 'Root', hash]);
      if (r.code !== 0 && known.includes(hash)) ok = false;
    }
    return ok;
  }

  // ------------------------------------------------------------------------------------------------ Word itself

  private async findWord(): Promise<boolean> {
    if (this.env.platform === 'win32') {
      // 32- and 64-bit programs share this key: https://learn.microsoft.com/windows/win32/winprog64/shared-registry-keys
      for (const root of ['HKLM', 'HKCU']) {
        const r = await this.run(this.tool('reg'), ['query', `${root}\\${WORD_KEY}`, '/ve']);
        if (r.code === 0 && /REG_\w+\s+\S.*winword\.exe/i.test(r.stdout)) return true;
      }
      return false;
    }
    return ['/Applications', path.posix.join(this.env.home, 'Applications')].some((d) => this.probe.isDir(`${d}/Microsoft Word.app`)) || this.probe.isDir(this.container);
  }

  /** macOS: what belongs to Word (created by macOS when Word starts for the first time). */
  private get container(): string {
    return path.posix.join(this.env.home, 'Library', 'Containers', 'com.microsoft.Word');
  }

  private get folder(): string {
    return path.posix.join(this.container, 'Data', 'Documents', 'wef');
  }

  /** Windows: the manifest path Word was told, null if none. */
  private async registeredPath(): Promise<string | null> {
    const r = await this.run(this.tool('reg'), ['query', DEVELOPER_KEY, '/v', ADDIN_ID]);
    return (r.code === 0 && /\sREG_SZ\s+(.*?)\s*$/m.exec(r.stdout)?.[1]) || null;
  }

  private async isRegistered(): Promise<boolean> {
    if (this.env.platform === 'darwin') return !!this.read('registered.xml')?.includes(`"${this.opts.url()}/word/word.html"`);
    const known = await this.registeredPath();
    return known !== null && samePath(this.file(MANIFEST), known) && fs.existsSync(this.file(MANIFEST));
  }

  /** Tell Word about the add-in; it is read when Word starts. */
  private async register(): Promise<void> {
    const manifest = this.manifest();
    this.write(MANIFEST, manifest);
    if (this.env.platform === 'darwin') {
      try {
        fs.mkdirSync(this.folder, { recursive: true });
        fs.writeFileSync(path.join(this.folder, MANIFEST), manifest);
      } catch (err) {
        fs.rmSync(this.file('registered.xml'), { force: true });
        throw new ClientError(isRefused(err) ? this.byHand() : `Die Datei für Word konnte nicht geschrieben werden: ${(err as Error).message}`);
      }
      this.write('registered.xml', manifest);
      return;
    }
    const r = await this.run(this.tool('reg'), ['add', DEVELOPER_KEY, '/v', ADDIN_ID, '/t', 'REG_SZ', '/d', this.file(MANIFEST), '/f']);
    if (r.code !== 0) throw new ClientError(`Der Assistent konnte nicht in Word eingetragen werden: ${detail(r)}`);
  }

  private byHand(): string {
    return (
      'macOS hat dieser App nicht erlaubt, eine Datei in den Ordner von Word zu legen. Erlaube es unter „Systemeinstellungen → Datenschutz & Sicherheit“ ' +
      '(Dateien und Ordner oder Festplattenvollzugriff), starte diese App neu und versuche es noch einmal. Du kannst die Datei auch selbst in den Ordner von Word kopieren und Word neu starten.'
    );
  }

  private async unregister(): Promise<void> {
    if (this.env.platform === 'darwin') {
      try {
        fs.rmSync(path.join(this.folder, MANIFEST), { force: true });
      } catch (err) {
        this.note = `Der Knopf bleibt noch in Word: macOS hat dieser App nicht erlaubt, die Datei „${MANIFEST}“ aus dem Ordner ${this.folder} zu löschen (${(err as Error).message}). Lösche sie bitte selbst.`;
      }
      return;
    }
    await this.run(this.tool('reg'), ['delete', DEVELOPER_KEY, '/v', ADDIN_ID, '/f']);
    // Word's own settings for the add-in
    await this.run(this.tool('reg'), ['delete', `${DEVELOPER_KEY}\\${ADDIN_ID}`, '/f']);
  }

  // --------------------------------------------------------------------------------------------------- together

  /** @param listening the panel's address answers. */
  async status(listening: boolean): Promise<WordStatus> {
    const file = this.file(MANIFEST);
    const status: WordStatus = {
      supported: this.supported,
      installed: false,
      state: 'off',
      problem: '',
      message: this.note,
      url: this.opts.url(),
      manifest_file: this.supported && fs.existsSync(file) ? file : '',
      manifest_folder: this.env.platform === 'darwin' ? this.folder : '',
    };
    if (!this.supported) return status;
    status.installed = await this.findWord();
    if (!this.isSetUp()) return this.refused ? { ...status, problem: 'certificate' } : status;
    const [problem, message] = await this.findProblem(listening);
    return { ...status, state: problem ? 'repair' : 'ready', problem, message: problem && (this.note || message) };
  }

  private async findProblem(listening: boolean): Promise<[WordStatus['problem'], string]> {
    const c = this.certificate();
    if (!c) return ['certificate', 'Das Zertifikat für Word fehlt oder ist beschädigt. Richte Word neu ein.'];
    if (this.endsSoon(c)) {
      const day = c.validTo.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
      const over = c.validTo.getTime() < this.now().getTime();
      return ['expired', `Das Zertifikat für Word ${over ? 'ist am' : 'läuft am'} ${day} ab${over ? 'gelaufen' : ''}. Erneuere es, damit Word den Assistenten ${over ? 'wieder' : 'weiter'} öffnet.`];
    }
    if (!(await this.isTrusted(c))) return ['certificate', 'Dieser Computer vertraut dem Zertifikat für Word nicht mehr. Richte Word neu ein.'];
    if (!listening) {
      return [
        'port',
        `Ein anderes Programm benutzt die Adresse ${this.opts.url()}. Beende es und versuche es noch einmal. Hilft das nicht, entferne den Assistenten hier aus Word und richte ihn wieder ein: Er bekommt dann eine freie Adresse.`,
      ];
    }
    if (!(await this.isRegistered())) return ['manifest', this.env.platform === 'darwin' ? this.byHand() : 'Der Assistent ist nicht mehr in Word eingetragen. Richte Word neu ein.'];
    return ['', ''];
  }

  /**
   * Set Word up, or repair what is there. The person is only asked about the certificate, and first: after a "No"
   * nothing is left behind.
   * @param listen starts the panel's server with the certificate.
   */
  async add(listen: () => Promise<unknown>): Promise<void> {
    if (!this.supported) throw new ClientError('Microsoft Word gibt es nur für Windows und Mac.');
    if (!(await this.findWord())) throw new ClientError('Microsoft Word wurde auf diesem Computer nicht gefunden.');
    // macOS creates this folder; one made by this app in its place would lack what belongs to it.
    if (this.env.platform === 'darwin' && !this.probe.isDir(this.container)) throw new ClientError('Starte Microsoft Word einmal und versuche es dann noch einmal.');
    this.note = '';
    this.refused = false;
    try {
      await this.ensureCertificate();
      await listen();
      await this.register();
    } catch (err) {
      if (err instanceof ClientError) this.note = err.message;
      throw err;
    }
    // Certificates of earlier set-ups. Whether the person agrees to delete them does not matter for Word.
    await this.distrust(this.certificate()?.hash);
  }

  private async ensureCertificate(): Promise<void> {
    const old = this.certificate();
    if (old && !this.endsSoon(old)) {
      if (!(await this.isTrusted(old))) await this.trust(this.file('ca.crt'), old.hash);
      return;
    }
    const fresh = createCertificate(this.now());
    this.write('ca-new.crt', fresh.ca);
    try {
      await this.trust(this.file('ca-new.crt'), hashOf(fresh.ca));
    } catch (err) {
      fs.rmSync(this.file('ca-new.crt'), { force: true });
      if (!this.isSetUp()) fs.rmSync(this.dir, { recursive: true, force: true });
      throw err;
    }
    this.write('localhost.key', fresh.key);
    this.write('localhost.crt', fresh.cert);
    fs.renameSync(this.file('ca-new.crt'), this.file('ca.crt'));
  }

  /** Undo everything. True when there was something. */
  async remove(): Promise<boolean> {
    if (!this.supported) return false;
    this.note = '';
    this.refused = false;
    const was = this.isSetUp();
    const hash = this.certificate()?.hash;
    if (was) await this.unregister();
    fs.rmSync(this.dir, { recursive: true, force: true });
    if (!(await this.distrust(undefined, hash))) {
      this.note = `${this.note} Das Zertifikat „${CA_NAME}“ ist noch auf diesem Computer, weil die Frage danach abgelehnt wurde. Es kann nicht mehr benutzt werden und stört nicht.`.trim();
    }
    return was;
  }

  /**
   * After an update of this app (or when its folder moved): give Word the new manifest. Never asks for trust; an
   * add-in that somebody took out of Word stays out. True when something was written.
   */
  async refresh(): Promise<boolean> {
    if (!this.isSetUp()) return false;
    const manifest = this.manifest();
    const changed = this.read(MANIFEST) !== manifest;
    if (this.env.platform === 'darwin') {
      const registered = this.read('registered.xml');
      if (changed) this.write(MANIFEST, manifest);
      if (registered === null || registered === manifest) return changed;
      try {
        fs.writeFileSync(path.join(this.folder, MANIFEST), manifest);
      } catch (err) {
        // Refused by macOS: Word goes on with the old one, which leads to the same address. Otherwise it is gone.
        if (!isRefused(err)) fs.rmSync(this.file('registered.xml'), { force: true });
        throw err;
      }
      this.write('registered.xml', manifest);
      return true;
    }
    const known = await this.registeredPath();
    if (changed) this.write(MANIFEST, manifest);
    if (known === null || samePath(this.file(MANIFEST), known)) return changed;
    await this.register();
    return true;
  }

  /**
   * The panel was opened. macOS: then its manifest is in Word's folder, even if this app was not allowed to put it there
   * and the person copied it by hand (this app cannot look).
   */
  opened(): void {
    const manifest = this.env.platform === 'darwin' && this.read('registered.xml') === null ? this.read(MANIFEST) : null;
    if (!manifest) return;
    this.note = '';
    this.write('registered.xml', manifest);
  }
}
