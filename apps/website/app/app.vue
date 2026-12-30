<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import { de, en, es, fr, it, nl, pl } from '@nuxt/ui/locale'

const baseURL = useRuntimeConfig().app.baseURL
const c = useContent()
const { locale, setLocale } = useI18n()
const localePath = useLocalePath()
function chooseLanguage(code: string) {
  rememberLanguage(code)
  setLocale(code as typeof locale.value)
}

// <html lang>, canonical and hreflang alternates for every language.
const localeHead = useLocaleHead({ seo: true })
useHead(() => ({
  htmlAttrs: { lang: localeHead.value.htmlAttrs?.lang },
  link: [{ rel: 'icon', type: 'image/svg+xml', href: `${baseURL}favicon.svg` }, ...(localeHead.value.link ?? [])],
  meta: [...(localeHead.value.meta ?? [])]
}))
useSeoMeta({
  ogImage: () => `https://felixwochnick.github.io${baseURL}img/preview-${locale.value}.jpg`,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  twitterCard: 'summary_large_image'
})

const home = (hash: string) => ({ path: localePath('/'), hash })
const items = computed<NavigationMenuItem[]>(() => [
  { label: c.value.nav.examples, to: home('#examples'), active: false },
  { label: c.value.nav.how, to: home('#how'), active: false },
  { label: c.value.nav.programs, to: home('#programs'), active: false },
  { label: c.value.nav.faq, to: home('#faq'), active: false },
  { label: c.value.nav.server, to: localePath('/server') }
])
const uiLocales = { de, en, fr, es, it, nl, pl }

const footerLinks = computed(() => [
  [c.value.footer.source, REPO],
  [c.value.footer.releases, `${REPO}/releases`],
  [c.value.footer.changes, `${REPO}/blob/main/CHANGELOG.md`],
  [c.value.footer.imprint, localePath('/imprint')],
  [c.value.footer.privacy, localePath('/privacy')]
])
</script>

<template>
  <UApp :locale="uiLocales[locale]">
    <UHeader :to="$localePath('/')" :ui="{ center: 'hidden lg:flex' }">
      <template #title>
        <span class="flex items-center gap-2 text-lg font-bold">
          <UIcon name="i-lucide-file-pen-line" class="size-6 text-primary" />
          {{ c.name }}
        </span>
      </template>

      <UNavigationMenu :items="items" variant="link" :highlight="false" />

      <template #right>
        <UButton :to="home('#download')" :label="c.nav.download" class="hidden sm:inline-flex" />
        <ULocaleSelect
          :model-value="locale"
          :locales="Object.values(uiLocales)"
          :aria-label="c.nav.language"
          variant="ghost"
          class="hidden w-36 md:flex"
          @update:model-value="chooseLanguage($event as string)"
        />
        <UColorModeButton />
      </template>

      <template #body>
        <UNavigationMenu :items="[...items, { label: c.nav.download, to: home('#download'), active: false }]" orientation="vertical" class="-mx-2.5" />
        <ULocaleSelect
          :model-value="locale"
          :locales="Object.values(uiLocales)"
          :aria-label="c.nav.language"
          class="mt-4 w-full"
          @update:model-value="chooseLanguage($event as string)"
        />
      </template>
    </UHeader>

    <UMain>
      <NuxtPage />
    </UMain>

    <footer class="border-t border-default py-10 text-base text-muted">
      <UContainer class="flex flex-col gap-6 md:flex-row md:justify-between md:gap-12">
        <div class="max-w-[60ch] space-y-1">
          <p>{{ c.footer.license }}</p>
          <p>{{ c.footer.uses }}</p>
          <p>{{ c.footer.pictures }}</p>
        </div>
        <ul class="shrink-0 space-y-1">
          <li v-for="link in footerLinks" :key="link[1]">
            <ULink :to="link[1]" class="underline decoration-current/35 underline-offset-4 hover:decoration-current">
              {{ link[0] }}
            </ULink>
          </li>
        </ul>
      </UContainer>
    </footer>
  </UApp>
</template>
