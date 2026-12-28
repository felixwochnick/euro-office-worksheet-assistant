/**
 * Settings page of the companion app (German UI, self-contained: no external resources).
 */
export function settingsPage(secret: string): string {
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Arbeitsblatt-Assistent</title>
<style>
:root{--bg:#f4f5f9;--card:#fff;--text:#1f2330;--muted:#5b6070;--accent:#3949ab;--ok:#2e7d32;--bad:#c62828;--border:#d9dce6}
@media (prefers-color-scheme:dark){:root{--bg:#15171d;--card:#1f222b;--text:#e8eaf0;--muted:#a0a5b5;--accent:#8c9eff;--ok:#81c784;--bad:#ef9a9a;--border:#343846}}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:var(--bg);color:var(--text);line-height:1.5}
main{max-width:760px;margin:0 auto;padding:24px 16px 48px}
header{display:flex;align-items:center;gap:12px;margin-bottom:8px}header h1{font-size:1.4rem;margin:0}
.pill{font-size:.8rem;padding:2px 10px;border-radius:99px;background:color-mix(in srgb,var(--ok) 15%,transparent);color:var(--ok)}
section{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:18px 20px;margin-top:16px}
h2{font-size:1.05rem;margin:0 0 10px}p{margin:6px 0}small,.muted{color:var(--muted)}
label{display:block;margin:10px 0 4px;font-weight:600;font-size:.9rem}
input[type=text],input[type=password],select{width:100%;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--bg);color:var(--text);font:inherit}
button{font:inherit;padding:7px 14px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--text);cursor:pointer}
button.primary{background:var(--accent);border-color:var(--accent);color:#fff}button:disabled{opacity:.6;cursor:default}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:12px}
code,pre{font-family:ui-monospace,Consolas,"DejaVu Sans Mono",monospace;font-size:.85rem}
pre{background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:10px;overflow:auto;white-space:pre-wrap;word-break:break-all;margin:6px 0}
.app{display:flex;justify-content:space-between;gap:12px;align-items:center;padding:8px 0;border-top:1px solid var(--border)}.app:first-of-type{border-top:0}
.ok{color:var(--ok)}.bad{color:var(--bad)}.msg{min-height:1.5em;margin-top:8px}
details summary{cursor:pointer;font-weight:600;margin-top:8px}
</style></head><body><main>
<header><h1>Arbeitsblatt-Assistent</h1><span class="pill" id="running">läuft</span></header>
<p class="muted">Verbindet deinen KI-Assistenten (Claude, ChatGPT und andere) mit der Euro-Office-Desktop-App – auf diesem Computer, ohne API-Schlüssel.</p>

<section><h2>1. Plugin in der Desktop-App</h2>
<div id="apps"></div>
<div class="row"><button class="primary" id="install">Plugin installieren / aktualisieren</button><span class="msg" id="install-msg"></span></div>
<p><small>Danach in der Desktop-App ein neues Dokument öffnen (oder die App neu starten): <b>Plugins → Arbeitsblatt-Assistent</b>. Das Plugin ist bereits mit diesem Programm verbunden – keine Einstellungen nötig.</small></p>
</section>

<section><h2>2. KI verbinden</h2>
<p>Deine KI bearbeitet dann das Dokument, das in der Desktop-App geöffnet ist. Im Plugin muss dazu <b>„KI-Zugriff“</b> eingeschaltet sein (bei diesem Programm voreingestellt).</p>
<div id="clients"><p class="muted">Suche nach KI-Programmen …</p></div>
<span class="msg" id="clients-msg"></span>
<details><summary>Andere KI-Programme (MCP)</summary>
<p>Adresse (Streamable HTTP, ohne Anmeldung, nur auf diesem Computer):</p><pre id="mcp-url"></pre><button data-copy="mcp-url">Kopieren</button>
<p>Oder als Programm, das die KI selbst startet:</p><pre id="mcp-json"></pre><button data-copy="mcp-json">Kopieren</button></details>
</section>

<section><h2>3. Start</h2>
<label style="font-weight:400"><input type="checkbox" id="autostart"> Beim Anmelden am Computer automatisch starten</label>
<span class="msg" id="autostart-msg"></span>
<div class="row"><button id="quit">Programm beenden</button></div>
<p><small id="footer"></small></p>
</section>
</main>
<script>
const SECRET = ${JSON.stringify(secret)};
const $ = (id) => document.getElementById(id);
let state = null;
async function api(path, body) {
  const res = await fetch('/companion/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: Object.assign({ 'x-companion-secret': SECRET }, body ? { 'content-type': 'application/json' } : {}),
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
  return data;
}
function msg(id, text, ok) { const el = $(id); el.textContent = text; el.className = 'msg ' + (ok === false ? 'bad' : ok ? 'ok' : ''); }
function render() {
  const s = state;
  $('apps').innerHTML = '';
  for (const a of s.apps) {
    const div = document.createElement('div'); div.className = 'app';
    const left = document.createElement('div');
    const name = document.createElement('b'); name.textContent = a.name; left.appendChild(name);
    const dir = document.createElement('div'); dir.innerHTML = '<small></small>'; dir.firstChild.textContent = a.plugin_dir; left.appendChild(dir);
    const right = document.createElement('span');
    if (!a.detected) { right.textContent = 'nicht gefunden'; right.className = 'muted'; }
    else if (!a.installed) { right.textContent = 'Plugin fehlt'; right.className = 'bad'; }
    else if (a.version !== s.plugin_version || !a.configured) { right.textContent = 'Update verfügbar (' + (a.version || '?') + ')'; right.className = 'bad'; }
    else { right.textContent = 'Plugin ' + a.version + ' installiert'; right.className = 'ok'; }
    div.appendChild(left); div.appendChild(right); $('apps').appendChild(div);
  }
  if (!s.apps.some((a) => a.detected)) {
    const p = document.createElement('p'); p.className = 'muted';
    p.textContent = 'Keine Desktop-App gefunden. Installiere Euro-Office oder Nextcloud Office (Desktop), starte es einmal und klicke dann auf „Plugin installieren“.';
    $('apps').appendChild(p);
  }
  $('autostart').checked = s.autostart;
  $('footer').textContent = 'Version ' + s.version + ' · Server ' + s.url + ' · Einstellungen in ' + s.config_dir;
}
function renderClients(c) {
  $('clients').innerHTML = '';
  for (const a of c.clients.filter((x) => x.installed || x.registered)) {
    const div = document.createElement('div'); div.className = 'app';
    const left = document.createElement('div'); const name = document.createElement('b'); name.textContent = a.name; left.appendChild(name);
    const sub = document.createElement('div'); sub.innerHTML = '<small></small>';
    sub.firstChild.textContent = a.error || (a.registered ? (a.current ? 'Verbunden.' : a.other ? 'Unter diesem Namen ist ein anderer Server eingetragen: ' + a.other : 'Der Eintrag ist veraltet oder ausgeschaltet.') : 'Nicht verbunden.');
    if (a.error) sub.firstChild.className = 'bad'; else if (a.current) sub.firstChild.className = 'ok';
    left.appendChild(sub);
    const b = document.createElement('button'); b.textContent = a.current ? 'Trennen' : a.other ? 'Ersetzen' : a.registered ? 'Neu verbinden' : 'Verbinden';
    if (!a.current) b.className = 'primary';
    b.addEventListener('click', async () => {
      b.disabled = true; msg('clients-msg', '…');
      const action = a.current ? 'remove' : 'add';
      try { const r = await api('clients', { client: a.id, action }); renderClients(r.status); msg('clients-msg', a.name + (action === 'add' ? ' ist verbunden. ' + a.hint : ' ist getrennt.'), true); }
      catch (e) { b.disabled = false; msg('clients-msg', e.message, false); }
    });
    div.appendChild(left); div.appendChild(b); $('clients').appendChild(div);
  }
  if (!$('clients').children.length) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = 'Kein bekanntes KI-Programm gefunden (Claude, ChatGPT/Codex, Antigravity, Cursor, VS Code, LM Studio).'; $('clients').appendChild(p); }
  $('mcp-url').textContent = c.mcp_url;
  $('mcp-json').textContent = JSON.stringify({ mcpServers: { 'worksheet-assistant': { command: c.stdio_command[0], args: c.stdio_command.slice(1) } } }, null, 2);
}
async function load() { state = await api('state'); render(); renderClients(await api('clients')); }
$('install').addEventListener('click', async () => {
  msg('install-msg', '…');
  try {
    const force = !state.apps.some((a) => a.detected);
    const r = await api('install', { force });
    msg('install-msg', r.installed.length ? 'Installiert für ' + r.installed.map((x) => x.app).join(', ') + '. Neues Dokument öffnen oder die App neu starten.' : 'Keine Desktop-App gefunden.', !!r.installed.length);
    await load();
  } catch (e) { msg('install-msg', e.message, false); }
});
$('autostart').addEventListener('change', async () => {
  try { const r = await api('autostart', { enabled: $('autostart').checked }); $('autostart').checked = r.autostart; msg('autostart-msg', r.autostart ? 'Eingerichtet.' : 'Ausgeschaltet.', true); }
  catch (e) { msg('autostart-msg', e.message, false); }
});
$('quit').addEventListener('click', async () => {
  if (!confirm('Programm beenden? Deine KI kann die Dokumente dann nicht mehr bearbeiten, bis es wieder gestartet wird.')) return;
  await api('quit', {}).catch(() => {});
  $('running').textContent = 'beendet'; $('running').className = 'pill bad';
});
document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => {
  navigator.clipboard.writeText($(b.getAttribute('data-copy')).textContent).then(() => { b.textContent = 'Kopiert'; setTimeout(() => { b.textContent = 'Kopieren'; }, 1500); });
}));
load().catch((e) => { document.querySelector('main').insertAdjacentHTML('beforeend', '<p class="bad"></p>'); document.querySelector('main p.bad:last-child').textContent = 'Fehler: ' + e.message; });
</script></body></html>`;
}
