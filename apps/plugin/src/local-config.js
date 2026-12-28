/*
 * The server the panel uses, preset when the plugin is installed:
 *   - the desktop app writes  window.WORKSHEET_LOCAL = { proxyUrl, token, companion: true };
 *   - for a school server     window.WORKSHEET_LOCAL = { proxyUrl: 'https://worksheets.example.org' };
 *     (scripts/install-aio.sh --server <address> or scripts/build.sh --server <address>)
 * null: the user enters the address in the panel.
 */
window.WORKSHEET_LOCAL = null;
