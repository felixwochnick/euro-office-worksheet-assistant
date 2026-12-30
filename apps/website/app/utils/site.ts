import type { ExampleId } from '~/content/types'

export const REPO = 'https://github.com/felixwochnick/euro-office-worksheet-assistant'
export const RAW = 'https://raw.githubusercontent.com/felixwochnick/euro-office-worksheet-assistant/main'

// The installers carry the version in their names. nuxt.config.ts sets it: the latest release on the live site,
// otherwise the version in this checkout.
declare const __APP_VERSION__: string
export const APP_VERSION = __APP_VERSION__
const installer = (suffix: string) => `${REPO}/releases/download/v${APP_VERSION}/worksheet-assistant_${APP_VERSION}_${suffix}`
export const INSTALLERS = {
  windows: installer('windows-x64-setup.exe'),
  macArm: installer('macos-arm64.dmg'),
  macIntel: installer('macos-x64.dmg'),
  appImage: installer('linux-x64.AppImage'),
  deb: installer('amd64.deb'),
  appImageArm: installer('linux-arm64.AppImage'),
  debArm: installer('arm64.deb')
}

/**
 * Who runs the site, for the legal notice and the privacy policy. Name, email and address are not in the repository:
 * nuxt.config.ts reads them from the environment. What is not set is left out; the GitHub account is always there.
 */
declare const __OWNER__: { name: string, email: string, address: string }
export const OWNER = {
  account: 'https://github.com/felixwochnick',
  name: __OWNER__.name,
  email: __OWNER__.email,
  address: __OWNER__.address.split('\n').map((line) => line.trim()).filter(Boolean)
}

/** The free office program for people who have none yet. */
export const OFFICE_DOWNLOAD = 'https://nextcloud.com/install/#desktop-office'

/** AI programs the app connects with one click (apps/server/src/companion/clients.ts). */
export const AI_PROGRAMS = ['Claude Desktop', 'Claude Code', 'ChatGPT Desktop', 'Codex', 'Google Antigravity', 'Cursor', 'VS Code', 'LM Studio']

/** Colours of the exercise books, by subject; dark writing on the yellow one. */
const cover = (color: string, ink = '#ffffff') => ({ '--cover': color, '--cover-ink': ink })
export const COVERS: Record<ExampleId, ReturnType<typeof cover>> = {
  'hedgehog': cover('#1e7b4b'),
  'solids': cover('#1f4fa3'),
  'fable': cover('#b4232a'),
  'water-cycle': cover('#1a7484'),
  'negative-numbers': cover('#1f4fa3'),
  'school-day': cover('#f0b90b', '#14213d'),
  'ohms-law': cover('#4a5363'),
  'class-diagram': cover('#b9490a'),
  'ode-to-joy': cover('#7b3a90')
}
