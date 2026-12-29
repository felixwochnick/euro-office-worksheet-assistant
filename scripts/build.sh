#!/usr/bin/env bash
# Build the Euro-Office plugin: apps/plugin/src + the shared modules (packages/shared) + vendor/.
#
#   scripts/build.sh                  build dist/worksheet-assistant/ and dist/worksheet-assistant.plugin
#   scripts/build.sh --server URL     the same, and preset the worksheet server's address in the plugin folder: teachers
#                                     only click "Mit Nextcloud anmelden" (the archives stay without an address)
#   scripts/build.sh --update-vendor  re-download abcjs, qrcode-generator, dagre, pdf.js and the ONLYOFFICE v1 SDK
#                                     files into vendor/ (versions below), then build
#
# Output:
#   dist/worksheet-assistant/          plugin folder – copy into .../documentserver/sdkjs-plugins/
#   dist/worksheet-assistant.plugin    ZIP with config.json at the root (for plugin managers)
#   dist/worksheet-assistant.tar.gz    archive with the worksheet-assistant/ folder (scripts/install-aio.sh --archive)
#   dist/worksheet-assistant.zip       the same as ZIP
#
# PLUGIN_VERSION=1.2.3 sets the version in config.json (used by the release workflow).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAME="worksheet-assistant"
OUT="$ROOT/dist/$NAME"
SRC="$ROOT/apps/plugin/src"
SHARED="$ROOT/packages/shared"
VENDOR="$ROOT/vendor"

ABCJS_VERSION="${ABCJS_VERSION:-6.7.2}"
QRCODE_VERSION="${QRCODE_VERSION:-2.0.4}"
# Keep in sync with "@dagrejs/dagre" in packages/shared/package.json (Node uses the npm package; a unit test compares them).
DAGRE_VERSION="${DAGRE_VERSION:-3.1.2}"
PDFJS_VERSION="${PDFJS_VERSION:-6.5.438}"
# Pinned commit of https://github.com/ONLYOFFICE/onlyoffice.github.io (sdkjs-plugins/v1)
ONLYOFFICE_REF="${ONLYOFFICE_REF:-94927418d89373a647b99100a40cc57d08da44e2}"

update_vendor() {
  echo "==> Downloading vendor files"
  local tmp
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' RETURN
  mkdir -p "$VENDOR/onlyoffice" "$VENDOR/abcjs" "$VENDOR/qrcode-generator" "$VENDOR/dagre" "$VENDOR/pdfjs"
  local base="https://raw.githubusercontent.com/ONLYOFFICE/onlyoffice.github.io/$ONLYOFFICE_REF"
  curl -fsSL -o "$VENDOR/onlyoffice/plugins.js" "$base/sdkjs-plugins/v1/plugins.js"
  curl -fsSL -o "$VENDOR/onlyoffice/plugins-ui.js" "$base/sdkjs-plugins/v1/plugins-ui.js"
  curl -fsSL -o "$VENDOR/onlyoffice/LICENSE" "$base/LICENSE"
  curl -fsSL "$(pnpm view "abcjs@$ABCJS_VERSION" dist.tarball)" | tar xz -C "$tmp"
  cp "$tmp/package/dist/abcjs-basic-min.js" "$tmp/package/dist/abcjs-basic-min.js.LICENSE" "$tmp/package/LICENSE.md" "$VENDOR/abcjs/"
  # qrcode-generator: the npm package ships no LICENSE file – take it from the
  # GitHub repository at the commit the npm release was built from (gitHead).
  mkdir -p "$tmp/qrcode"
  curl -fsSL "$(pnpm view "qrcode-generator@$QRCODE_VERSION" dist.tarball)" | tar xz -C "$tmp/qrcode"
  cp "$tmp/qrcode/package/dist/qrcode.js" "$VENDOR/qrcode-generator/qrcode.js"
  local qrcode_ref
  qrcode_ref="$(pnpm view "qrcode-generator@$QRCODE_VERSION" gitHead)"
  curl -fsSL -o "$VENDOR/qrcode-generator/LICENSE" \
    "https://raw.githubusercontent.com/kazuhikoarase/qrcode-generator/$qrcode_ref/LICENSE"
  # dagre: the browser build (graphlib bundled in, global "dagre")
  mkdir -p "$tmp/dagre"
  curl -fsSL "$(pnpm view "@dagrejs/dagre@$DAGRE_VERSION" dist.tarball)" | tar xz -C "$tmp/dagre"
  cp "$tmp/dagre/package/dist/dagre.min.js" "$tmp/dagre/package/LICENSE" "$VENDOR/dagre/"
  # pdf.js: the build for older browsers (Word shows the panel with the engine of the operating system)
  mkdir -p "$tmp/pdfjs"
  curl -fsSL "$(pnpm view "pdfjs-dist@$PDFJS_VERSION" dist.tarball)" | tar xz -C "$tmp/pdfjs"
  cp "$tmp/pdfjs/package/legacy/build/pdf.min.mjs" "$tmp/pdfjs/package/legacy/build/pdf.worker.min.mjs" \
    "$tmp/pdfjs/package/LICENSE" "$VENDOR/pdfjs/"
  (cd "$VENDOR" && sha256sum onlyoffice/plugins.js onlyoffice/plugins-ui.js abcjs/abcjs-basic-min.js \
    qrcode-generator/qrcode.js dagre/dagre.min.js pdfjs/pdf.min.mjs pdfjs/pdf.worker.min.mjs > SHA256SUMS)
  echo "    Updated vendor/SHA256SUMS – also update the table in vendor/SOURCES.md:"
  cat "$VENDOR/SHA256SUMS"
}

SERVER=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --update-vendor) update_vendor; shift ;;
    --server)
      SERVER="$(node -e '
        const u = new URL(process.argv[1]);
        if (!/^https?:$/.test(u.protocol)) throw new Error("not http(s)");
        console.log(u.origin + u.pathname.replace(/\/+$/, ""));
      ' "${2:-}" 2>/dev/null)" || { echo "--server needs an address like https://worksheets.example.org" >&2; exit 1; }
      shift 2 ;;
    *) echo "unknown option: $1" >&2; exit 1 ;;
  esac
done

echo "==> Verifying vendor checksums"
(cd "$VENDOR" && sha256sum --quiet -c SHA256SUMS)

echo "==> Checking config.json"
node -e '
  const c = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  const v = c.variations[0];
  if (!/^asc\.\{[0-9A-F-]{36}\}$/.test(c.guid)) throw new Error("bad guid");
  if (v.type !== "panel" || v.isInsideMode !== true) throw new Error("panel/isInsideMode missing");
' "$SRC/config.json"

echo "==> Building $OUT"
# Empty the folder instead of deleting it: it may be bind-mounted into a
# Document Server container (deploy/, dev/eurooffice/), and a re-created
# directory would not be visible there.
mkdir -p "$OUT"
find "$OUT" -mindepth 1 -delete
rm -f "$ROOT/dist/$NAME.plugin" "$ROOT/dist/$NAME.tar.gz" "$ROOT/dist/$NAME.zip"
mkdir -p "$OUT/vendor" "$OUT/licenses"
cp -R "$SRC/." "$OUT/"
# Shared modules (also used by the proxy): ABC helpers, worksheet layout, themes, generators, graphics, diagrams, check.
cp "$SHARED"/*.js "$OUT/js/"
if [[ -n "${PLUGIN_VERSION:-}" ]]; then
  node -e '
    const fs = require("fs"); const f = process.argv[1];
    const c = JSON.parse(fs.readFileSync(f, "utf8")); c.version = process.argv[2];
    fs.writeFileSync(f, JSON.stringify(c, null, 2) + "\n");
  ' "$OUT/config.json" "${PLUGIN_VERSION#v}"
fi
cp "$VENDOR/onlyoffice/plugins.js" "$VENDOR/onlyoffice/plugins-ui.js" "$OUT/vendor/"
cp "$VENDOR/abcjs/abcjs-basic-min.js" "$OUT/vendor/"
cp "$VENDOR/qrcode-generator/qrcode.js" "$OUT/vendor/qrcode.js"
cp "$VENDOR/dagre/dagre.min.js" "$OUT/vendor/dagre.min.js"
# only loaded in Word, for pictures of the pages (js/pdf-pages.js)
cp "$VENDOR/pdfjs/pdf.min.mjs" "$VENDOR/pdfjs/pdf.worker.min.mjs" "$OUT/vendor/"
cp "$ROOT/LICENSE" "$OUT/licenses/LICENSE-worksheet-assistant.txt"
cp "$VENDOR/abcjs/LICENSE.md" "$OUT/licenses/LICENSE-abcjs.txt"
cp "$VENDOR/qrcode-generator/LICENSE" "$OUT/licenses/LICENSE-qrcode-generator.txt"
cp "$VENDOR/dagre/LICENSE" "$OUT/licenses/LICENSE-dagre.txt"
cp "$VENDOR/pdfjs/LICENSE" "$OUT/licenses/LICENSE-pdfjs.txt"
cp "$VENDOR/onlyoffice/LICENSE" "$OUT/licenses/LICENSE-onlyoffice-plugin-sdk-AGPL-3.0.txt"
cp "$VENDOR/SOURCES.md" "$OUT/licenses/THIRD-PARTY.md"

# The panel for Microsoft Word: the same page with Office.js (only offered on Microsoft's server) and the Word module.
node -e '
  const fs = require("fs");
  const dir = process.argv[1];
  let html = fs.readFileSync(dir + "/index.html", "utf8");
  const swap = (from, to) => {
    if (html.split(from).length !== 2) throw new Error("index.html: expected once: " + from);
    html = html.replace(from, () => to);
  };
  const script = (src) => `<script src="${src}"></script>`;
  swap("  " + /<!-- Plugin SDK [^]*?-->/.exec(html)[0] + "\n", "");
  swap("  " + script("vendor/plugins.js") + "\n", "");
  swap("  " + script("vendor/plugins-ui.js") + "\n", "");
  swap(script("js/editor.js"), ["latex-omml", "worksheet-docx", "worksheet-docx-read", "pdf-pages", "word-editor"].map((f) => script(`js/${f}.js`)).join("\n  "));
  // Office.js: Microsoft only supports loading it from its own server. Last, so that word-editor.js can tell the user when
  // that server does not answer.
  swap("\n</body>", "\n  " + script("https://officeapis.public.onecdn.static.microsoft/1/office.js") + "\n</body>");
  fs.writeFileSync(dir + "/word.html", html);
' "$OUT"

# Sanity check: every local script/stylesheet referenced by the two pages exists.
for page in index.html word.html; do
  grep -oE '(src|href)="[^"]+"' "$OUT/$page" | sed -E 's/^(src|href)="//; s/"$//' | while read -r ref; do
    [[ "$ref" =~ ^https?: ]] && continue
    [[ -f "$OUT/$ref" ]] || { echo "Missing file referenced by $page: $ref" >&2; exit 1; }
  done
done

echo "==> Packing dist/$NAME.plugin"
if command -v zip >/dev/null 2>&1; then
  (cd "$OUT" && zip -qr -X "../$NAME.plugin" .)
else
  python3 - "$OUT" "$ROOT/dist/$NAME.plugin" <<'PY'
import os, sys, zipfile
src, dst = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as z:
    for base, dirs, files in os.walk(src):
        dirs.sort()
        for f in sorted(files):
            full = os.path.join(base, f)
            z.write(full, os.path.relpath(full, src))
PY
fi

echo "==> Packing dist/$NAME.tar.gz and dist/$NAME.zip"
tar -czf "$ROOT/dist/$NAME.tar.gz" -C "$ROOT/dist" "$NAME"
python3 - "$ROOT/dist" "$NAME" <<'PY'
import os, sys, zipfile
dist, name = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(os.path.join(dist, name + ".zip"), "w", zipfile.ZIP_DEFLATED) as z:
    for base, dirs, files in os.walk(os.path.join(dist, name)):
        dirs.sort()
        for f in sorted(files):
            full = os.path.join(base, f)
            z.write(full, os.path.relpath(full, dist))
PY

if [[ -n "$SERVER" ]]; then
  node -e 'console.log(`window.WORKSHEET_LOCAL = ${JSON.stringify({ proxyUrl: process.argv[1] })};`)' "$SERVER" > "$OUT/local-config.js"
  echo "==> Worksheet server: $SERVER (dist/$NAME/local-config.js)"
fi

echo "==> Done"
du -sh "$OUT" "$ROOT/dist/$NAME.plugin" "$ROOT/dist/$NAME.tar.gz" "$ROOT/dist/$NAME.zip"
