<script setup lang="ts">
import { EXAMPLE_IDS, KIT_IDS, type ExampleId } from '~/content/types'

const c = useContent()
const sheets = useSheets()
const base = useRuntimeConfig().app.baseURL
usePageMeta(() => c.value.meta)

const { locale, localeCodes } = useI18n()
if (import.meta.server && locale.value === 'de') {
  useHead({ script: [{ innerHTML: languageScript(base, localeCodes.value), tagPriority: 'critical' }] })
}

const viewed = ref<ExampleId>(EXAMPLE_IDS[0])
const viewing = ref(false)
function view(id: ExampleId) {
  viewed.value = id
  viewing.value = true
}

// Windows in public/img/ (dev/eurooffice/website-screenshots.mjs).
const stepShots = computed(() => [`${base}img/app-office.webp`, `${base}img/app-ai.webp`, `${base}img/editor-${sheets.value.language}.webp`])

const kitTabs = computed(() => KIT_IDS.map((id) => ({ value: id, label: c.value.kit.groups[id].label, slot: 'kit' as const })))
const themes = ['classic', 'modern', 'primary']
// The tabs are a list beside the picture on wide screens and rows above it on small ones; the arrow keys follow.
const wide = ref(true)
onMounted(() => {
  const query = window.matchMedia('(min-width: 64rem)')
  const update = () => { wide.value = query.matches }
  update()
  query.addEventListener('change', update)
  onBeforeUnmount(() => query.removeEventListener('change', update))
})
// The size is known before the picture is loaded, so that the page below does not move. At most 44rem high.
function kitPicture(id: string) {
  const picture = sheets.value.excerpt(`kit-${id}`)
  return { picture, maxWidth: `${(44 * picture.width / picture.height).toFixed(2)}rem` }
}

interface Download { label: string, to: string }
const systems = computed<{ name: string, icon: string, hint: string, files: Download[], arm?: Download[] }[]>(() => {
  const d = c.value.download
  return [
    { name: 'Windows', icon: 'i-simple-icons-windows', hint: d.windowsHint, files: [{ label: c.value.nav.download, to: INSTALLERS.windows }] },
    { name: 'Mac', icon: 'i-simple-icons-apple', hint: d.macHint, files: [{ label: d.appleChip, to: INSTALLERS.macArm }, { label: d.intel, to: INSTALLERS.macIntel }] },
    {
      name: 'Linux', icon: 'i-simple-icons-linux', hint: d.linuxHint,
      files: [{ label: 'AppImage', to: INSTALLERS.appImage }, { label: 'Debian, Ubuntu', to: INSTALLERS.deb }],
      arm: [{ label: 'AppImage', to: INSTALLERS.appImageArm }, { label: 'Debian, Ubuntu', to: INSTALLERS.debArm }]
    }
  ]
})
</script>

<template>
  <div>
    <HeroCover @view="view" />

    <PageSection id="connection" :title="c.connection.title" :text="c.connection.text" class="bg-elevated/60">
      <ConnectionFigure />
    </PageSection>

    <PageSection id="examples" :title="c.examples.title" :text="c.examples.text">
      <ul class="grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="id in EXAMPLE_IDS" :key="id" class="flex flex-col">
          <button
            type="button"
            class="group block w-full cursor-zoom-in text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            @click="view(id)"
          >
            <span class="cover ml-5 inline-block rounded-t-sm px-3 py-1 text-base font-bold" :style="COVERS[id]">{{ c.examples.items[id].subject }}</span>
            <span class="sheet block aspect-[4/3] sm:aspect-[5/6] overflow-hidden border-t-4 transition-transform group-hover:-translate-y-1 motion-reduce:transform-none" :style="{ borderColor: COVERS[id]['--cover'] }">
              <SheetImage :id="id" :page="1" sizes="(min-width: 1024px) 370px, (min-width: 640px) 45vw, 92vw" />
            </span>
          </button>
          <h3 class="mt-5 text-xl font-bold">
            {{ c.examples.items[id].title }}
          </h3>
          <p class="text-muted first-letter:uppercase">
            {{ levelOf(c, id) }}, {{ sheets.pages(id) }} {{ c.examples.pages }}
          </p>
          <p class="mb-3 mt-2 grow">
            <q>{{ c.examples.items[id].request }}</q>
          </p>
          <SheetFiles :id="id" />
        </li>
      </ul>
    </PageSection>

    <PageSection id="how" :title="c.how.title" class="bg-elevated/60">
      <p class="-mt-4 mb-12 max-w-[62ch] text-lg">
        {{ c.how.need }}
        <ULink :to="OFFICE_DOWNLOAD" class="font-bold text-primary underline decoration-primary/35 underline-offset-4 hover:decoration-primary">{{ c.how.get }}</ULink>
      </p>
      <ol class="space-y-14">
        <li v-for="(step, i) in c.how.steps" :key="i" class="grid items-center gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
          <div class="flex gap-4">
            <PartNumber :value="i + 1" />
            <div>
              <h3 class="text-2xl font-bold leading-9">
                {{ step.title }}
              </h3>
              <p class="mt-2 max-w-[52ch] text-lg">
                <RichText :text="step.text" />
              </p>
            </div>
          </div>
          <img
            :src="stepShots[i]"
            :alt="c.how.alts[i]"
            width="1800"
            height="1125"
            loading="lazy"
            class="h-auto w-full rounded-md bg-white shadow-xl ring ring-default"
          >
        </li>
      </ol>
      <p v-if="c.how.note" class="mt-10 max-w-[62ch] text-muted">
        {{ c.how.note }}
      </p>
    </PageSection>

    <PageSection id="programs" :title="c.programs.title" :text="c.programs.text">
      <table class="w-full border-collapse text-left max-md:block">
        <thead class="max-md:sr-only">
          <tr class="border-b-2 border-(--ui-text-highlighted)">
            <th v-for="h in c.programs.head" :key="h" scope="col" class="py-3 pr-8 font-bold text-highlighted">
              {{ h }}
            </th>
          </tr>
        </thead>
        <tbody class="max-md:block">
          <tr v-for="row in c.programs.rows" :key="row[0]" class="border-b border-default align-top max-md:block max-md:py-4">
            <th scope="row" class="py-4 pr-8 text-lg font-bold text-highlighted max-md:block max-md:py-0 md:w-1/4">
              {{ row[0] }}
            </th>
            <td class="py-4 pr-8 max-md:mt-2 max-md:block max-md:py-0">
              {{ row[1] }}
            </td>
            <td class="py-4 max-md:mt-2 max-md:block max-md:py-0 md:w-[30%]">
              {{ row[2] }}
            </td>
          </tr>
        </tbody>
      </table>
      <div class="mt-10 max-w-[70ch]">
        <p class="font-bold text-highlighted">
          {{ c.programs.ai }}
        </p>
        <ul class="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-lg">
          <li v-for="name in AI_PROGRAMS" :key="name">
            {{ name }}
          </li>
        </ul>
        <p class="mt-4 text-muted">
          {{ c.programs.aiOther }}
        </p>
      </div>
    </PageSection>

    <PageSection id="kit" :title="c.kit.title" :text="c.kit.text" class="bg-elevated/60">
      <UTabs
        :items="kitTabs"
        :default-value="KIT_IDS[0]"
        :orientation="wide ? 'vertical' : 'horizontal'"
        variant="link"
        :unmount-on-hide="false"
        class="kit"
        :ui="{ root: 'flex-col items-stretch gap-8 lg:flex-row lg:gap-14', list: 'w-full shrink-0 max-lg:m-0 max-lg:flex-row max-lg:flex-wrap max-lg:border-0 lg:w-72', trigger: 'text-lg font-bold justify-start py-2.5 max-lg:ps-0 max-lg:pe-5 max-lg:py-1.5', indicator: 'max-lg:hidden' }"
      >
        <template #kit="{ item }">
          <div v-for="group in [c.kit.groups[item.value]]" :key="group.label">
            <p class="max-w-[62ch] text-lg">
              {{ group.text }}
            </p>
            <div class="sheet mt-6" :style="{ maxWidth: kitPicture(item.value).maxWidth }">
              <img v-bind="kitPicture(item.value).picture" :alt="group.alt" loading="lazy" class="h-auto w-full">
            </div>
          </div>
        </template>
      </UTabs>
    </PageSection>

    <PageSection id="designs" :title="c.designs.title" :text="c.designs.text">
      <div class="grid gap-10 md:grid-cols-3 md:gap-8">
        <figure v-for="(theme, i) in c.designs.themes" :key="i">
          <div class="sheet overflow-hidden md:aspect-[4/5]">
            <img v-bind="sheets.excerpt(`theme-${themes[i]}`)" :alt="fmt(c.designs.alt, { theme: theme.title })" loading="lazy" class="h-auto w-full p-3">
          </div>
          <figcaption class="mt-4">
            <h3 class="text-xl font-bold">
              {{ theme.title }}
            </h3>
            <p>{{ theme.text }}</p>
          </figcaption>
        </figure>
      </div>
    </PageSection>

    <PageSection id="data" :title="c.data.title" class="bg-elevated/60">
      <div class="grid gap-10 md:grid-cols-3">
        <div v-for="item in c.data.items" :key="item.title">
          <h3 class="text-xl font-bold leading-snug">
            {{ item.title }}
          </h3>
          <p class="mt-3">
            {{ item.text }}
          </p>
        </div>
      </div>
    </PageSection>

    <section id="download" class="grid lg:grid-cols-2" aria-labelledby="download-title">
      <img :src="`${base}img/notebooks.webp`" alt="" width="1800" height="1013" loading="lazy" class="h-64 w-full object-cover object-[25%_50%] sm:h-80 lg:h-full">
      <div class="px-4 py-14 sm:px-6 lg:max-w-[38rem] lg:py-20 lg:pl-14">
        <h2 id="download-title" class="text-3xl font-bold leading-tight sm:text-4xl">
          {{ c.download.title }}
        </h2>
        <p class="mt-4 text-lg text-muted">
          {{ fmt(c.download.text, { version: APP_VERSION }) }}
        </p>
        <ul class="mt-8 divide-y divide-default border-y border-default">
          <li v-for="system in systems" :key="system.name" class="grid gap-x-4 gap-y-3 py-5 sm:grid-cols-[7.5rem_minmax(0,1fr)] lg:grid-cols-1 xl:grid-cols-[7.5rem_minmax(0,1fr)]">
            <h3 class="flex items-center gap-3 text-lg font-bold sm:h-11 lg:h-auto xl:h-11">
              <UIcon :name="system.icon" class="size-6 shrink-0" />{{ system.name }}
            </h3>
            <div>
              <div class="grid auto-cols-fr grid-flow-col gap-3">
                <UButton
                  v-for="file in system.files"
                  :key="file.to"
                  :to="file.to"
                  :label="file.label"
                  :aria-label="`${system.name}: ${file.label}`"
                  size="xl"
                  block
                  class="h-11 px-2"
                />
              </div>
              <p class="mt-3 text-base leading-normal text-muted">
                <RichText :text="system.hint" />
              </p>
              <p v-if="system.arm" class="mt-1 text-base leading-normal text-muted">
                {{ c.download.arm }}
                <template v-for="(file, i) in system.arm" :key="file.to">
                  <ULink :to="file.to" :aria-label="`${system.name}, ARM: ${file.label}`" class="font-bold text-primary underline decoration-primary/35 underline-offset-4 hover:decoration-primary">{{ file.label }}</ULink>{{ i < system.arm.length - 1 ? ', ' : '' }}
                </template>
              </p>
            </div>
          </li>
        </ul>
        <ul class="mt-6 list-disc space-y-1.5 pl-5">
          <li v-for="note in c.download.notes" :key="note">
            <RichText :text="note" />
          </li>
        </ul>
        <p class="mt-6">
          <ULink :to="$localePath('/server')" class="font-bold text-primary underline decoration-primary/35 underline-offset-4 hover:decoration-primary">{{ c.download.server }}</ULink>
        </p>
      </div>
    </section>

    <PageSection id="faq" :title="c.faq.title" class="bg-elevated/60">
      <QuestionList :items="c.faq.items" />
    </PageSection>

    <SheetViewer :id="viewed" v-model:open="viewing" />
  </div>
</template>
