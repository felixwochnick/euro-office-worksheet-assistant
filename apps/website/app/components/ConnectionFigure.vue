<script setup lang="ts">
// What the assistant is: the cable between the AI program and the office program, with a plug in each of them. The
// two windows are drawings; the text says the same for screen readers.
const c = useContent()
const sheets = useSheets()
const request = computed(() => {
  const { before, between, after } = c.value.hero
  const { topic, grade } = c.value.examples.items.hedgehog
  return `${before} ${topic} ${between} ${grade.replaceAll(' ', '\u00a0')}${after}`
})
</script>

<template>
  <!-- small screens: one below the other, the cable runs down; the texts are above the first and below the last window -->
  <ul class="mx-auto grid max-w-md lg:max-w-none lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)] lg:grid-rows-[auto_auto]">
    <li class="grid gap-5 lg:row-span-2 lg:grid-rows-subgrid">
      <div class="lg:order-last">
        <h3 class="text-xl font-bold">
          {{ c.connection.ai.title }}
        </h3>
        <p class="font-bold">
          {{ c.connection.ai.names }}
        </p>
        <p class="mt-1 text-muted">
          {{ c.connection.ai.text }}
        </p>
      </div>
      <div class="window flex flex-col justify-end gap-4 p-4" aria-hidden="true">
        <p class="ml-8 self-end rounded-xl rounded-br-none bg-primary/12 px-4 py-2.5 leading-normal text-highlighted">
          {{ request }}
        </p>
        <p class="mr-8 leading-normal">
          {{ c.connection.reply }}
        </p>
        <div class="mt-2 flex h-11 items-center justify-end rounded-full border border-accented pr-1.5">
          <span class="grid size-8 place-items-center rounded-full bg-primary text-inverted"><UIcon name="i-lucide-arrow-up" class="size-4" /></span>
        </div>
      </div>
    </li>

    <li class="flex items-center max-lg:flex-col">
      <svg v-for="side in 2" :key="side" viewBox="0 0 88 60" class="cable" :class="{ 'order-last -scale-x-100': side === 2 }" aria-hidden="true">
        <path class="prongs" d="M0 23h16M0 37h16" />
        <path d="M44 30c16 0 10 17 22 15s8-15 24-15" fill="none" stroke="currentColor" stroke-width="5" />
        <path d="M12 19a4 4 0 0 1 4-4h13a6 6 0 0 1 6 6v4h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-9v4a6 6 0 0 1-6 6H16a4 4 0 0 1-4-4z" fill="currentColor" />
      </svg>
      <div class="connector w-full rounded-lg p-5 lg:flex-1">
        <h3 class="flex items-center gap-2.5 text-xl font-bold leading-tight">
          <UIcon name="i-lucide-file-pen-line" class="size-7 shrink-0" />{{ c.name }}
        </h3>
        <p class="mt-2.5">
          {{ c.connection.assistant }}
        </p>
      </div>
    </li>

    <li class="grid gap-5 lg:row-span-2 lg:grid-rows-subgrid">
      <div class="window flex flex-col overflow-hidden" aria-hidden="true">
        <div class="flex h-11 shrink-0 items-center gap-4 border-b border-default px-4 text-muted">
          <UIcon v-for="icon in ['bold', 'italic', 'underline', 'list', 'table', 'image']" :key="icon" :name="`i-lucide-${icon}`" class="size-4.5" />
        </div>
        <div class="min-h-0 grow overflow-hidden bg-accented/60 px-6 pt-5">
          <img :src="sheets.page('hedgehog', 1, true)" alt="" width="620" height="877" loading="lazy" class="sheet h-auto w-full">
        </div>
      </div>
      <div>
        <h3 class="text-xl font-bold">
          {{ c.connection.office.title }}
        </h3>
        <p class="font-bold">
          {{ c.connection.office.names }}
        </p>
        <p class="mt-1 text-muted">
          {{ c.connection.office.text }}
        </p>
      </div>
    </li>
  </ul>
</template>

<style scoped>
.window {
  position: relative; /* the prongs of the plugs are behind it */
  z-index: 1;
  height: 19rem;
  border-radius: 0.5rem;
  background: var(--ui-bg);
  box-shadow: 0 0 0 1px var(--ui-border-accented), 0 10px 24px -12px rgb(20 33 61 / 0.4);
}

.connector {
  background: var(--color-pen-600);
  color: #fff;
}

.connector h3 {
  color: inherit;
}

.cable {
  width: 5.5rem;
  height: 3.75rem;
  flex: none;
  margin-inline: -0.375rem 0;
  overflow: visible;
  color: var(--color-pen-600);
}

.cable.order-last {
  margin-inline: 0 -0.375rem;
}

.dark .cable {
  color: var(--color-pen-500);
}

.prongs {
  stroke: #8a93a6;
  stroke-width: 5;
}

/* turned by a quarter: as high as it was wide */
@media (max-width: 63.99rem) {
  .cable {
    rotate: 90deg;
    margin: 0.5rem 0 0.875rem;
  }

  .cable.order-last {
    margin: 0.875rem 0 0.5rem;
  }
}
</style>
