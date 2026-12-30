<script setup lang="ts">
// Legal notice and privacy policy: plain text in one column.
import { LEGAL } from '~/content/legal'

const props = defineProps<{ page: 'imprint' | 'privacy' }>()

const { locale } = useI18n()
const lang = computed(() => locale.value === 'de' ? 'de' : 'en')
const text = computed(() => LEGAL[lang.value][props.page])
const labels = computed(() => LEGAL[lang.value].labels)

usePageMeta(() => text.value.meta)
useSeoMeta({ robots: 'noindex' }) // names and addresses do not have to turn up in search engines
</script>

<template>
  <UContainer :lang="lang" class="py-14 sm:py-20">
    <h1 class="text-4xl font-bold leading-[1.12] sm:text-5xl">
      {{ text.title }}
    </h1>
    <p class="mt-6 max-w-[62ch] text-xl">
      {{ text.intro }}
    </p>

    <section v-for="section in text.sections" :key="section.title" class="mt-12 max-w-[68ch] space-y-4">
      <h2 class="text-2xl font-bold leading-snug">
        {{ section.title }}
      </h2>
      <address v-if="section.owner" class="not-italic">
        <p v-if="OWNER.name" class="font-bold">
          {{ OWNER.name }}
        </p>
        <p v-for="line in OWNER.address" :key="line">
          {{ line }}
        </p>
        <p>{{ labels.account }}: <ULink :to="OWNER.account" class="legal-link">{{ OWNER.account.replace('https://', '') }}</ULink></p>
        <p v-if="OWNER.email">
          {{ labels.email }}: <ULink :to="`mailto:${OWNER.email}`" class="legal-link">{{ OWNER.email }}</ULink>
        </p>
      </address>
      <p v-for="paragraph in section.text" :key="paragraph">
        <RichText :text="paragraph" />
      </p>
      <ul v-if="section.list" class="list-disc space-y-2 pl-6">
        <li v-for="item in section.list" :key="item">
          <RichText :text="item" />
        </li>
      </ul>
      <p v-for="link in section.links" :key="link.url">
        <ULink :to="link.url" class="legal-link">{{ link.label }}</ULink>
      </p>
    </section>

    <p v-if="text.updated" class="mt-12 text-muted">
      {{ text.updated }}
    </p>
  </UContainer>
</template>

<style scoped>
@reference "~/assets/css/main.css";

.legal-link {
  @apply font-bold text-primary underline decoration-primary/35 underline-offset-4 wrap-anywhere hover:decoration-primary;
}
</style>
