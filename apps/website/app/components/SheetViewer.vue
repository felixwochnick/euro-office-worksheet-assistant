<script setup lang="ts">
// All pages of an example worksheet, with the request that made it and the files.
import type { ExampleId } from '~/content/types'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ id: ExampleId }>()
const c = useContent()
const sheets = useSheets()
const item = computed(() => c.value.examples.items[props.id])
// Start on the pages, not on the close button: then the keys for scrolling work at once.
const pages = useTemplateRef<HTMLElement>('pages')
function focusPages(event: Event) {
  if (!pages.value) return
  event.preventDefault()
  pages.value.focus({ preventScroll: true })
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="item.title"
    :description="`${item.subject}, ${levelOf(c, id)}`"
    :content="{ onOpenAutoFocus: focusPages }"
    :ui="{ content: 'max-w-6xl', body: 'bg-elevated' }"
  >
    <template #body>
      <div ref="pages" tabindex="0" role="group" :aria-label="item.title" class="grid items-start gap-6 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:grid-cols-2">
        <div v-for="page in sheets.pages(id)" :key="page" class="sheet">
          <SheetImage :id="id" :page="page" sizes="(min-width: 1152px) 540px, (min-width: 768px) 46vw, 90vw" />
        </div>
        <div class="max-w-prose space-y-3 self-start md:p-4">
          <h3 class="font-bold">
            {{ c.examples.request }}
          </h3>
          <p><q>{{ item.request }}</q></p>
          <SheetFiles :id="id" />
        </div>
      </div>
    </template>
  </UModal>
</template>
