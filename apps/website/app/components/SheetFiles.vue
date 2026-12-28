<script setup lang="ts">
// The two files of an example worksheet to download, named like the worksheet.
import type { ExampleId } from '~/content/types'

const props = defineProps<{ id: ExampleId }>()
const c = useContent()
const sheets = useSheets()
const title = computed(() => c.value.examples.items[props.id].title)
const list = computed(() => ([['docx', c.value.examples.word], ['pdf', c.value.examples.pdf]] as const)
  .map(([type, label]) => ({ type, label, ...sheets.value.file(props.id, type) })))
</script>

<template>
  <p class="flex flex-wrap gap-x-5 gap-y-1">
    <a
      v-for="f in list"
      :key="f.type"
      :href="f.url"
      :download="`${title}.${f.type}`"
      :aria-label="`${title}: ${f.label} (${f.size})`"
      class="inline-flex items-center gap-1.5 py-1 font-bold text-primary underline decoration-primary/35 underline-offset-4 hover:decoration-primary"
    >
      <UIcon name="i-lucide-download" class="size-4 shrink-0" />{{ f.label }}
      <span class="font-normal text-muted">{{ f.size }}</span>
    </a>
  </p>
</template>
