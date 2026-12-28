#!/usr/bin/env bash
# Test of scripts/install-aio.sh with a fake "docker" (a folder plays the container): the server's address.
#   bash scripts/test/install-aio.test.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/bin" "$TMP/container/plugins" "$TMP/plugin"
printf '{ "version": "9.9.9" }\n' > "$TMP/plugin/config.json"
printf 'window.WORKSHEET_LOCAL = null;\n' > "$TMP/plugin/local-config.js"

# Paths of the container (/c/…) are folders below $TMP/container/.
cat > "$TMP/bin/docker" <<FAKE
#!/usr/bin/env bash
C="$TMP/container"
case "\$1" in
  info) exit 0 ;;
  inspect) echo true ;;
  cp) dest="\${3#*:/c}"; mkdir -p "\$C\$dest"; cp -R "\$2" "\$C\$dest" ;;
  exec)
    shift; [[ "\$1" == "-u" ]] && shift 2; shift
    args=(); for a in "\$@"; do args+=("\${a//\/c\//\$C/}"); done
    [[ "\${args[*]}" == *plugins.json* ]] && { echo '["worksheet-assistant/config.json"]'; exit 0; }
    "\${args[@]}" ;;
esac
FAKE
chmod +x "$TMP/bin/docker"
# No downloads in the test: the script only asks the server whether it answers.
printf '#!/usr/bin/env bash\nexit 7\n' > "$TMP/bin/curl"
chmod +x "$TMP/bin/curl"

IN_CONTAINER="$TMP/container/plugins/worksheet-assistant/local-config.js"
install() { PATH="$TMP/bin:$PATH" bash "$ROOT/scripts/install-aio.sh" --source "$TMP/plugin" --plugin-dir /c/plugins --store "$TMP/store" "$@"; }
fail() { echo "FAILED: $*" >&2; exit 1; }
expect() { [[ "$(cat "$IN_CONTAINER")" == "$1" ]] || fail "$2: $(cat "$IN_CONTAINER")"; echo "ok - $2"; }

SET='window.WORKSHEET_LOCAL = {"proxyUrl":"https://worksheets.example.org"};'
NONE='window.WORKSHEET_LOCAL = null;'

install > /dev/null;                                                    expect "$NONE" 'no address: the plugin as it is'
install --server https://worksheets.example.org/ > /dev/null;           expect "$SET" 'address written into the container'
install > /dev/null;                                                    expect "$SET" 'an update keeps the address'
printf '%s\n' "$NONE" > "$IN_CONTAINER"
PATH="$TMP/bin:$PATH" bash "$ROOT/scripts/install-aio.sh" --install-only --plugin-dir /c/plugins --store "$TMP/store" > /dev/null
expect "$SET" 'the watcher restores the address'
for bad in 'javascript:alert(1)' 'https://a.example/";alert(1);"' 'https://a b.example' "https://a.example/'x" 'worksheets.example.org'; do
  if install --server "$bad" > /dev/null 2>&1; then fail "accepted: $bad"; fi
done
expect "$SET" 'a wrong address changes nothing'
install --server none > /dev/null;                                      expect "$NONE" 'address removed'
install > /dev/null;                                                    expect "$NONE" 'and it stays removed'
