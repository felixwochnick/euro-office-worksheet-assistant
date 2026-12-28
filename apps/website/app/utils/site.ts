import { version } from '../../../desktop/package.json'
import type { ExampleId } from '~/content/types'

export const REPO = 'https://github.com/felixwochnick/euro-office-worksheet-assistant'
export const RAW = 'https://raw.githubusercontent.com/felixwochnick/euro-office-worksheet-assistant/main'

// The installers carry the version in their names: link the release of the desktop app's version in this checkout
// (still valid after later releases; the app then updates itself).
export const APP_VERSION = version
const installer = (suffix: string) => `${REPO}/releases/download/v${version}/worksheet-assistant_${version}_${suffix}`
export const INSTALLERS = {
  windows: installer('windows-x64-setup.exe'),
  macArm: installer('macos-arm64.dmg'),
  macIntel: installer('macos-x64.dmg'),
  linux: installer('linux-x64.AppImage')
}
export const MORE_LINUX = [
  { label: 'AppImage (arm64)', to: installer('linux-arm64.AppImage') },
  { label: 'Debian, Ubuntu (x64)', to: installer('amd64.deb') },
  { label: 'Debian, Ubuntu (arm64)', to: installer('arm64.deb') }
]

/** AI programs the app connects with one click (apps/server/src/companion/clients.ts). */
export const AI_PROGRAMS = ['Claude Desktop', 'Claude Code', 'ChatGPT', 'Codex', 'Google Antigravity', 'Cursor', 'VS Code', 'LM Studio']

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
