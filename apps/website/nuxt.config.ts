// Project website for GitHub Pages (static, prerendered) in 7 languages.
// Set by the Pages workflow: NUXT_APP_BASE_URL=/<repository>/, APP_RELEASE=<version of the latest release> and
// IMPRINT_NAME, IMPRINT_EMAIL, IMPRINT_ADDRESS (repository variables, all optional) for the legal notice
import { version } from '../desktop/package.json'

const HOST = 'https://felixwochnick.github.io' // without the path: the base URL is added to the language links

export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@nuxtjs/i18n'],
  css: ['~/assets/css/main.css'],
  compatibilityDate: '2026-11-01',
  devtools: { enabled: false },

  app: {
    head: {
      meta: [{ name: 'theme-color', content: '#1f3fa8' }]
    }
  },

  // German at /, the other languages under /en/, /fr/ … – all prerendered.
  i18n: {
    strategy: 'prefix_except_default',
    defaultLocale: 'de',
    baseUrl: HOST,
    trailingSlash: true, // the address GitHub Pages uses for the folder of a page
    locales: [
      { code: 'de', language: 'de-DE', name: 'Deutsch' },
      { code: 'en', language: 'en-US', name: 'English' },
      { code: 'fr', language: 'fr-FR', name: 'Français' },
      { code: 'es', language: 'es-ES', name: 'Español' },
      { code: 'it', language: 'it-IT', name: 'Italiano' },
      { code: 'nl', language: 'nl-NL', name: 'Nederlands' },
      { code: 'pl', language: 'pl-PL', name: 'Polski' }
    ],
    detectBrowserLanguage: false // too late on a static page, see app/utils/language.ts
  },

  nitro: {
    prerender: {
      crawlLinks: true,
      routes: ['', '/en', '/fr', '/es', '/it', '/nl', '/pl'].flatMap((l) => [`${l}/`, `${l}/server/`, `${l}/imprint/`, `${l}/privacy/`])
    }
  },

  // The version whose installers the page links: the released one, not the one in this checkout.
  vite: {
    define: {
      __APP_VERSION__: JSON.stringify(process.env.APP_RELEASE || version),
      __OWNER__: JSON.stringify({
        name: process.env.IMPRINT_NAME?.trim() ?? '',
        email: process.env.IMPRINT_EMAIL?.trim() ?? '',
        address: process.env.IMPRINT_ADDRESS ?? ''
      })
    }
  },

  // Fonts are downloaded at build time and served with the site. Andika is made for people who learn to read; the
  // answers in the gaps are written in the school handwriting of each country (Playwrite).
  fonts: {
    families: [
      { name: 'Andika', provider: 'google', weights: [400, 700], styles: ['normal'], subsets: ['latin', 'latin-ext'], global: true },
      ...['DE SAS', 'US Modern', 'FR Moderne', 'ES', 'IT Moderna', 'NL', 'PL'].map((country) => ({
        // not split into subsets: Google lists them as "menu" and delivers them as "fallback"
        name: `Playwrite ${country}`, provider: 'google' as const, weights: [400], styles: ['normal' as const], subsets: ['menu', 'fallback'], global: true
      }))
    ]
  },

  // Icons are bundled at build time (no requests to the Iconify API from the static site).
  icon: {
    serverBundle: { collections: ['lucide', 'simple-icons'] },
    clientBundle: { scan: true }
  }
})
