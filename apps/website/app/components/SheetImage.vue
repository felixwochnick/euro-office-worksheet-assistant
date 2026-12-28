<script setup lang="ts">
// A page of an example worksheet (DIN A4): the small picture for previews, the large one from 620 px on.
import type { ExampleId } from '~/content/types'

const props = defineProps<{ id: ExampleId, page: number, sizes: string, eager?: boolean }>()
const c = useContent()
const sheets = useSheets()
const src = computed(() => sheets.value.page(props.id, props.page, true))
const srcset = computed(() => `${src.value} 620w, ${sheets.value.page(props.id, props.page)} 1240w`)
const alt = computed(() => fmt(c.value.examples.pageAlt, { title: c.value.examples.items[props.id].title, page: props.page }))
</script>

<template>
  <img
    :src="src"
    :srcset="srcset"
    :sizes="sizes"
    :alt="alt"
    width="1240"
    height="1754"
    :loading="eager ? 'eager' : 'lazy'"
    :fetchpriority="eager ? 'high' : undefined"
    class="block h-auto w-full"
  >
</template>
